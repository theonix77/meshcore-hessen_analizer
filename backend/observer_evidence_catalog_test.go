package main

import (
 "context"
 "crypto/sha256"
 "encoding/base64"
 "encoding/hex"
 "encoding/json"
 "fmt"
 "net/http"
 "strings"
 "testing"
 "time"
)

func TestEvidenceCatalogValidationAndAuthenticatedEncryption(t *testing.T){
 now:=time.Date(2026,1,2,12,0,0,0,time.UTC)
 geo:=`[{"observer_id":"HE-A","lat":50.5,"lon":8.5,"source":"Prüfbericht","verified_on":"2026-01-01"}]`
 rf:=`[{"observer_id":"HE-A","source":"Messbericht","start":"2026-01-02T10:00:00Z","end":"2026-01-02T11:00:00Z","frequency_mhz":869.618,"bandwidth_khz":62.5,"sf":8,"cr":8,"tx_airtime_ms":36000}]`
 scope:=fmt.Sprintf(`[{"repeater_id":"%s","source":"Deklaration","declared_at":"2026-01-02T10:00:00Z","scope_codes":["ab12"],"wildcard":false,"observation_ids":[]}]`,strings.Repeat("a",64))
 for _,tc:=range []struct{kind,raw string;valid bool}{
  {"geo",geo,true},{"rf",rf,true},{"scope",scope,true},
  {"geo",strings.Replace(geo,"50.5","95",1),false},
  {"geo",strings.Replace(geo,"2026-01-01","2026-02-31",1),false},
  {"geo",strings.Replace(geo,"\"lon\":8.5","\"lon\":null",1),false},
  {"geo",strings.Replace(geo,"\"source\":","\"password\":\"secret\",\"source\":",1),false},
  {"geo",geo[:len(geo)-1]+","+geo[1:],false},
  {"rf",strings.Replace(rf,"36000","3600001",1),false},
  {"rf",strings.Replace(rf,"\"sf\":8","\"sf\":13",1),false},
  {"scope",strings.Replace(scope,"\"wildcard\":false","\"wildcard\":null",1),false},
  {"scope",strings.Replace(scope,"[\"ab12\"]","[\"ab12\",\"ab12\"]",1),false},
  {"scope",strings.Replace(scope,"\"observation_ids\":[]","\"observation_ids\":[\"18446744073709551616\"]",1),false},
  {"geo","[]",true},{"geo","null",false},{"other",geo,false},
 }{
  got,_,e:=parseEvidenceCatalog(tc.kind,[]byte(tc.raw),now)
  if (e==nil)!=tc.valid{t.Fatalf("%s valid=%t got=%s err=%v",tc.kind,tc.valid,got,e)}
 }
 key,e:=configAEAD(base64.StdEncoding.EncodeToString(make([]byte,32)));if e!=nil{t.Fatal(e)}
 rev:=strings.Repeat("b",32);expires:=now.Add(time.Hour)
 encrypted,e:=sealEvidence(key,"geo",rev,expires,[]byte(geo));if e!=nil{t.Fatal(e)}
 other,e:=sealEvidence(key,"geo",rev,expires,[]byte(geo));if e!=nil{t.Fatal(e)}
 if string(encrypted)==string(other)||strings.Contains(string(encrypted),"Prüfbericht"){t.Fatal("not independently encrypted")}
 opened,e:=openEvidence(key,"geo",rev,expires,encrypted)
 if e!=nil||string(opened)!=geo{t.Fatal("cipher roundtrip")}
 if _,e=openEvidence(key,"rf",rev,expires,encrypted);e==nil{t.Fatal("cross-kind ciphertext accepted")}
 if _,e=openEvidence(key,"geo",rev,expires.Add(time.Second),encrypted);e==nil{t.Fatal("tampered expiry accepted")}
 encrypted[len(encrypted)-1]^=1
 if _,e=openEvidence(key,"geo",rev,expires,encrypted);e==nil{t.Fatal("tampered ciphertext accepted")}
}

