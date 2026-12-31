package main

import (
 "crypto/sha256"
 "encoding/hex"
 "encoding/json"
 "fmt"
 "net/http/httptest"
 "net/url"
 "strings"
 "testing"
 "time"
)

func TestObserverDirectorySearchGroupsSignedNodesAndObserverIdentities(t *testing.T){
 db,s:=fixture(t)
 suffix,_:=randomHex(5)
 term:="directory-"+suffix
 node:=sha256.Sum256([]byte(term+"-verified"))
 other:=sha256.Sum256([]byte(term+"-unverified"))
 fp:=sha256.Sum256([]byte(term+"-packet"))
 now:=time.Now().UTC().Add(-time.Minute)
 insert:=func(observer,region,name string,identity [32]byte,verified bool,at time.Time){
  t.Helper()
  _,err:=db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,advert_node_hash,advert_prefix,advert_role,advert_verified,advert_name) VALUES(?,?,'internal',?,?,4,64,?,UNHEX('abcd'),2,?,?)`,observer,region,at,fp[:],identity[:],verified,name)
  if err!=nil{t.Fatal(err)}
 }
 observer:=term+"-station"
 insert(observer,"HE",term+"-old",node,true,now.Add(-time.Hour/2))
 insert(observer,"BY",term+"-new",node,true,now)
 insert(observer,"HE",term+"-fake",other,false,now)
 insert(term+"-expired","HE",term+"-expired",sha256.Sum256([]byte(term+"-expired")),true,now.Add(-48*time.Hour))
 call:=func(kind,search,hours,role string)(observerDirectoryResult,*httptest.ResponseRecorder){
  w:=httptest.NewRecorder()
  s.observerDirectorySearch(w,httptest.NewRequest("GET","/api/admin/observer/directory?"+url.Values{"kind":{kind},"search":{search},"hours":{hours}}.Encode(),nil),adminSession{role:role})
  var out observerDirectoryResult
  if w.Code==200{if err:=json.Unmarshal(w.Body.Bytes(),&out);err!=nil{t.Fatal(err)}}
  return out,w
 }
 out,w:=call("node",term,"24","admin")
 if w.Code!=200||len(out.Hits)!=1||out.Hits[0].ID!=hex.EncodeToString(node[:])||out.Hits[0].Name!=term+"-new"||out.Hits[0].MatchingBelege!=2||out.Hits[0].Region!="BY"{t.Fatalf("node results: %d %+v %s",w.Code,out,w.Body.String())}
 if strings.Contains(w.Body.String(),term+"-fake"){t.Fatal("unverified name leaked")}
 out,w=call("observer",term,"24","admin")
 if w.Code!=200||len(out.Hits)!=1||out.Hits[0].ID!=observer||out.Hits[0].MatchingBelege!=3||out.Hits[0].Name!=""{t.Fatalf("observer results: %d %+v",w.Code,out)}
 out,w=call("node",hex.EncodeToString(node[:])[:12],"24","admin")
 if w.Code!=200||len(out.Hits)!=1{t.Fatalf("pseudonym search: %d %+v",w.Code,out)}
 out,w=call("node","%","24","admin")
 if w.Code!=200||len(out.Hits)!=0{t.Fatalf("literal wildcard: %d %+v",w.Code,out)}
 for _,tc:=range []struct{kind,term,hours string}{{"channel",term,"24"},{"node","", "24"},{"node",term,"721"},{"node","abc\x01","24"}}{
  _,w=call(tc.kind,tc.term,tc.hours,"admin");if w.Code!=400{t.Fatalf("invalid input accepted: %+v %d",tc,w.Code)}
 }
 _,w=call("node",term,"24","auditor");if w.Code!=403{t.Fatalf("auditor accepted: %d",w.Code)}
 w=httptest.NewRecorder();s.handler().ServeHTTP(w,httptest.NewRequest("GET","/api/admin/observer/directory?kind=node&search=abc&hours=24",nil));if w.Code!=401{t.Fatalf("anonymous accepted: %d",w.Code)}
 // The existing 30-day choice must also open the 30-day observer detail.
 w=httptest.NewRecorder();s.observerDetail(w,httptest.NewRequest("GET","/api/admin/observer/detail?id="+observer+"&hours=720",nil),adminSession{role:"admin"});if w.Code!=200{t.Fatalf("30-day detail: %d %s",w.Code,w.Body.String())}
 for i:=0;i<26;i++{id:=fmt.Sprintf("%s-many-%02d",term,i);insert(id,"HE",id,sha256.Sum256([]byte(id)),true,now)}
 out,w=call("node",term+"-many","24","admin")
 if w.Code!=200||len(out.Hits)!=25||!out.Truncated{t.Fatalf("bound: %d %+v",w.Code,out)}
}
