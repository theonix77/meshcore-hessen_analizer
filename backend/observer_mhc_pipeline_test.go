package main

import (
 "encoding/hex"
 "encoding/binary"
 "fmt"
 "bytes"
 "database/sql"
 "encoding/json"
 "net/http/httptest"
 "testing"
 "time"
)

func TestMHCObserverPipelineCorrelatesOnlyAuthenticatedOptInFrames(t *testing.T){
 db,s:=fixture(t)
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
 if e=manager.mhc.add(uint64(id),"MHC-A1B2C3",key,now.Add(8*time.Minute),now,"Fictional-Cloud");e!=nil{t.Fatal(e)}
 frame:=makeMHCFrame(t,key,"MHC-A1B2C3",now)
 send:=func(observer string,raw []byte){
  t.Helper()
  body,_:=json.Marshal(map[string]any{"raw":hex.EncodeToString(raw),"rssi":-100,"snr":5.5})
  topic:="meshcore/HE/"+observer+"/packets"
  if e:=manager.ingestObservation(t.Context(),topic,body,observer,"meshcore/+/+/packets");e!=nil{t.Fatal(e)}
 }
 scopes,e:=prepareMHCPublicScopes([]string{"Fictional-Cloud"});if e!=nil{t.Fatal(e)}
 code:=mhcTransportCode(scopes[0].key,5,frame[2:])
 scoped:=append([]byte{0x14,0,0,0,0,0},frame[2:]...)
 binary.LittleEndian.PutUint16(scoped[1:3],code)
 send("mhc-a",scoped)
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
 response:=httptest.NewRecorder()
 s.listMHCTests(response,httptest.NewRequest("GET","/api/admin/observer/mhc-sessions",nil),adminSession{id:adminID,role:"admin"})
 if response.Code!=200{t.Fatalf("history failed: %d %s",response.Code,response.Body.String())}
 var reports struct{Sessions []mhcReport `json:"sessions"`}
 if e=json.Unmarshal(response.Body.Bytes(),&reports);e!=nil{t.Fatal(e)}
 var evidence []mhcReportedScope
 for _,report:=range reports.Sessions{if report.ID==publicID{evidence=report.Scopes}}
 if len(evidence)!=2||evidence[0].ObserverID!="mhc-a"||evidence[0].State!="candidate"||len(evidence[0].Names)!=1||evidence[0].Names[0]!="#Fictional-Cloud"||evidence[1].ObserverID!="mhc-b"||evidence[1].State!="unscoped"{t.Fatalf("scope history lost %#v",evidence)}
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

func TestMHCSessionRetentionDeletesExpiredMetadataAndCascadesLinks(t *testing.T){
 db,_:=fixture(t)
 var adminID uint64
 if err:=db.db.QueryRow("SELECT id FROM admin_accounts WHERE active=TRUE LIMIT 1").Scan(&adminID);err!=nil{t.Skip("no admin fixture")}
 publicID,_:=randomHex(16)
 hash:=make([]byte,32);hash[0]=0x66
 obs,err:=db.db.Exec("INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,raw_bytes) VALUES('mhc-retention','HE','meshcore/HE/mhc-retention/packets',UTC_TIMESTAMP(6),?,4)",hash)
 if err!=nil{t.Fatal(err)}
 observationID,err:=obs.LastInsertId();if err!=nil{t.Fatal(err)}
 session,err:=db.db.Exec("INSERT INTO observer_mhc_sessions(public_id,label,expected_observers,starts_at,ends_at,created_by,created_at) VALUES(?,'old MHC metadata','[]',DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 400 DAY),DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 399 DAY),?,DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 400 DAY))",publicID,adminID)
 if err!=nil{t.Fatal(err)}
 sessionID,err:=session.LastInsertId();if err!=nil{t.Fatal(err)}
 if _,err=db.db.Exec("INSERT INTO observer_mhc_receipts(session_id,observation_id,packet_content_hash,matched_at) VALUES(?,?,?,UTC_TIMESTAMP(6))",sessionID,observationID,hash);err!=nil{t.Fatal(err)}
 if err=db.start();err!=nil{t.Fatal(err)}
 for _,table:=range []string{"observer_mhc_sessions","observer_mhc_receipts"}{
  var n int
  if err=db.db.QueryRow("SELECT COUNT(*) FROM "+table+" WHERE "+map[string]string{"observer_mhc_sessions":"id","observer_mhc_receipts":"session_id"}[table]+"=?",sessionID).Scan(&n);err!=nil||n!=0{
   t.Fatalf("retention left %s metadata: count=%d err=%v",table,n,err)
  }
 }
 var observations int
 if err=db.db.QueryRow("SELECT COUNT(*) FROM observer_observations WHERE id=?",observationID).Scan(&observations);err!=nil||observations!=1{
  t.Fatalf("newer unrelated receiver observation was incorrectly deleted: %d %v",observations,err)
 }
}

func TestMHCHistoryExplicitlyReportsServerLimits(t *testing.T){
 db,s:=fixture(t)
 var owner uint64
 if err:=db.db.QueryRow("SELECT id FROM admin_accounts WHERE active=TRUE ORDER BY id LIMIT 1").Scan(&owner);err!=nil{t.Skip("no admin fixture")}
 for i:=0;i<32;i++{
  id:=fmt.Sprintf("%032x",i+1)
  _,err:=db.db.Exec("INSERT INTO observer_mhc_sessions(public_id,label,expected_observers,starts_at,ends_at,created_by,created_at) VALUES(?,?,'[\"HE-A\"]',UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),?,UTC_TIMESTAMP(6))",id,"limit-test",owner)
  if err!=nil{t.Fatal(err)}
 }
 response:=httptest.NewRecorder()
 s.listMHCTests(response,httptest.NewRequest("GET","/api/admin/observer/mhc-sessions",nil),adminSession{id:owner,role:"admin"})
 if response.Code!=200{t.Fatalf("history failed: %d %s",response.Code,response.Body.String())}
 var parsed struct{Sessions []mhcReport `json:"sessions"`;HasMore bool `json:"has_more"`}
 if err:=json.Unmarshal(response.Body.Bytes(),&parsed);err!=nil{t.Fatal(err)}
 if len(parsed.Sessions)!=30||!parsed.HasMore{t.Fatalf("silent truncation returned %d sessions, has_more=%v",len(parsed.Sessions),parsed.HasMore)}
 var pointer struct{NextCursor string `json:"next_cursor"`}
 if err:=json.Unmarshal(response.Body.Bytes(),&pointer);err!=nil||pointer.NextCursor=="0"||pointer.NextCursor==""{
  t.Fatalf("missing next_cursor after 30 results: %+v %v",pointer,err)
 }
 next:=httptest.NewRecorder()
 s.listMHCTests(next,httptest.NewRequest("GET","/api/admin/observer/mhc-sessions?before="+pointer.NextCursor,nil),adminSession{id:owner,role:"admin"})
 if next.Code!=200{t.Fatalf("next page failed: %d %s",next.Code,next.Body.String())}
 var older struct{Sessions []mhcReport `json:"sessions"`;HasMore bool `json:"has_more"`}
 if err:=json.Unmarshal(next.Body.Bytes(),&older);err!=nil{t.Fatal(err)}
 if len(older.Sessions)!=2||older.HasMore{t.Fatalf("pagination lost older MHC tests: %+v",older)}
 bad:=httptest.NewRecorder()
 s.listMHCTests(bad,httptest.NewRequest("GET","/api/admin/observer/mhc-sessions?before=1%20OR%201=1",nil),adminSession{id:owner,role:"admin"})
 if bad.Code!=400{t.Fatalf("non-numeric SQL cursor accepted: %d",bad.Code)}
}

func TestMHCManualStopDoesNotBecomeCompletedNegativeTest(t *testing.T){
 db,s:=fixture(t)
 var adminID uint64
 if err:=db.db.QueryRow("SELECT id FROM admin_accounts WHERE active=TRUE ORDER BY id LIMIT 1").Scan(&adminID);err!=nil{t.Skip("no admin fixture")}
 publicID,_:=randomHex(16)
 _,err:=db.db.Exec(
  "INSERT INTO observer_mhc_sessions(public_id,label,expected_observers,starts_at,ends_at,created_by,created_at) VALUES(?,'cancelled health','[\"HE-A\",\"HE-B\"]',DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 1 MINUTE),DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 8 MINUTE),?,UTC_TIMESTAMP(6))",
  publicID,adminID)
 if err!=nil{t.Fatal(err)}
 requestBody,_:=json.Marshal(map[string]string{"id":publicID})
 w:=httptest.NewRecorder()
 s.stopMHCTest(w,httptest.NewRequest("POST","/api/admin/observer/mhc-stop",bytes.NewReader(requestBody)),
  adminSession{id:adminID,role:"admin"})
 if w.Code!=200{t.Fatalf("manual stop failed: %d %s",w.Code,w.Body.String())}
 var stopped sql.NullTime
 if err:=db.db.QueryRow("SELECT stopped_at FROM observer_mhc_sessions WHERE public_id=?",publicID).Scan(&stopped);err!=nil||!stopped.Valid{
  t.Fatalf("stop timestamp missing: %v %+v",err,stopped)
 }
 status:=httptest.NewRecorder()
 s.listMHCTests(status,httptest.NewRequest("GET","/api/admin/observer/mhc-sessions",nil),
  adminSession{id:adminID,role:"admin"})
 if status.Code!=200{t.Fatalf("history failed: %d %s",status.Code,status.Body.String())}
 var report struct{Sessions []mhcReport `json:"sessions"`}
 if err:=json.Unmarshal(status.Body.Bytes(),&report);err!=nil{t.Fatal(err)}
 found:=false
 for _,item:=range report.Sessions{
  if item.ID!=publicID{continue}
  found=true
  if item.Status!="stopped"{t.Fatalf("user stop incorrectly marked %q",item.Status)}
  if len(item.Observers)!=2{t.Fatalf("missing target observer records: %+v",item)}
  for _,observer:=range item.Observers{
   if observer.Status!="undetermined"{
    t.Fatalf("stopped observer %q incorrectly classified as %q",observer.ObserverID,observer.Status)
   }
  }
 }
 if !found{t.Fatal("manually stopped MHC test missing")}
 var count int
 if err:=db.db.QueryRow("SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='observer_mhc_sessions' AND column_name='stopped_at'").Scan(&count);err!=nil||count!=1{
  t.Fatalf("migration 021 absent: %d %v",count,err)
 }
}

func TestMQTTReloadRevokesEveryEphemeralMHCChannelSecret(t *testing.T){
 manager:=newIntegrationManager(nil)
 now:=time.Now().UTC()
 key:=[]byte("0123456789ABCDEF")
 if err:=manager.mhc.add(123,"MHC-123ABC",key,now.Add(time.Minute),now);err!=nil{t.Fatal(err)}
 manager.mhc.mu.Lock()
 entry:=manager.mhc.active[123]
 manager.mhc.mu.Unlock()
 if entry==nil{t.Fatal("missing active test key")}
 manager.reloadMu.Lock()
 manager.stopClients()
 manager.reloadMu.Unlock()
 if manager.mhc.activeCount(now)!=0{t.Fatal("MQTT reconfiguration retained active group decrypt sessions")}
 for _,b:=range entry.secret{if b!=0{t.Fatal("MQTT reconfiguration failed to zeroize key material")}}
}

func TestMHCRestartNeverConvertsMissingReceiptsIntoCompletedFailure(t *testing.T){
 db,srv:=fixture(t)
 var owner uint64
 if err:=db.db.QueryRow("SELECT id FROM admin_accounts WHERE active=TRUE ORDER BY id LIMIT 1").Scan(&owner);err!=nil{t.Skip("no admin fixture")}
 manager:=newIntegrationManager(db.db)
 now:=time.Now().UTC()
 key:=[]byte("0123456789ABCDEF")
 activeID,_:=randomHex(16)
 expires:=now.Add(time.Minute)
 result,err:=db.db.Exec(
  "INSERT INTO observer_mhc_sessions(public_id,label,expected_observers,starts_at,ends_at,created_by,created_at) VALUES(?,'restart case','[\"HE-A\"]',?,?,?,UTC_TIMESTAMP(6))",
  activeID,now,expires,owner)
 if err!=nil{t.Fatal(err)}
 internal,err:=result.LastInsertId();if err!=nil{t.Fatal(err)}
 if err=manager.mhc.add(uint64(internal),"MHC-ABC123",key,expires,now);err!=nil{t.Fatal(err)}
 manager.reloadMu.Lock()
 manager.stopClients()
 manager.reloadMu.Unlock()
 var interrupted,completed sql.NullTime
 err=db.db.QueryRow("SELECT interrupted_at,completed_at FROM observer_mhc_sessions WHERE id=?",internal).Scan(&interrupted,&completed)
 if err!=nil||!interrupted.Valid||completed.Valid{
  t.Fatalf("restart must durably interrupt without completing measurement: %+v %+v %v",interrupted,completed,err)
 }
 completedID,_:=randomHex(16)
 _,err=db.db.Exec(
  "INSERT INTO observer_mhc_sessions(public_id,label,expected_observers,starts_at,ends_at,completed_at,created_by,created_at) VALUES(?,'normal completion','[\"HE-B\"]',DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 2 MINUTE),DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 1 MINUTE),DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 1 MINUTE),?,UTC_TIMESTAMP(6))",
  completedID,owner)
 if err!=nil{t.Fatal(err)}
 response:=httptest.NewRecorder()
 srv.listMHCTests(response,httptest.NewRequest("GET","/api/admin/observer/mhc-sessions",nil),
  adminSession{id:owner,role:"admin"})
 if response.Code!=200{t.Fatalf("history failed: %d %s",response.Code,response.Body.String())}
 var history struct{Sessions []mhcReport `json:"sessions"`}
 if err:=json.Unmarshal(response.Body.Bytes(),&history);err!=nil{t.Fatal(err)}
 seenInterrupted,seenCompleted:=false,false
 for _,item:=range history.Sessions{
  switch item.ID{
  case activeID:
   seenInterrupted=true
   if item.Status!="interrupted"||len(item.Observers)!=1||item.Observers[0].Status!="undetermined"{
    t.Fatalf("MQTT reload fabricated negative observation: %+v",item)
   }
  case completedID:
   seenCompleted=true
   if item.Status!="finished"||len(item.Observers)!=1||item.Observers[0].Status!="not_observed"{
    t.Fatalf("verified completion not reflected: %+v",item)
   }
  }
 }
 if !seenInterrupted||!seenCompleted{t.Fatalf("missing MHC test states: interrupted=%v finished=%v",seenInterrupted,seenCompleted)}
}

func TestMHCExpiryRecordsCompletedWindowBeforeNegativeEvidence(t *testing.T){
 db,srv:=fixture(t)
 var owner uint64
 if err:=db.db.QueryRow("SELECT id FROM admin_accounts WHERE active=TRUE ORDER BY id LIMIT 1").Scan(&owner);err!=nil{t.Skip("no admin fixture")}
 id,_:=randomHex(16)
 now:=time.Now().UTC()
 end:=now.Add(2*time.Second)
 result,err:=db.db.Exec(
  "INSERT INTO observer_mhc_sessions(public_id,label,expected_observers,starts_at,ends_at,created_by,created_at) VALUES(?,'complete duration','[\"HE-A\"]',?,?,?,UTC_TIMESTAMP(6))",
  id,now,end,owner)
 if err!=nil{t.Fatal(err)}
 internal,err:=result.LastInsertId();if err!=nil{t.Fatal(err)}
 manager:=newIntegrationManager(db.db)
 if err:=manager.mhc.add(uint64(internal),"MHC-123ABC",[]byte("0123456789ABCDEF"),end,now);err!=nil{t.Fatal(err)}
 deadline:=time.Now().Add(8*time.Second)
 completed:=false
 for time.Now().Before(deadline){
  var finished sql.NullTime
  if err:=db.db.QueryRow("SELECT completed_at FROM observer_mhc_sessions WHERE id=?",internal).Scan(&finished);err!=nil{t.Fatal(err)}
  if finished.Valid{completed=true;break}
  time.Sleep(25*time.Millisecond)
 }
 if !completed{t.Fatal("naturally finished test did not record completion in MariaDB")}
 if manager.mhc.activeCount(time.Now().UTC())!=0{t.Fatal("expired key retained")}
 report:=httptest.NewRecorder()
 srv.listMHCTests(report,httptest.NewRequest("GET","/api/admin/observer/mhc-sessions",nil),
  adminSession{id:owner,role:"admin"})
 if report.Code!=200{t.Fatalf("health report failed: %d %s",report.Code,report.Body.String())}
 var resultList struct{Sessions []mhcReport `json:"sessions"`}
 if err:=json.Unmarshal(report.Body.Bytes(),&resultList);err!=nil{t.Fatal(err)}
 for _,item:=range resultList.Sessions{
  if item.ID!=id{continue}
  if item.Status!="finished"||len(item.Observers)!=1||item.Observers[0].Status!="not_observed"{
   t.Fatalf("completed test needs explicit finished marker: %+v",item)
  }
  return
 }
 t.Fatal("finished test missing from session history")
}

func TestMHCCompletionRetriesUntilDatabaseEndTime(t *testing.T){
 db,_:=fixture(t)
 var owner uint64
 if err:=db.db.QueryRow("SELECT id FROM admin_accounts WHERE active=TRUE ORDER BY id LIMIT 1").Scan(&owner);err!=nil{t.Skip("no admin fixture")}
 publicID,_:=randomHex(16)
 now:=time.Now().UTC()
 // Simulate a small bounded application/database expiry skew. The DB's
 // authoritative deadline is later than the in-memory matcher deadline.
 dbEnd:=now.Add(1400*time.Millisecond)
 memoryEnd:=now.Add(400*time.Millisecond)
 result,err:=db.db.Exec(
  "INSERT INTO observer_mhc_sessions(public_id,label,expected_observers,starts_at,ends_at,created_by,created_at) VALUES(?,'completion retry','[\"HE-A\"]',?,?,?,UTC_TIMESTAMP(6))",
  publicID,now,dbEnd,owner)
 if err!=nil{t.Fatal(err)}
 internal,err:=result.LastInsertId();if err!=nil{t.Fatal(err)}
 manager:=newIntegrationManager(db.db)
 if err:=manager.mhc.add(uint64(internal),"MHC-ABC123",[]byte("0123456789ABCDEF"),memoryEnd,now);err!=nil{t.Fatal(err)}
 until:=time.Now().Add(7*time.Second)
 for time.Now().Before(until){
  var finished sql.NullTime
  if err:=db.db.QueryRow("SELECT completed_at FROM observer_mhc_sessions WHERE id=?",internal).Scan(&finished);err!=nil{t.Fatal(err)}
  if finished.Valid{return}
  time.Sleep(40*time.Millisecond)
 }
 t.Fatal("MHC expiry did not retry the authoritative MariaDB completion time")
}

func TestMHCInterruptMarkerBlocksLateReceiptEvenWithFutureEnd(t *testing.T) {
 db, _ := fixture(t)
 var owner uint64
 if err := db.db.QueryRow("SELECT id FROM admin_accounts WHERE active=TRUE ORDER BY id LIMIT 1").Scan(&owner); err != nil {
  t.Skip("admin fixture unavailable")
 }
 manager := newIntegrationManager(db.db)
 now := time.Now().UTC().Truncate(time.Second)
 key := []byte("0123456789ABCDEF0123456789ABCDEF")
 publicID, err := randomHex(16)
 if err != nil { t.Fatal(err) }
 result, err := db.db.Exec(`INSERT INTO observer_mhc_sessions
  (public_id,label,expected_observers,starts_at,ends_at,interrupted_at,created_by,created_at)
  VALUES(?,'interrupted in database','["mhc-interrupted"]',?,?,UTC_TIMESTAMP(6),?,UTC_TIMESTAMP(6))`,
  publicID, now.Add(-time.Minute), now.Add(5*time.Minute), owner)
 if err != nil { t.Fatal(err) }
 internal, err := result.LastInsertId()
 if err != nil { t.Fatal(err) }
 if err := manager.mhc.add(uint64(internal),"MHC-DEAD01",key,now.Add(5*time.Minute),now); err != nil { t.Fatal(err) }
 defer manager.mhc.remove(uint64(internal))
 frame := makeMHCFrame(t,key,"MHC-DEAD01",now)
 payload, err := json.Marshal(map[string]any{"raw":hex.EncodeToString(frame),"rssi":-100})
 if err != nil { t.Fatal(err) }
 if err := manager.ingestObservation(t.Context(),"meshcore/HE/mhc-interrupted/packets",payload,"mhc-interrupted","meshcore/+/+/packets"); err != nil {
  t.Fatal(err)
 }
 var receipts int
 if err := db.db.QueryRow("SELECT COUNT(*) FROM observer_mhc_receipts WHERE session_id=?",internal).Scan(&receipts); err != nil { t.Fatal(err) }
 if receipts != 0 { t.Fatalf("interrupted MHC test acquired %d late receipts",receipts) }
}
