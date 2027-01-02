package main

import (
 "context"
 "crypto/sha256"
 "encoding/hex"
 "net/http/httptest"
 "strconv"
 "testing"
 "time"
)

func TestObserverScopeCandidatesBoundedAndExactPrefix(t *testing.T){
 db,_:=fixture(t)
 now:=time.Date(2025,1,2,12,0,0,0,time.UTC)
 node:=sha256.Sum256([]byte("scope-node-"+t.Name()))
 packet:=sha256.Sum256([]byte("scope-frame-"+t.Name()))
 // A real routing prefix is independent of the stored SHA-256 pseudonym.
 _,e:=db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,advert_node_hash,advert_prefix,advert_role,advert_verified) VALUES('scope-synthetic','HE','internal',?,?,4,101,?,?,2,TRUE)`,now.Add(-time.Minute),packet[:],node[:],[]byte{0xab,0xcd})
 if e!=nil{t.Fatal(e)}
 add:=func(path string,version,ptype,route int,at time.Time)string{
  t.Helper()
  r,e:=db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_version,packet_type,route_type,path_hashes,raw_bytes) VALUES('scope-synthetic','HE','internal',?,?,?,?,?,?,10)`,at,packet[:],version,ptype,route,path)
  if e!=nil{t.Fatal(e)}
  id,e:=r.LastInsertId();if e!=nil{t.Fatal(e)}
  return strconv.FormatInt(id,10)
 }
 add(`["ab"]`,0,5,0,now.Add(-30*time.Second))
 newest:=add(`["abcd"]`,0,5,1,now.Add(-20*time.Second))
 add(`["abce"]`,0,5,1,now.Add(-10*time.Second))
 add(`["abcd"]`,1,5,1,now.Add(-10*time.Second))
 add(`["abcd"]`,0,9,1,now.Add(-10*time.Second))
 add(`["abcd"]`,0,5,2,now.Add(-10*time.Second))
 add(`["abcd"]`,0,5,1,now.Add(-2*time.Hour))
 out,e:=loadObserverScopeCandidates(context.Background(),db.db,hex.EncodeToString(node[:]),1,1,now.Add(-time.Hour),now)
 if e!=nil||len(out.IDs)!=1||out.IDs[0]!=newest||!out.Truncated{t.Fatalf("unexpected candidates %+v / %v",out,e)}
 unknown:=sha256.Sum256([]byte("unknown-"+t.Name()))
 out,e=loadObserverScopeCandidates(context.Background(),db.db,hex.EncodeToString(unknown[:]),1,20,now.Add(-time.Hour),now)
 if e!=nil||len(out.IDs)!=0{t.Fatalf("unknown identity invented candidates %+v / %v",out,e)}
}

func TestObserverScopeCandidatesRequiresAdminAndValidQuery(t *testing.T){
 s:=&server{}
 for _,tc:=range []struct{role,url string;want int}{
  {"auditor","/api/admin/observer/scope-candidates",403},
  {"admin","/api/admin/observer/scope-candidates?id=bad&hours=1&limit=2",400},
 }{
  w:=httptest.NewRecorder();s.observerScopeCandidates(w,httptest.NewRequest("GET",tc.url,nil),adminSession{role:tc.role})
  if w.Code!=tc.want{t.Fatalf("HTTP %d, want %d",w.Code,tc.want)}
 }
}
