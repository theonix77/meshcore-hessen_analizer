package main

import (
 "context"
 "encoding/base64"
 "encoding/json"
 "fmt"
 "net/http"
 "strings"
 "testing"
 "time"
)
func statusBody(at time.Time,uptime,tx uint64)[]byte{
 return []byte(fmt.Sprintf(`{"timestamp":"%s","radio":"869.618,62.5,8,8","stats":{"uptime_secs":%d,"tx_air_secs":%d},"private_key":"never persist this"}`,at.Format(time.RFC3339),uptime,tx))
}
func TestRFStatusExplicitFiltersAndBounds(t *testing.T){
 for _,tc:=range []struct{raw string;valid bool;status string}{
  {"meshcore/+/packets",true,""},
  {"meshcore/+/+/packets;meshcore/+/+/status",true,"meshcore/+/+/status"},
  {"meshcore/#;meshcore/+/+/status",false,""},
  {"meshcore/+/+/packets;meshcore/#",false,""},
  {"meshcore/+/+/packets;meshcore/+/+/status;meshcore/#",false,""},
 }{
  _,status,e:=splitObserverFilters(tc.raw);if (e==nil)!=tc.valid||status!=tc.status{t.Fatalf("%q %q %v",tc.raw,status,e)}
 }
 now:=time.Now().UTC().Truncate(time.Second);topic:="meshcore/HE/HE-A/status";filter:="meshcore/+/+/status"
 sample,e:=parseRFStatus(topic,statusBody(now,1000,30),"HE-A",filter,"broker",now,false)
 if e!=nil||sample.Profile.Frequency!=869.618||sample.Uptime==nil||*sample.TX!=30{t.Fatalf("sample %#v %v",sample,e)}
 for _,tc:=range []struct{topic,allow,filter string;body []byte;retained bool}{
  {topic,"HE-A",filter,statusBody(now,1000,30),true},
  {topic,"HE-B",filter,statusBody(now,1000,30),false},
  {topic,"HE-A","meshcore/RP/+/status",statusBody(now,1000,30),false},
  {topic,"HE-A",filter,statusBody(now.Add(-3*time.Minute),1000,30),false},
  {topic,"HE-A",filter,statusBody(now.Add(time.Second),1000,30),false},
  {topic,"HE-A",filter,[]byte(`{"radio":"869.618,62.5,8,8"}`),false},
  {topic,"HE-A",filter,[]byte(strings.Replace(string(statusBody(now,1000,30)),"62.5","NaN",1)),false},
 }{if _,e:=parseRFStatus(tc.topic,tc.body,tc.allow,tc.filter,"broker",now,tc.retained);e==nil{t.Fatalf("invalid input admitted: %+v",tc)}}
}
func TestRFStatusCounterInterval(t *testing.T){
 now:=time.Now().UTC().Truncate(time.Second);topic:="meshcore/HE/HE-A/status";filter:="meshcore/+/+/status"
 a,_:=parseRFStatus(topic,statusBody(now.Add(-time.Minute),1000,30),"HE-A",filter,"broker",now,false)
 b,_:=parseRFStatus(topic,statusBody(now,1060,36),"HE-A",filter,"broker",now,false)
 allow:=map[string]bool{"HE-A":true}
 rows:=updateRFStatus(nil,a,now,allow);rows=updateRFStatus(rows,b,now,allow)
 view:=statusView(rows[0]);if view.TXPercent==nil||*view.TXPercent!=10||*view.IntervalSeconds!=60{t.Fatalf("delta %#v",view)}
 rows=updateRFStatus(rows,a,now,allow);if !rows[0].Latest.At.Equal(b.At){t.Fatal("old sample overwrote latest")}
 b.Profile.SF=9;if statusView(rfStatusRecord{Latest:b,Previous:&a}).TXPercent!=nil{t.Fatal("changed radio configuration compared")}
 b.Profile=a.Profile;reset:=uint64(1);b.Uptime=&reset
 if statusView(rfStatusRecord{Latest:b,Previous:&a}).TXPercent!=nil{t.Fatal("reboot produced delta")}
 if len(updateRFStatus(rows,b,now,map[string]bool{}))!=0{t.Fatal("removed rows not purged")}
}

