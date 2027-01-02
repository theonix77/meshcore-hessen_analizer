package main
import (
 "context"
 "crypto/sha256"
 "encoding/base64"
 "encoding/json"
 "fmt"
 "strings"
 "testing"
 "time"
)
func scopeBody(at time.Time,id,scopes string)[]byte{
 data,_:=json.Marshal(map[string]any{"timestamp":at.Format(time.RFC3339),"origin_id":id,"self":map[string]string{"scopes":scopes},"neighbors":[]map[string]string{{"pubkey":strings.Repeat("a",64),"scopes":"secret-neighbor"}}})
 return data
}
func TestScopeReportExplicitSelfAndAuthorization(t *testing.T){
 id:=strings.Repeat("ab",32);now:=time.Now().UTC().Truncate(time.Second);topic:="meshcore/HE/"+id+"/neighbors";filter:="meshcore/+/+/neighbors"
 p,s,n,e:=splitObserverFiltersAll("meshcore/+/+/packets;meshcore/+/+/neighbors;meshcore/+/+/status");if e!=nil||p!="meshcore/+/+/packets"||s!="meshcore/+/+/status"||n!=filter{t.Fatalf("filters %s %s %s %v",p,s,n,e)}
 row,e:=parseScopeReport(topic,scopeBody(now,id,"*, #HE, he, be-van"),id,filter,"broker",now,false)
 if e!=nil||!row.Wildcard||!row.NameCasePreserved||strings.Join(row.Names,",")!="HE,be-van,he"||row.RepeaterID==id{t.Fatalf("row %#v %v",row,e)}
 prefixed,e:=parseScopeReport(topic,scopeBody(now,id,"#*, #HE"),id,filter,"broker",now,false);if e!=nil||!prefixed.Wildcard||strings.Join(prefixed.Names,",")!="HE"{t.Fatalf("prefixed wildcard rejected: %#v %v",prefixed,e)}
 encoded,_:=json.Marshal(row);if strings.Contains(string(encoded),"secret-neighbor"){t.Fatal("third-party neighbor retained")}
 for _,bad:=range []struct{body []byte;allow string;retained bool}{
  {scopeBody(now,id,"*"),id,true},{scopeBody(now.Add(-3*time.Minute),id,"*"),id,false},
  {scopeBody(now,strings.Repeat("cd",32),"*"),id,false},{scopeBody(now,id,"?invalid"),id,false},
  {scopeBody(now,id,strings.Repeat("a",32)),id,false},{scopeBody(now,id,"*"),"HE-A",false},
  {[]byte(fmt.Sprintf(`{"timestamp":"%s","self":{}}`,now.Format(time.RFC3339))),id,false},
 }{if _,e:=parseScopeReport(topic,bad.body,bad.allow,filter,"broker",now,bad.retained);e==nil{t.Fatal("invalid report accepted")}}
}
func TestScopeReportEncryptedAndExactRepeater(t *testing.T){
 db,_:=fixture(t);var name string
 if e:=db.db.QueryRow("SELECT DATABASE()").Scan(&name);e!=nil||name!="analyzer_test"{t.Skip("requires isolated CI schema")}
 t.Setenv("ANALYZER_CONFIG_KEY",base64.StdEncoding.EncodeToString(make([]byte,32)))
 if _,e:=db.db.Exec("DELETE FROM observer_evidence_catalog WHERE kind=?",scopeReportKind);e!=nil{t.Fatal(e)}
 id,_:=randomHex(32);hash,_:=observerIDPublicHash(id);fp:=sha256.Sum256([]byte(id))
 t.Cleanup(func(){_,_=db.db.Exec("DELETE FROM observer_evidence_catalog WHERE kind=?",scopeReportKind);_,_=db.db.Exec("DELETE FROM observer_observations WHERE packet_fingerprint=?",fp[:]);_,_=db.db.Exec("UPDATE integration_settings SET mqtt_enabled=FALSE,observer_enabled=FALSE WHERE id=1")})
 broker:="mqtts://broker.example.invalid:8883";_,e:=db.db.Exec(`INSERT INTO integration_settings(id,mqtt_enabled,observer_enabled,broker_url,client_id,observer_id,topic_filter,tls_ca_pem,username_cipher,password_cipher,updated_at) VALUES(1,TRUE,TRUE,?,?,?,?,?,'','',UTC_TIMESTAMP(6)) ON DUPLICATE KEY UPDATE mqtt_enabled=TRUE,observer_enabled=TRUE,broker_url=VALUES(broker_url),client_id=VALUES(client_id),observer_id=VALUES(observer_id),topic_filter=VALUES(topic_filter)`,broker,"scope-report-test",id,"meshcore/+/+/packets;meshcore/+/+/neighbors","")
 if e!=nil{t.Fatal(e)}
 m:=newIntegrationManager(db.db);ctx:=context.Background();now:=time.Now().UTC().Truncate(time.Second);body:=scopeBody(now,id,"#he,#*");topic:="meshcore/HE/"+id+"/neighbors"
 if e=m.ingestScopeReport(ctx,topic,body,brokerSourceID(broker),false);e==nil{t.Fatal("unverified repeater accepted")}
 _,e=db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,advert_node_hash,advert_verified,advert_role) VALUES('scope-report-fixture','HE','internal',?,?,4,101,?,TRUE,2)`,now.Add(-time.Minute),fp[:],hash)
 if e!=nil{t.Fatal(e)}
 if e=m.ingestScopeReport(ctx,topic,body,brokerSourceID(broker),false);e!=nil{t.Fatal(e)}
 rows,e:=decodeScopeReports(ctx,db.db,now);if e!=nil||len(rows)!=1||!rows[0].Wildcard||strings.Join(rows[0].Names,",")!="he"{t.Fatalf("rows %#v %v",rows,e)}
 var encrypted []byte;if e=db.db.QueryRow("SELECT encrypted_rows FROM observer_evidence_catalog WHERE kind=?",scopeReportKind).Scan(&encrypted);e!=nil||strings.Contains(string(encrypted),id)||strings.Contains(string(encrypted),"secret-neighbor"){t.Fatal("raw data leaked",e)}
}
