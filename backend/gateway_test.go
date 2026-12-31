package main

import (
 "context"
 "crypto/tls"
 "encoding/json"
 "net/http"
 "net/http/httptest"
 "os"
 "strings"
 "testing"
)
func TestGatewayLeaseRevocationAndIngest(t *testing.T){
 db,s:=fixture(t)
 s.integrations=newIntegrationManager(db.db)
 suffix,_:=randomHex(6)
 email:="gateway-"+suffix+"@example.invalid"
 if err:=bootstrapAdmin(db.db,email,"a long initial administrator password");err!=nil{t.Fatal(err)}
 var id uint64
 if err:=db.db.QueryRow("SELECT id FROM admin_accounts WHERE email=?",email).Scan(&id);err!=nil{t.Fatal(err)}
 if _,err:=db.db.Exec(`INSERT INTO integration_settings(id,mqtt_enabled,observer_enabled,broker_url,client_id,observer_id,topic_filter,observer_retention_days,tls_ca_pem,username_cipher,password_cipher,updated_at,updated_by)
 VALUES(1,1,1,'mqtts://broker.example.invalid:8883','gateway-test','gateway-fixture','meshcore/+/gateway-fixture/packets',30,'','','',UTC_TIMESTAMP(6),?)
 ON DUPLICATE KEY UPDATE observer_enabled=1,observer_id=VALUES(observer_id),topic_filter=VALUES(topic_filter),gateway_enabled=0,gateway_token_hash=NULL,gateway_lease_hash=NULL`,id);err!=nil{t.Fatal(err)}
 t.Cleanup(func(){_,_=db.db.Exec("UPDATE integration_settings SET observer_enabled=0,gateway_enabled=0,gateway_token_hash=NULL,gateway_lease_hash=NULL WHERE id=1")})
 token,_:=randomHex(32);csrf,_:=randomHex(32);secret,_:=randomHex(32)
 if _,err:=db.db.Exec("INSERT INTO admin_sessions(token_hash,admin_id,csrf_hash,created_at,seen_at,expires_at) VALUES (?,?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 HOUR))",digest(token),id,digest(csrf));err!=nil{t.Fatal(err)}
 cookie:=&http.Cookie{Name:adminCookie,Value:token}
 grant:=func(){t.Helper();if _,err:=db.db.Exec("INSERT INTO admin_stepup_grants(session_hash,expires_at) VALUES (?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 5 MINUTE))",digest(token));err!=nil{t.Fatal(err)}}
 req:=func(op,lease,body string,secure bool)*httptest.ResponseRecorder{
  r:=httptest.NewRequest("POST","/api/gateway/"+op,strings.NewReader(body))
  if secure{r.TLS=&tls.ConnectionState{}}
  r.Header.Set("Authorization","Bearer "+secret);r.Header.Set("X-Gateway-Lease",lease)
  w:=httptest.NewRecorder();s.handler().ServeHTTP(w,r);return w
 }
 data,err:=os.ReadFile("../fixtures/gateway/rx_observation.json");if err!=nil{t.Fatal(err)}
 var fixture struct{Topic string `json:"topic"`; Envelope json.RawMessage `json:"envelope"`}
 if err=json.Unmarshal(data,&fixture);err!=nil{t.Fatal(err)}
 region:=strings.Split(fixture.Topic,"/")[1]
 if w:=req("lease","","",true);w.Code!=403{t.Fatalf("disabled: %d",w.Code)}
 input:=gatewayConfig{Enabled:true,Region:region,ObserverID:"gateway-fixture",Token:secret}
 if w:=authCall(s,"PUT","/api/admin/config/gateway",input,cookie,csrf);w.Code!=403{t.Fatalf("step-up missing: %d",w.Code)}
 grant()
 if w:=authCall(s,"PUT","/api/admin/config/gateway",input,cookie,csrf);w.Code!=200||strings.Contains(w.Body.String(),secret){t.Fatalf("save: %d %s",w.Code,w.Body.String())}
 if w:=req("lease","","",false);w.Code!=403{t.Fatalf("plaintext: %d",w.Code)}
 w:=req("lease","","",true);if w.Code!=200{t.Fatalf("lease: %d %s",w.Code,w.Body.String())}
 var session struct{Lease string `json:"lease"`};if err=json.Unmarshal(w.Body.Bytes(),&session);err!=nil||!gatewaySecret.MatchString(session.Lease){t.Fatal("invalid lease")}
 if w=req("lease","","",true);w.Code!=409{t.Fatalf("second lease: %d",w.Code)}
 if w=req("observations",strings.Repeat("0",64),string(fixture.Envelope),true);w.Code!=403{t.Fatalf("invalid lease: %d",w.Code)}
 if w=req("observations",session.Lease,string(fixture.Envelope),true);w.Code!=204{t.Fatalf("ingest: %d %s",w.Code,w.Body.String())}
 var count int
 if err=db.db.QueryRow("SELECT COUNT(*) FROM observer_observations WHERE source_id=? AND observer_id='gateway-fixture'",gatewaySource(region,"gateway-fixture")).Scan(&count);err!=nil||count!=1{t.Fatalf("receipt: %d %v",count,err)}
 if w=req("heartbeat",session.Lease,"",true);w.Code!=204{t.Fatalf("heartbeat: %d",w.Code)}
 grant()
 if w=authCall(s,"PUT","/api/admin/config/gateway",gatewayConfig{},cookie,csrf);w.Code!=200{t.Fatalf("revoke: %d %s",w.Code,w.Body.String())}
 if w=req("observations",session.Lease,string(fixture.Envelope),true);w.Code!=403{t.Fatalf("revoked ingest: %d",w.Code)}
}