func TestEvidenceCatalogProtectedPersistenceDeleteAndExpiry(t *testing.T){
 t.Setenv("ADMIN_OTP_SECRET",strings.Repeat("o",40))
 t.Setenv("ANALYZER_CONFIG_KEY",base64.StdEncoding.EncodeToString([]byte("0123456789abcdef0123456789abcdef")))
 db,s:=fixture(t)
 if e:=validateEvidenceCatalogTable(context.Background(),db.db);e!=nil{t.Fatal(e)}
 // Only the isolated CI database may be mutated by this fixed-kind fixture.
 var dbName string
 if e:=db.db.QueryRow("SELECT DATABASE()").Scan(&dbName);e!=nil||!strings.HasSuffix(dbName,"_test"){t.Skip("catalog fixture requires isolated test database")}
 if _,e:=db.db.Exec("DELETE FROM observer_evidence_catalog WHERE kind='scope'");e!=nil{t.Fatal(e)}
 t.Cleanup(func(){_,_=db.db.Exec("DELETE FROM observer_evidence_catalog WHERE kind='scope'")})
 suffix,_:=randomHex(6);email:="catalog-"+suffix+"@example.invalid"
 if e:=bootstrapAdmin(db.db,email,"a long initial administrator password");e!=nil{t.Fatal(e)}
 var adminID uint64
 if e:=db.db.QueryRow("SELECT id FROM admin_accounts WHERE email=?",email).Scan(&adminID);e!=nil{t.Fatal(e)}
 token,_:=randomHex(32);csrf,_:=randomHex(32)
 if _,e:=db.db.Exec("INSERT INTO admin_sessions(token_hash,admin_id,csrf_hash,created_at,seen_at,expires_at) VALUES (?,?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 HOUR))",digest(token),adminID,digest(csrf));e!=nil{t.Fatal(e)}
 cookie:=&http.Cookie{Name:adminCookie,Value:token}
 node:=sha256.Sum256([]byte("catalog-node-"+suffix))
 fp:=sha256.Sum256([]byte("catalog-frame-"+suffix))
 if _,e:=db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,advert_node_hash,advert_prefix,advert_role,advert_verified) VALUES('catalog-synthetic','HE','internal',UTC_TIMESTAMP(6),?,4,101,?,?,2,TRUE)`,fp[:],node[:],[]byte{0xab,0xcd});e!=nil{t.Fatal(e)}
 t.Cleanup(func(){_,_=db.db.Exec("DELETE FROM observer_observations WHERE packet_fingerprint=?",fp[:])})
 rows:=json.RawMessage(fmt.Sprintf(`[{"repeater_id":"%s","source":"synthetic-private-label","declared_at":"2026-01-01T10:00:00Z","scope_codes":["ab12"],"wildcard":false,"observation_ids":[]}]`,hex.EncodeToString(node[:])))
 uri:="https://example.invalid/api/admin/observer/evidence-catalog?kind=scope"
 input:=evidenceCatalogInput{ConfirmAuthorized:true,Days:7,Rows:rows}
 if got:=authCall(s,"GET",uri,nil,nil,"");got.Code!=401{t.Fatalf("anonymous %d",got.Code)}
 if got:=authCall(s,"PUT",uri,input,cookie,"wrong");got.Code!=403{t.Fatalf("CSRF %d",got.Code)}
 if got:=authCall(s,"PUT",uri,input,cookie,csrf);got.Code!=403{t.Fatalf("step-up %d",got.Code)}
 grant:=func(){t.Helper();if _,e:=db.db.Exec("INSERT INTO admin_stepup_grants(session_hash,expires_at) VALUES (?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 5 MINUTE))",digest(token));e!=nil{t.Fatal(e)}}
 grant()
 got:=authCall(s,"PUT",uri,input,cookie,csrf)
 if got.Code!=200{t.Fatalf("write %d %s",got.Code,got.Body.String())}
 if strings.Contains(got.Body.String(),"synthetic-private-label"){t.Fatal("mutation response exposed data")}
 var result evidenceCatalogResult
 if e:=json.Unmarshal(got.Body.Bytes(),&result);e!=nil||result.Revision==""{t.Fatalf("write response %+v %v",result,e)}
 var encrypted []byte
 if e:=db.db.QueryRow("SELECT encrypted_rows FROM observer_evidence_catalog WHERE kind='scope'").Scan(&encrypted);e!=nil||strings.Contains(string(encrypted),"synthetic-private-label"){t.Fatal("cipher missing or plaintext stored")}
 got=authCall(s,"GET",uri,nil,cookie,"")
 if got.Code!=200||!strings.Contains(got.Body.String(),"synthetic-private-label"){t.Fatalf("read %d %s",got.Code,got.Body.String())}
 if got:=authCall(s,"PUT",uri,input,cookie,csrf);got.Code!=403{t.Fatalf("grant reuse %d",got.Code)}
 grant()
 if got:=authCall(s,"PUT",uri,input,cookie,csrf);got.Code!=409{t.Fatalf("stale revision %d",got.Code)}
 input.Revision=result.Revision;input.Rows=json.RawMessage("[]")
 if got:=authCall(s,"PUT",uri,input,cookie,csrf);got.Code!=200{t.Fatalf("delete %d %s",got.Code,got.Body.String())}
 if got:=authCall(s,"GET",uri,nil,cookie,"");got.Code!=200||strings.Contains(got.Body.String(),"synthetic-private-label"){t.Fatalf("deleted read %d %s",got.Code,got.Body.String())}
 if _,e:=db.db.Exec("INSERT INTO observer_evidence_catalog(kind,revision,expires_at,encrypted_rows) VALUES('scope',?,DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 1 HOUR),?)",strings.Repeat("d",32),[]byte("expired"));e!=nil{t.Fatal(e)}
 if got:=authCall(s,"GET",uri,nil,cookie,"");got.Code!=200||!strings.Contains(got.Body.String(),"\"rows\":[]"){t.Fatalf("expired read %d %s",got.Code,got.Body.String())}
 if e:=purgeEvidenceCatalog(context.Background(),db.db);e!=nil{t.Fatal(e)}
 var count int
 if e:=db.db.QueryRow("SELECT COUNT(*) FROM observer_evidence_catalog WHERE kind='scope'").Scan(&count);e!=nil||count!=0{t.Fatal("expired catalog remains")}
 if e:=db.db.QueryRow("SELECT COUNT(*) FROM security_audit WHERE admin_id=? AND event_type IN ('observer_catalog_replaced','observer_catalog_deleted')",adminID).Scan(&count);e!=nil||count!=2{t.Fatal("mutation audit missing")}
 if _,e:=db.db.Exec("UPDATE admin_accounts SET role='auditor' WHERE id=?",adminID);e!=nil{t.Fatal(e)}
 if got:=authCall(s,"GET",uri,nil,cookie,"");got.Code!=403{t.Fatalf("auditor read %d",got.Code)}
}
