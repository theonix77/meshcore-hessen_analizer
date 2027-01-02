package main

import (
 "crypto/sha256"
 "encoding/json"
 "net/http/httptest"
 "net/url"
 "testing"
 "time"
)
func TestShortestObservedRouteSpanPreservesDirectionAndRepeatedHashes(t *testing.T){
 for _,tc:=range []struct{path []string;from,to string;wanted string;valid bool}{
  {[]string{"aa","bb","cc","dd"},"bb","dd","bb>cc>dd",true},
  {[]string{"dd","cc","bb"},"bb","dd","",true},
  {[]string{"aa","cc","aa","bb"},"aa","bb","aa>bb",true},
  {[]string{"aa","bb","aa"},"aa","aa","aa>bb>aa",true},
  {[]string{"aa","bb"},"aa","aa","",true},
  {[]string{"aa","bbbb"},"aa","bb","",false},
 }{
  got,valid:=shortestObservedRouteSpan(tc.path,tc.from,tc.to)
  joined:=""
  for i,hop:=range got{if i>0{joined+=">"};joined+=hop}
  if joined!=tc.wanted||valid!=tc.valid{t.Fatalf("%+v => %q %t",tc,joined,valid)}
 }
}
func TestObserverRouteSearchAcrossActualReceptionRegions(t *testing.T){
 db,s:=fixture(t)
 now:=time.Now().UTC().Add(-time.Minute)
 fp:=sha256.Sum256([]byte(t.Name()))
 insert:=func(region,path string,at time.Time){
  t.Helper()
  _,err:=db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,hash_size,path_hashes) VALUES('route-fixture',?,'internal',?,?,4,64,1,?)`,region,at,fp[:],path)
  if err!=nil{t.Fatal(err)}
 }
 insert("HE",`["01","aa","bb","cc"]`,now)
 insert("BY",`["aa","bb","cc","02"]`,now.Add(-time.Second))
 insert("HE",`["cc","bb","aa"]`,now)
 insert("HE",`["aa","dd","cc"]`,now)
 insert("NW",`["aa","bb","cc"]`,now.Add(-48*time.Hour))
 // A TRACE payload contains an intended route, not a received routing header.
 if _,err:=db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,hash_size,path_hashes,trace_tag) VALUES('route-fixture','HE','internal',?,?,9,64,1,'["aa","bb","cc"]',77)`,now,fp[:]);err!=nil{t.Fatal(err)}
 call:=func(from,to,regions,shared,role string)(routeSearchResponse,int){
  q:=url.Values{"hours":{"24"},"from":{from},"to":{to},"regions":{regions},"shared_only":{shared}}
  w:=httptest.NewRecorder()
  s.observerRouteSearch(w,httptest.NewRequest("GET","/api/admin/observer/route-search?"+q.Encode(),nil),adminSession{role:role})
  var out routeSearchResponse
  if w.Code==200{if err:=json.Unmarshal(w.Body.Bytes(),&out);err!=nil{t.Fatal(err)}}
  return out,w.Code
 }
 out,code:=call("aa","cc","HE,BY","1","admin")
 if code!=200||len(out.Spans)!=1||out.Spans[0].Receipts!=2||len(out.Spans[0].Regions)!=2||out.Spans[0].Path[1]!="bb"||out.Spans[0].LatestReceipt==""||out.ExaminedReceipts!=4{t.Fatalf("shared search: %d %+v",code,out)}
 out,code=call("aa","cc","HE","","admin")
 if code!=200||len(out.Spans)!=2{t.Fatalf("single region: %d %+v",code,out)}
 for _,tc:=range []struct{from,to,regions,shared,role string;code int}{
  {"aa","bbbb","","","admin",400},{"aa","cc","HE,he","","admin",400},{"aa","cc","","2","admin",400},{"aa","cc","","","auditor",403},
 }{_,code=call(tc.from,tc.to,tc.regions,tc.shared,tc.role);if code!=tc.code{t.Fatalf("invalid request %+v returned %d",tc,code)}}
}
