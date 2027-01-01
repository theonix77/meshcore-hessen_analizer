package main

import (
 "bytes"
 "context"
 "fmt"
 "net/http/httptest"
 "crypto/sha256"
 "testing"
 "time"
)

func TestObserverPathCandidatesMatchContentAcrossDifferentFrames(t *testing.T){
 db,_:=fixture(t)
 now:=time.Now().UTC().Add(-time.Minute)
 content:=sha256.Sum256([]byte("v1-synthetic-private-payload-candidate"))
 rawA:=sha256.Sum256([]byte("raw-frame-path-a"))
 rawB:=sha256.Sum256([]byte("raw-frame-path-b"))
 rawC:=sha256.Sum256([]byte("other-payload"))
 insert:=func(observer string,rawHash,contentHash []byte,at time.Time,path string)uint64{
  t.Helper()
  result,err:=db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_content_hash,packet_version,packet_type,route_type,path_hashes,raw_bytes) VALUES(?,?,?,?,?,?,?,?,?,?,2)`,
    observer,"HE","meshcore/HE/tests/packets",at,rawHash,contentHash,0,5,1,path)
  if err!=nil{t.Fatal(err)}
  id,err:=result.LastInsertId();if err!=nil{t.Fatal(err)}
  return uint64(id)
 }
 anchor:=insert("path-A",rawA[:],content[:],now,`["01"]`)
 insert("path-B",rawB[:],content[:],now.Add(1500*time.Millisecond),`["01","02"]`)
 insert("path-A",rawA[:],content[:],now.Add(2*time.Second),`["01"]`)
 insert("path-old",rawB[:],content[:],now.Add(-45*time.Second),`["04"]`)
 insert("path-unrelated",rawC[:],rawC[:],now,`["05"]`)
 got,err:=loadObserverPathCandidates(context.Background(),db.db,anchor)
 if err!=nil{t.Fatal(err)}
 if !got.Available||got.CandidateCount!=2||got.Truncated||len(got.Candidates)!=2{
  t.Fatalf("unbounded/incorrect content evidence: %+v",got)
 }
 if got.Candidates[0].ObserverID!="path-B" ||got.Candidates[0].ExactFrame||
  len(got.Candidates[0].PathHashes)!=2||got.Candidates[1].ObserverID!="path-A"||
  !got.Candidates[1].ExactFrame{
  t.Fatalf("failed to distinguish path changes from identical frames: %+v",got.Candidates)
 }
}

func TestObserverPathCandidatesDoNotInventHistoricalHashes(t *testing.T){
 db,_:=fixture(t)
 raw:=bytes.Repeat([]byte{0x12},32)
 result,err:=db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,raw_bytes) VALUES('path-legacy','HE','meshcore/HE/legacy/packets',UTC_TIMESTAMP(6),?,2)`,raw)
 if err!=nil{t.Fatal(err)}
 anchor,_:=result.LastInsertId()
 got,err:=loadObserverPathCandidates(context.Background(),db.db,uint64(anchor))
 if err!=nil||got.Available||len(got.Candidates)!=0{
  t.Fatalf("legacy record must remain uncorrelated: %+v %v",got,err)
 }
}

func TestObserverPathCandidatesRequiresAdminAndValidAnchor(t *testing.T){
 s:=&server{}
 for _,tc:=range []struct{role,url string;want int}{
  {"auditor","/api/admin/observer/path-candidates?id=1",403},
  {"admin","/api/admin/observer/path-candidates",400},
  {"admin","/api/admin/observer/path-candidates?id=not-an-id",400},
  {"admin","/api/admin/observer/path-candidates?id=0",400},
  {"admin","/api/admin/observer/path-candidates?id=-1",400},
  {"admin","/api/admin/observer/path-candidates?id=1&changed_only=yes",400},
 }{
  w:=httptest.NewRecorder()
  s.observerPathCandidates(w,httptest.NewRequest("GET",tc.url,nil),adminSession{role:tc.role})
  if w.Code!=tc.want{t.Fatalf("URL %s role %s status %d want %d",tc.url,tc.role,w.Code,tc.want)}
 }
}

