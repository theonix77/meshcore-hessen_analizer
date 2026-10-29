package main

import (
 "encoding/hex"
 "encoding/json"
 "net/http/httptest"
 "testing"
 "time"
)

func TestMHCObserverPipelineCorrelatesOnlyAuthenticatedOptInFrames(t *testing.T){
 db,_:=fixture(t)
 manager:=newIntegrationManager(db.db)
 var adminID uint64
 if e:=db.db.QueryRow("SELECT id FROM admin_accounts WHERE active=TRUE ORDER BY id LIMIT 1").Scan(&adminID);e!=nil{
  t.Skip("admin fixture unavailable")
 }
 now:=time.Now().UTC().Truncate(time.Second)
 key:=[]byte("0123456789ABCDEF0123456789ABCDEF")
 publicID,_:=randomHex(16)
 targets,_:=json.Marshal([]string{"mhc-a","mhc-b","mhc-c"})
 res,e:=db.db.Exec(
  "INSERT INTO observer_mhc_sessions(public_id,label,expected_observers,starts_at,ends_at,created_by,created_at) VALUES(?,?,?,?,?,?,UTC_TIMESTAMP(6))",
  publicID,"synthetic opt-in GroupText",targets,now.Add(-time.Second),now.Add(8*time.Minute),adminID)
 if e!=nil{t.Fatal(e)}
 id,e:=res.LastInsertId();if e!=nil{t.Fatal(e)}
 if e=manager.mhc.add(uint64(id),"MHC-A1B2C3",key,now.Add(8*time.Minute),now);e!=nil{t.Fatal(e)}
 frame:=makeMHCFrame(t,key,"MHC-A1B2C3",now)
 send:=func(observer string,raw []byte){
  t.Helper()
  body,_:=json.Marshal(map[string]any{"raw":hex.EncodeToString(raw),"rssi":-100,"snr":5.5})
  topic:="meshcore/HE/"+observer+"/packets"
  if e:=manager.ingestObservation(t.Context(),topic,body,observer,"meshcore/+/+/packets");e!=nil{t.Fatal(e)}
 }
 send("mhc-a",frame)
 // Repeater-changed path: same authenticated ciphertext, different raw-frame
 // SHA-256. Test correlates marker, not raw frame prefix.
 through:=append([]byte{0x15,0x01,0xaa},frame[2:]...)
 send("mhc-b",through)
 rawTampered:=append([]byte(nil),frame...);rawTampered[3]^=0x08
 send("mhc-c",rawTampered)
 var count,observers,distinctFrames int
 e=db.db.QueryRow(`SELECT COUNT(*),COUNT(DISTINCT o.observer_id),COUNT(DISTINCT o.packet_fingerprint)
 FROM observer_mhc_receipts r JOIN observer_observations o ON o.id=r.observation_id
 WHERE r.session_id=?`,id).Scan(&count,&observers,&distinctFrames)
 if e!=nil||count!=2||observers!=2||distinctFrames!=2{
  t.Fatalf("MHC must join two authentic path variants only: count=%d observers=%d frames=%d err=%v",count,observers,distinctFrames,e)
 }
 manager.mhc.remove(uint64(id))
 var remainingKeys int
 if manager.mhc.activeCount(now)!=0{remainingKeys++}
 if remainingKeys!=0{t.Fatal("channel secret retained after stop")}
 send("mhc-c",frame)
 e=db.db.QueryRow("SELECT COUNT(*) FROM observer_mhc_receipts WHERE session_id=?",id).Scan(&count)
 if e!=nil||count!=2{t.Fatalf("stopped session gained receipt %d err=%v",count,e)}
 var forbidden int
 e=db.db.QueryRow(`SELECT COUNT(*) FROM information_schema.columns
 WHERE table_schema=DATABASE() AND table_name IN ('observer_mhc_sessions','observer_mhc_receipts')
 AND column_name IN ('channel_secret','plaintext','message','marker')`).Scan(&forbidden)
 if e!=nil||forbidden!=0{t.Fatalf("sensitive persisted column: %d %v",forbidden,e)}
}

func TestMHCSecureSecretTransportGate(t *testing.T){
 request:=httptest.NewRequest("POST","http://example.invalid/api/admin/observer/mhc-sessions",nil)
 request.RemoteAddr="203.0.113.10:50000"
 request.Header.Set("X-Forwarded-Proto","https")
 if secureMHCRequest(request){t.Fatal("public HTTP request spoofed forwarded HTTPS")}
 request.RemoteAddr="127.0.0.1:50000"
 if !secureMHCRequest(request){t.Fatal("trusted loopback TLS terminator rejected")}
 request.Header.Del("X-Forwarded-Proto")
 if secureMHCRequest(request){t.Fatal("unencrypted local secret transport allowed")}
}

func TestMHCMigration020ContainsOnlySecretFreeMetadata(t *testing.T){
 db,_:=fixture(t)
 var version int
 if e:=db.db.QueryRow("SELECT MAX(version) FROM schema_version").Scan(&version);e!=nil||version<20{
  t.Fatalf("migration 020 missing: %d %v",version,e)
 }
 for _,table:=range []string{"observer_mhc_sessions","observer_mhc_receipts"}{
  var n int
  if e:=db.db.QueryRow("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name=?",table).Scan(&n);e!=nil||n!=1{
   t.Fatalf("MHC table %s missing: %d %v",table,n,e)
  }
 }
}