func TestGatewayOnlyExplicitAdminActivation(t *testing.T){
 db,s:=fixture(t)
 s.integrations=newIntegrationManager(db.db)
 suffix,_:=randomHex(6)
 email:="gateway-only-"+suffix+"@example.invalid"
 if err:=bootstrapAdmin(db.db,email,"a long initial administrator password");err!=nil{t.Fatal(err)}
 var id uint64
 if err:=db.db.QueryRow("SELECT id FROM admin_accounts WHERE email=?",email).Scan(&id);err!=nil{t.Fatal(err)}
 token,_:=randomHex(32);csrf,_:=randomHex(32)
 if _,err:=db.db.Exec("INSERT INTO admin_sessions(token_hash,admin_id,csrf_hash,created_at,seen_at,expires_at) VALUES (?,?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 HOUR))",digest(token),id,digest(csrf));err!=nil{t.Fatal(err)}
 t.Cleanup(func(){_,_=db.db.Exec("UPDATE integration_settings SET mqtt_enabled=0,observer_enabled=0,gateway_enabled=0,gateway_token_hash=NULL,gateway_lease_hash=NULL WHERE id=1")})
 cookie:=&http.Cookie{Name:adminCookie,Value:token}
 input:=serviceConfigInput{ObserverEnabled:true,ObserverGatewayOnly:true,ObserverID:"gateway-only",TopicFilter:"meshcore/+/gateway-only/packets"}
 if w:=authCall(s,"PUT","/api/admin/config/integrations",input,cookie,csrf);w.Code!=403{t.Fatalf("step-up missing: %d",w.Code)}
 grant:=func(){t.Helper();if _,err:=db.db.Exec("INSERT INTO admin_stepup_grants(session_hash,expires_at) VALUES (?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 5 MINUTE))",digest(token));err!=nil{t.Fatal(err)}}
 grant()
 if w:=authCall(s,"PUT","/api/admin/config/integrations",input,cookie,csrf);w.Code!=200{t.Fatalf("save: %d %s",w.Code,w.Body.String())}
 if err:=s.integrations.reload(context.Background());err!=nil{t.Fatal(err)}
 status:=s.integrations.snapshot()
 if status.State!="observer_https_bereit"||status.Connected||s.integrations.allObserverSubscriptionsReady(){t.Fatalf("unexpected runtime %+v",status)}
 var mqtt,observer,gateway bool
 if err:=db.db.QueryRow("SELECT mqtt_enabled,observer_enabled,gateway_enabled FROM integration_settings WHERE id=1").Scan(&mqtt,&observer,&gateway);err!=nil||mqtt||!observer||gateway{t.Fatalf("unexpected persisted state %v %v %v %v",mqtt,observer,gateway,err)}
 secret,_:=randomHex(32)
 gatewayInput:=gatewayConfig{Enabled:true,Region:"HE",ObserverID:"gateway-only",Token:secret}
 if w:=authCall(s,"PUT","/api/admin/config/gateway",gatewayInput,cookie,csrf);w.Code!=403{t.Fatalf("gateway reused step-up: %d",w.Code)}
 grant()
 if w:=authCall(s,"PUT","/api/admin/config/gateway",gatewayInput,cookie,csrf);w.Code!=200{t.Fatalf("explicit gateway: %d %s",w.Code,w.Body.String())}
 r:=httptest.NewRequest("POST","/api/gateway/lease",nil);r.TLS=&tls.ConnectionState{}
 r.Header.Set("Authorization","Bearer "+secret)
 w:=httptest.NewRecorder();s.handler().ServeHTTP(w,r)
 if w.Code!=200{t.Fatalf("lease without MQTT: %d %s",w.Code,w.Body.String())}
 grant()
 if w=authCall(s,"PUT","/api/admin/config/integrations",serviceConfigInput{},cookie,csrf);w.Code!=200{t.Fatalf("disable %d %s",w.Code,w.Body.String())}
 w=httptest.NewRecorder();s.handler().ServeHTTP(w,r)
 if w.Code!=403{t.Fatalf("lease after observer disable: %d",w.Code)}
}