func TestObserverPathCandidatesTruncationReportsAccurateCount(t *testing.T){
 db,_:=fixture(t)
 content:=sha256.Sum256([]byte("candidate-count-test-"+t.Name()))
 anchorFrame:=sha256.Sum256([]byte("anchor-"+t.Name()))
 now:=time.Now().UTC().Add(-time.Minute).Truncate(time.Second)
 var id uint64
 for i:=0;i<observerPathCandidateLimit+12;i++{
  frame:=sha256.Sum256([]byte("frame-"+t.Name()+fmt.Sprint(i)))
  if i==0{frame=anchorFrame}
  result,err:=db.db.Exec(
   "INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_content_hash,packet_version,packet_type,raw_bytes) VALUES(?,?,?,?,?,?,0,5,2)",
   "candidate-limit-"+t.Name(),"HE","meshcore/HE/candidate-test/packets",now,frame[:],content[:])
  if err!=nil{t.Fatal(err)}
  if i==0{n,err:=result.LastInsertId();if err!=nil{t.Fatal(err)};id=uint64(n)}
 }
 got,err:=loadObserverPathCandidates(context.Background(),db.db,id)
 if err!=nil{t.Fatal(err)}
 if got.CandidateCount!=observerPathCandidateLimit+11||len(got.Candidates)!=observerPathCandidateLimit||!got.Truncated{
  t.Fatalf("must report total and limited visible candidates separately: %+v",got)
 }
}

func TestObserverChangedOnlyFilterIsAppliedBeforeLimit(t *testing.T){
 db,_:=fixture(t)
 content:=sha256.Sum256([]byte("changed-only-server-side-"+t.Name()))
 frame:=sha256.Sum256([]byte("identical-raw-frame-"+t.Name()))
 changed:=sha256.Sum256([]byte("changed-raw-frame-"+t.Name()))
 now:=time.Now().UTC().Add(-time.Minute).Truncate(time.Second)
 add:=func(hash []byte) uint64 {
  t.Helper()
  result,err:=db.db.Exec(
   "INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_content_hash,packet_version,packet_type,raw_bytes) VALUES(?,?,?,?,?,?,0,5,2)",
   "candidate-changed-"+t.Name(),"HE","meshcore/HE/test/packets",now,hash,content[:])
  if err!=nil{t.Fatal(err)}
  id,err:=result.LastInsertId();if err!=nil{t.Fatal(err)}
  return uint64(id)
 }
 anchor:=add(frame[:])
 for i:=0;i<observerPathCandidateLimit+5;i++{add(frame[:])}
 add(changed[:])
 result,err:=loadObserverPathCandidatesFiltered(context.Background(),db.db,anchor,true)
 if err!=nil{t.Fatal(err)}
 if !result.Available||!result.ChangedOnly||result.Truncated||
  result.CandidateCount!=1||len(result.Candidates)!=1||result.Candidates[0].ExactFrame {
  t.Fatalf("changed path candidate missed after full pre-limit filtering: %+v",result)
 }
 unfiltered,err:=loadObserverPathCandidates(context.Background(),db.db,anchor)
 if err!=nil{t.Fatal(err)}
 if unfiltered.ChangedOnly||unfiltered.CandidateCount!=observerPathCandidateLimit+6||
  !unfiltered.Truncated||len(unfiltered.Candidates)!=observerPathCandidateLimit {
  t.Fatalf("unfiltered count/limit incorrect: %+v",unfiltered)
 }
}

func TestTracePathCandidatesDeclareTargetInsteadOfTraversedPath(t *testing.T){
 db,_:=fixture(t)
 h:=sha256.Sum256([]byte("trace-content-"+t.Name()))
 var anchor uint64
 for i:=0;i<2;i++{
  raw:=sha256.Sum256([]byte(fmt.Sprint(i)+t.Name()))
  result,err:=db.db.Exec("INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_content_hash,packet_version,packet_type,route_type,path_hashes,raw_bytes) VALUES('trace-candidate','HE','internal',UTC_TIMESTAMP(6),?,?,0,9,2,'[\"aa\",\"bb\"]',15)",raw[:],h[:])
  if err!=nil{t.Fatal(err)};if i==0{id,err:=result.LastInsertId();if err!=nil{t.Fatal(err)};anchor=uint64(id)}
 }
 got,err:=loadObserverPathCandidates(t.Context(),db.db,anchor)
 if err!=nil||!got.TraceTarget||got.CandidateCount!=1{t.Fatalf("TRACE target classification missing: %+v %v",got,err)}
}