func TestRFStatusEncryptedStorageAndProtectedRead(t *testing.T){
 db,s:=fixture(t)
 var name string;if e:=db.db.QueryRow("SELECT DATABASE()").Scan(&name);e!=nil||name!="analyzer_test"{t.Skip("requires isolated CI schema")}
 t.Setenv("ANALYZER_CONFIG_KEY",base64.StdEncoding.EncodeToString(make([]byte,32)))
 if _,e:=db.db.Exec("DELETE FROM observer_evidence_catalog WHERE kind=?",rfStatusKind);e!=nil{t.Fatal(e)}
 t.Cleanup(func(){_,_=db.db.Exec("DELETE FROM observer_evidence_catalog WHERE kind=?",rfStatusKind);_,_=db.db.Exec("UPDATE integration_settings SET mqtt_enabled=FALSE,observer_enabled=FALSE WHERE id=1")})
 broker:="mqtts://broker.example.invalid:8883"
 _,e:=db.db.Exec(`INSERT INTO integration_settings(id,mqtt_enabled,observer_enabled,broker_url,client_id,observer_id,topic_filter,tls_ca_pem,username_cipher,password_cipher,updated_at) VALUES(1,TRUE,TRUE,?,?,?,?,?,'','',UTC_TIMESTAMP(6)) ON DUPLICATE KEY UPDATE mqtt_enabled=TRUE,observer_enabled=TRUE,broker_url=VALUES(broker_url),client_id=VALUES(client_id),observer_id=VALUES(observer_id),topic_filter=VALUES(topic_filter)`,broker,"rf-test","HE-A","meshcore/+/+/packets;meshcore/+/+/status","")
 if e!=nil{t.Fatal(e)}
 ctx:=context.Background();m:=newIntegrationManager(db.db);now:=time.Now().UTC().Truncate(time.Second)
 source:=brokerSourceID(broker);topic:="meshcore/HE/HE-A/status"
 if e=m.ingestRFStatus(ctx,topic,statusBody(now.Add(-time.Minute),1000,30),source,false);e!=nil{t.Fatal(e)}
 if e=m.ingestRFStatus(ctx,topic,statusBody(now,1060,36),source,false);e!=nil{t.Fatal(e)}
 var encrypted []byte
 if e=db.db.QueryRow("SELECT encrypted_rows FROM observer_evidence_catalog WHERE kind=?",rfStatusKind).Scan(&encrypted);e!=nil||strings.Contains(string(encrypted),"HE-A")||strings.Contains(string(encrypted),"never persist"){t.Fatal("plaintext or missing encrypted record",e)}
 rows,e:=decodeRFStatus(ctx,db.db,now);if e!=nil||len(rows)!=1{t.Fatalf("rows %v %v",rows,e)}
 plain,_:=json.Marshal(rows);if strings.Contains(string(plain),"never persist")||strings.Contains(string(plain),"private_key"){t.Fatal("raw secret retained")}
 suffix,_:=randomHex(6);email:="rf-status-"+suffix+"@example.invalid"
 if e=bootstrapAdmin(db.db,email,"a long initial administrator password");e!=nil{t.Fatal(e)}
 var id uint64;if e=db.db.QueryRow("SELECT id FROM admin_accounts WHERE email=?",email).Scan(&id);e!=nil{t.Fatal(e)}
 token,_:=randomHex(32);csrf,_:=randomHex(32)
 if _,e=db.db.Exec("INSERT INTO admin_sessions(token_hash,admin_id,csrf_hash,created_at,seen_at,expires_at) VALUES (?,?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 HOUR))",digest(token),id,digest(csrf));e!=nil{t.Fatal(e)}
 cookie:=&http.Cookie{Name:adminCookie,Value:token}
 uri:="https://example.invalid/api/admin/observer/rf-status"
 if got:=authCall(s,"GET",uri,nil,nil,"");got.Code!=401{t.Fatalf("anonymous %d",got.Code)}
 got:=authCall(s,"GET",uri,nil,cookie,"");if got.Code!=200||!strings.Contains(got.Body.String(),"\"tx_percent\":10")||strings.Contains(got.Body.String(),"private_key"){t.Fatalf("read %d %s",got.Code,got.Body.String())}
 if _,e=db.db.Exec("UPDATE integration_settings SET observer_id='HE-B' WHERE id=1");e!=nil{t.Fatal(e)}
 got=authCall(s,"GET",uri,nil,cookie,"");if got.Code!=200||!strings.Contains(got.Body.String(),"\"rows\":[]"){t.Fatalf("removed permission still exposed %d %s",got.Code,got.Body.String())}
 if e=m.ingestRFStatus(ctx,topic,statusBody(now,1060,36),source,false);e==nil{t.Fatal("removed observer still accepted")}
 if _,e=db.db.Exec("UPDATE admin_accounts SET role='auditor' WHERE id=?",id);e!=nil{t.Fatal(e)}
 if got=authCall(s,"GET",uri,nil,cookie,"");got.Code!=403{t.Fatalf("auditor %d",got.Code)}
}
