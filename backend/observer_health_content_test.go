package main

import (
 "bytes"
 "database/sql"
 "encoding/hex"
 "encoding/json"
 "net/http/httptest"
 "strings"
 "testing"
 "time"
)

func TestHealthContentModeRequiresVerifiedAnchorAndMatchingWindow(t *testing.T){
 start:=time.Now().UTC().Add(-3*time.Minute)
 end:=start.Add(2*time.Minute)
 fingerprint:=bytes.Repeat([]byte{0xa1},32)
 content:=bytes.Repeat([]byte{0xb2},32)
 tag:=sql.NullInt64{}
 where,args,err:=healthObservationModeWhere(fingerprint,content,"content",tag,start,end)
 if err!=nil||where!="packet_content_hash=? AND received_at BETWEEN ? AND ?"||len(args)!=3{
  t.Fatalf("content mode uses wrong selector: %q / %d / %v",where,len(args),err)
 }
 for _,bad:=range []struct{fp,content []byte;mode string;tag sql.NullInt64}{
  {nil,content,"content",tag},
  {fingerprint,nil,"content",tag},
  {fingerprint,content,"garbage",tag},
  {fingerprint,content,"content",sql.NullInt64{Int64:3,Valid:true}},
 }{
  if _,_,err:=healthObservationModeWhere(bad.fp,bad.content,bad.mode,bad.tag,start,end);err==nil{
   t.Fatal("invalid content selector accepted")
  }
 }
}

func TestHealthContentModeCorrelatesChangedFramesOnlyByExplicitAdminOptIn(t *testing.T){
 db,s:=fixture(t)
 var adminID uint64
 if err:=db.db.QueryRow("SELECT id FROM admin_accounts WHERE active=TRUE ORDER BY id LIMIT 1").Scan(&adminID);err!=nil{
  t.Skip("no admin fixture available")
 }
 now:=time.Now().UTC().Add(-2*time.Minute)
 fpA:=bytes.Repeat([]byte{0xd1},32)
 fpB:=bytes.Repeat([]byte{0xd2},32)
 content:=bytes.Repeat([]byte{0xe1},32)
 insert:=func(observer string,frame []byte,path string)uint64{
  t.Helper()
  res,err:=db.db.Exec(
   "INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_content_hash,packet_version,packet_type,path_hashes,raw_bytes) VALUES(?,?,?,?,?,?,?,?,?,2)",
   observer,"HE","meshcore/HE/health/packets",now,frame,content,0,5,path)
  if err!=nil{t.Fatal(err)}
  id,err:=res.LastInsertId();if err!=nil{t.Fatal(err)}
  return uint64(id)
 }
 anchor:=insert("health-content-A",fpA,`["aa"]`)
 insert("health-content-B",fpB,`["aa","bb"]`)
 windowStart:=now.Add(-time.Second).Format(time.RFC3339)
 windowEnd:=now.Add(3*time.Second).Format(time.RFC3339)
 post:=func(mode string,anchorID uint64,fingerprint string) (int,string){
  t.Helper()
  body,_:=json.Marshal(healthCheckInput{
   Label:"Test Inhaltsmodus",PacketFingerprint:fingerprint,
   PacketAnchorID:anchorID,MatchMode:mode,StartsAt:windowStart,EndsAt:windowEnd,
   ExpectedObservers:[]string{"health-content-A","health-content-B"},
  })
  w:=httptest.NewRecorder()
  s.createObserverHealthCheck(w,httptest.NewRequest("POST","/api/admin/observer/health-checks",bytes.NewReader(body)),
   adminSession{id:adminID,role:"admin"})
  var response map[string]string
  _=json.Unmarshal(w.Body.Bytes(),&response)
  return w.Code,response["id"]
 }
 for _,tc:=range []struct{mode string;anchor uint64;fingerprint string}{
  {"content",0,hex.EncodeToString(fpA)},
  {"content",anchor,hex.EncodeToString(fpB)},
  {"content",anchor,hex.EncodeToString(bytes.Repeat([]byte{0xaa},32))},
 }{
  status,_:=post(tc.mode,tc.anchor,tc.fingerprint)
  if status!=400{t.Fatalf("unsafe content mode accepted: %+v status %d",tc,status)}
 }
 contentStatus,contentID:=post("content",anchor,hex.EncodeToString(fpA))
 if contentStatus!=200||contentID==""{t.Fatalf("content mode failed: %d %s",contentStatus,contentID)}
 frameStatus,frameID:=post("frame",0,hex.EncodeToString(fpA))
 if frameStatus!=200||frameID==""{t.Fatalf("frame mode failed: %d %s",frameStatus,frameID)}
 response:=httptest.NewRecorder()
 s.listObserverHealthChecks(response,httptest.NewRequest("GET","/api/admin/observer/health-checks",nil),
  adminSession{id:adminID,role:"admin"})
 if response.Code!=200{t.Fatalf("listing failed: %d %s",response.Code,response.Body.String())}
 var result struct {Checks []healthCheckResult `json:"health_checks"`}
 if err:=json.Unmarshal(response.Body.Bytes(),&result);err!=nil{t.Fatal(err)}
 matched:=0
 for _,item:=range result.Checks{
  if item.ID!=contentID&&item.ID!=frameID{continue}
  matched++
  status:=map[string]string{}
  for _,observer:=range item.Observers{status[observer.ObserverID]=observer.Status}
  if item.ID==contentID{
   if item.MatchMode!="content"||status["health-content-A"]!="beobachtet"||
    status["health-content-B"]!="beobachtet"{
    t.Fatalf("content mode failed to include changed-path receipt: %+v",item)
   }
  }else{
   if item.MatchMode!="frame"||status["health-content-A"]!="beobachtet"||
    status["health-content-B"]!="nicht beobachtet"{
    t.Fatalf("strict frame mode was widened: %+v",item)
   }
  }
 }
 if matched!=2{t.Fatalf("missing stored modes: %d",matched)}
 var stored []byte
 if err:=db.db.QueryRow("SELECT packet_content_hash FROM observer_health_checks WHERE public_id=? AND match_mode='content'",contentID).Scan(&stored);err!=nil||!bytes.Equal(stored,content){
  t.Fatalf("explicit content hash not persisted: %v %x",err,stored)
 }
}

func TestHealthContentInputCannotSelectUnknownMode(t *testing.T){
 db,s:=fixture(t)
 var adminID uint64
 if err:=db.db.QueryRow("SELECT id FROM admin_accounts WHERE active=TRUE LIMIT 1").Scan(&adminID);err!=nil{t.Skip("no admin")}
 body:=strings.NewReader(`{"label":"Test","packet_fingerprint":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","match_mode":"unsafe","starts_at":"2026-10-29T13:00:00Z","ends_at":"2026-10-29T13:01:00Z"}`)
 w:=httptest.NewRecorder()
 s.createObserverHealthCheck(w,httptest.NewRequest("POST","/api/admin/observer/health-checks",body),
  adminSession{id:adminID,role:"admin"})
 if w.Code!=400{t.Fatalf("unrecognized matching mode accepted: %d",w.Code)}
}

func TestHealthContentMigration019Applied(t *testing.T){
 db,_:=fixture(t)
 var count int
 if err:=db.db.QueryRow("SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='observer_health_checks' AND column_name IN ('packet_content_hash','match_mode')").Scan(&count);err!=nil||count!=2{
  t.Fatalf("migration 019 missing content columns: %d %v",count,err)
 }
 var version int
 if err:=db.db.QueryRow("SELECT MAX(version) FROM schema_version").Scan(&version);err!=nil||version<19{
  t.Fatalf("migration 019 missing in version history: %v (%d)",err,version)
 }
}
