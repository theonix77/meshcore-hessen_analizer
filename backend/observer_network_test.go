package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestObserverNetworkReturnsPseudonymousNodesCollisionsAndPathEvidence(t *testing.T) {
	db, s := fixture(t)
	now := time.Now().UTC()
	fingerprint := bytes.Repeat([]byte{0x31}, 32)
	for index, nodeHash := range [][]byte{bytes.Repeat([]byte{0x11}, 32), bytes.Repeat([]byte{0x22}, 32)} {
		// The two nodes report different widths of the same initial public
		// routing byte. Their possible collision must not be hidden.
		publicPrefix:=[]byte{0xaa}
		if index==1 {publicPrefix=[]byte{0xaa,0xbb}}
		_, err := db.db.Exec(`INSERT INTO observer_observations
			(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,route_type,rssi,snr,raw_bytes,advert_node_hash,advert_prefix,advert_role,advert_verified,advert_timestamp,advert_clock_drift_seconds)
			VALUES(?,?,?,?,?,4,?,?,?,101,?,?,2,TRUE,?,?)`, "observer-a", "HE", "meshcore/HE/observer-a/packets", now.Add(time.Duration(index)*time.Millisecond), fingerprint, index+1, -80+index, 4+index, nodeHash, publicPrefix, 1_700_000_000+index, 42+index)
		if err != nil {
			t.Fatal(err)
		}
	}
	// A second signed ADVERT for the same pseudonymous Node arrives with
	// a longer public-key prefix. The network list must keep one Node and
	// count both receptions, regardless of advertised path-hash width.
	if _,err:=db.db.Exec(`INSERT INTO observer_observations
		(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,route_type,rssi,snr,raw_bytes,advert_node_hash,advert_prefix,advert_role,advert_verified)
		VALUES('observer-a','HE','internal',?,?,4,1,-83,6,101,?,UNHEX('aacc'),2,TRUE)`,
		now.Add(2*time.Second),fingerprint,bytes.Repeat([]byte{0x11},32));err!=nil{t.Fatal(err)}
	// A third node has an unrelated SHA-256 pseudonym, while the public
	// routing prefix is "bb". Only the prefix may be used for candidate matching.
	if _,err:=db.db.Exec(`INSERT INTO observer_observations
		(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,route_type,rssi,snr,raw_bytes,advert_node_hash,advert_prefix,advert_role,advert_verified)
		VALUES('observer-a','HE','meshcore/HE/observer-a/packets',?,?,4,1,-85,6,101,?,UNHEX('bb'),2,TRUE)`,now,fingerprint,bytes.Repeat([]byte{0x33},32));err!=nil{t.Fatal(err)}
	path, _ := json.Marshal([]string{"bb", "aa", "cc"})
	if _, err := db.db.Exec(`INSERT INTO observer_observations
		(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,path_hashes)
		VALUES('observer-a','HE','meshcore/HE/observer-a/packets',?,?,5,12,?)`, now, fingerprint, path); err != nil {
		t.Fatal(err)
	}

 if _,err:=db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,path_hashes,trace_tag) VALUES('observer-a','HE','internal',?,?,9,64,'["aa","ff","ee"]',77)`,now,fingerprint);err!=nil{t.Fatal(err)}
	w := httptest.NewRecorder()
	r := httptest.NewRequest("GET", "/api/admin/observer/network?hours=1", nil)
	s.observerNetwork(w, r, adminSession{role: "admin"})
	if w.Code != 200 {
		t.Fatalf("status %d: %s", w.Code, w.Body.String())
	}
	var result networkResult
	if err := json.Unmarshal(w.Body.Bytes(), &result); err != nil {
		t.Fatal(err)
	}
	if len(result.Nodes) != 3 || len(result.Collisions) < 1 {
		t.Fatalf("nodes=%d collisions=%d body=%s", len(result.Nodes), len(result.Collisions), w.Body.String())
	}
	if result.Status.Observations < 3 || result.Status.Observers != 1 || result.Status.RecentObservers5M != 1 || result.Status.BrokerSources != 1 {
		t.Fatalf("missing network reception status: %+v", result.Status)
	}
	foundCollision := false
	foundClockEvidence := false
	foundFloodAdvert := false
	foundDirectAdvert := false
	foundCombinedNode:=false
	for _, node := range result.Nodes {
		if node.ID==strings.Repeat("11",32) && node.Observations==2 && node.Prefix=="aacc" {foundCombinedNode=true}
		if node.Role == 2 && node.ClockDriftSeconds != nil && node.ClockCheckedAt != "" {
			foundClockEvidence = true
		}
		foundFloodAdvert = foundFloodAdvert || node.FloodAdverts > 0
		foundDirectAdvert = foundDirectAdvert || node.DirectAdverts == 1
	}
	for _, collision := range result.Collisions {
		if collision.Prefix == "aa" && collision.Nodes >= 2 {
			foundCollision = true
		}
	}
	if len(result.Nodes[0].ID) != 64 || !foundCollision || !foundClockEvidence || !foundFloodAdvert || !foundDirectAdvert || !foundCombinedNode {
		t.Fatalf("unsafe or missing pseudonymous identity: %+v", result)
	}
	if len(result.Edges) != 2 || len(result.Routes) != 1 {
		t.Fatalf("missing path evidence: %+v", result.Edges)
	}
	if result.Routes[0].Observations != 1 || len(result.Routes[0].Path) != 3 || result.Routes[0].Observers != 1 || result.Routes[0].Evidence == "" {
		t.Fatalf("route catalogue missing evidence: %+v", result.Routes)
	}
	resolved := false
	for _, edge := range result.Edges {
		if edge.From == "bb" && edge.FromNodeID == strings.Repeat("33", 32) && !edge.FromAmbiguous && edge.ToAmbiguous && edge.Evidence != "" {
			resolved = true
		}
	}
	if !resolved {
		t.Fatalf("unique path prefix was not linked conservatively: %+v", result.Edges)
	}
}

// A bounded SQL result must not hide a node found by a user search just
// because 500 newer unrelated ADVERT identities were stored first.
func TestObserverNetworkSearchBeforeLimitAndTruncation(t *testing.T) {
 db,s:=fixture(t)
 now:=time.Now().UTC().Add(-time.Minute)
 tx,err:=db.db.Begin()
 if err!=nil{t.Fatal(err)}
 defer tx.Rollback()
 stmt,err:=tx.Prepare(`INSERT INTO observer_observations
  (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,advert_node_hash,advert_prefix,advert_role,advert_verified)
  VALUES('search-observer','HE','internal',?,?,4,101,?,?,2,TRUE)`)
 if err!=nil{t.Fatal(err)}
 defer stmt.Close()
 var firstNode string
 for i:=0;i<501;i++{
  id:=bytes.Repeat([]byte{0x75},32)
  id[30],id[31]=byte(i>>8),byte(i)
  fp:=bytes.Repeat([]byte{0x51},32)
  fp[30],fp[31]=byte(i>>8),byte(i)
  at:=now.Add(time.Duration(i)*time.Millisecond)
  if i==0{firstNode=hex.EncodeToString(id)}
  if _,err:=stmt.Exec(at,fp,id,id[:1]);err!=nil{t.Fatal(err)}
 }
 if err:=stmt.Close();err!=nil{t.Fatal(err)}
 if err:=tx.Commit();err!=nil{t.Fatal(err)}
 find:=httptest.NewRecorder()
 s.observerNetwork(find,httptest.NewRequest("GET","/api/admin/observer/network?hours=1&search="+firstNode,nil),adminSession{role:"admin"})
 if find.Code!=200{t.Fatalf("search HTTP %d: %s",find.Code,find.Body.String())}
 var filtered networkResult
 if err:=json.Unmarshal(find.Body.Bytes(),&filtered);err!=nil{t.Fatal(err)}
 if len(filtered.Nodes)!=1||filtered.Nodes[0].ID!=firstNode||filtered.Truncated{
  t.Fatalf("older searchable node omitted or wrongly truncated: %+v",filtered)
 }
 all:=httptest.NewRecorder()
 s.observerNetwork(all,httptest.NewRequest("GET","/api/admin/observer/network?hours=1&search=757575",nil),adminSession{role:"admin"})
 if all.Code!=200{t.Fatalf("unfiltered HTTP %d: %s",all.Code,all.Body.String())}
 var unfiltered networkResult
 if err:=json.Unmarshal(all.Body.Bytes(),&unfiltered);err!=nil{t.Fatal(err)}
 if len(unfiltered.Nodes)!=500||!unfiltered.Truncated{
  t.Fatalf("501 distinct verified nodes must cap at 500 with truncation flag: got %d, truncated=%v",len(unfiltered.Nodes),unfiltered.Truncated)
 }
}

func TestObserverNetworkCoordinatesAndClockUseWindowBoundVerifiedRows(t *testing.T){
 db,s:=fixture(t)
 now:=time.Now().UTC()
 nodeID:=sha256.Sum256([]byte("public-node-coordinates-"+t.Name()))
 for i,row:=range []struct{at time.Time;lat,lon any;drift any;name string}{
  {now.Add(-3*time.Hour),40.0,7.0,int64(99999),"Stale name"},
  {now.Add(-2*time.Minute),50.0,8.0,nil,"Known paired coordinates"},
  {now.Add(-time.Minute),51.0,nil,nil,"Recent verified announcement"},
 }{
  fingerprint:=sha256.Sum256([]byte{0x44,byte(i)})
  _,err:=db.db.Exec(`INSERT INTO observer_observations
   (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,advert_node_hash,advert_prefix,advert_role,advert_verified,advert_name,advert_lat,advert_lon,advert_clock_drift_seconds)
   VALUES('position-observer','HE','internal',?,?,4,101,?,UNHEX('ab'),2,TRUE,?,?,?,?)`,
   row.at,fingerprint[:],nodeID[:],row.name,row.lat,row.lon,row.drift)
  if err!=nil{t.Fatal(err)}
 }
 w:=httptest.NewRecorder()
 s.observerNetwork(w,httptest.NewRequest("GET","/api/admin/observer/network?hours=1",nil),adminSession{role:"admin"})
 if w.Code!=200{t.Fatalf("HTTP %d: %s",w.Code,w.Body.String())}
 var data networkResult
 if err:=json.Unmarshal(w.Body.Bytes(),&data);err!=nil{t.Fatal(err)}
 if len(data.Nodes)!=1{t.Fatalf("unexpected nodes: %+v",data.Nodes)}
 node:=data.Nodes[0]
 if node.Name!="Recent verified announcement" || node.Latitude==nil || node.Longitude==nil ||
  *node.Latitude!=50.0 || *node.Longitude!=8.0 || node.ClockDriftSeconds!=nil || node.ClockCheckedAt!="" ||
  node.Observations!=2 {
  t.Fatalf("mixed coordinate halves or imported stale clock/name: %+v",node)
 }
}

func TestObserverNetworkSearchDoesNotInterpretWildcards(t *testing.T){
 db,server:=fixture(t)
 name:="literal-marker-"+strings.ToLower(strings.ReplaceAll(t.Name(),"/","-"))+"%only"
 if len(name)>96{t.Fatal("invalid fixture name")}
 key:=sha256.Sum256([]byte("key-"+name))
 fp:=sha256.Sum256([]byte("packet-"+name))
 _,err:=db.db.Exec(`INSERT INTO observer_observations
  (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,advert_node_hash,advert_prefix,advert_role,advert_verified,advert_name)
  VALUES('literal-filter','HE','internal',?,?,4,101,?,UNHEX('ab'),2,TRUE,?)`,
  time.Now().UTC().Add(-time.Minute),fp[:],key[:],name)
 if err!=nil{t.Fatal(err)}
 for _,tc:=range []struct{query string;want int}{
  {"literal-marker-",1},
  {"%25only",1},
  {"%5Fonly",0},
 }{
  query:=tc.query
  if tc.query=="literal-marker-"{query=strings.TrimSuffix(name,"%only")[:50]}
  out:=httptest.NewRecorder()
  server.observerNetwork(out,httptest.NewRequest("GET","/api/admin/observer/network?hours=1&search="+query,nil),adminSession{role:"admin"})
  if out.Code!=200{t.Fatalf("search %q: HTTP %d: %s",query,out.Code,out.Body.String())}
  var result networkResult
  if err:=json.Unmarshal(out.Body.Bytes(),&result);err!=nil{t.Fatal(err)}
  if len(result.Nodes)!=tc.want{
   t.Fatalf("search %q matched %d nodes instead of %d",query,len(result.Nodes),tc.want)
  }
 }
}

func TestObserverNetworkKeepsVerifiedNodeWithoutOnAirPrefix(t *testing.T){
 db,s:=fixture(t)
 id:=sha256.Sum256([]byte("verified-zero-route-"+t.Name()))
 fp:=sha256.Sum256([]byte("zero-route-frame-"+t.Name()))
 _,err:=db.db.Exec(`INSERT INTO observer_observations
  (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,advert_node_hash,advert_role,advert_verified)
  VALUES('zero-route-network','HE','internal',UTC_TIMESTAMP(6),?,4,101,?,2,TRUE)`,fp[:],id[:])
 if err!=nil{t.Fatal(err)}
 hexID:=hex.EncodeToString(id[:])
 w:=httptest.NewRecorder()
 s.observerNetwork(w,httptest.NewRequest("GET","/api/admin/observer/network?hours=1&search="+hexID,nil),adminSession{role:"admin"})
 if w.Code!=200{t.Fatalf("signed ADVERT without path prefix rejected: HTTP %d: %s",w.Code,w.Body.String())}
 var out networkResult
 if err:=json.Unmarshal(w.Body.Bytes(),&out);err!=nil{t.Fatal(err)}
 if len(out.Nodes)!=1 || out.Nodes[0].ID!=hexID ||
    out.Nodes[0].Prefix!="" || out.Nodes[0].Observations<1{
  t.Fatalf("network invented a prefix or lost signed public ADVERT metadata: %+v",out.Nodes)
 }
}

func TestObserverNetworkDoesNotAssignUniqueEdgeWithShortSignedPrefixCandidate(t *testing.T){
 db,s:=fixture(t)
 at:=time.Now().UTC().Add(-time.Minute)
 for i,tc:=range []struct{prefix string}{
  {"f2d3a7"},{"f2"},
 }{
  id:=sha256.Sum256([]byte(t.Name()+tc.prefix))
  frame:=sha256.Sum256([]byte{0x6e,byte(i)})
  _,err:=db.db.Exec(`INSERT INTO observer_observations
   (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,
    advert_node_hash,advert_prefix,advert_role,advert_verified)
   VALUES('partial-prefix-node','HE','internal',?,?,4,101,?,UNHEX(?),2,TRUE)`,
   at,frame[:],id[:],tc.prefix)
  if err!=nil{t.Fatal(err)}
 }
 packet:=sha256.Sum256([]byte(t.Name()+"-route"))
 _,err:=db.db.Exec(`INSERT INTO observer_observations
  (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,path_hashes,hash_size)
  VALUES('partial-prefix-route','HE','internal',?,?,5,24,JSON_ARRAY('f2d3a7','0f'),3)`,
  at,packet[:])
 if err!=nil{t.Fatal(err)}
 w:=httptest.NewRecorder()
 s.observerNetwork(w,httptest.NewRequest("GET","/api/admin/observer/network?hours=1",nil),adminSession{role:"admin"})
 if w.Code!=200{t.Fatalf("HTTP %d: %s",w.Code,w.Body.String())}
 var out networkResult
 if err:=json.Unmarshal(w.Body.Bytes(),&out);err!=nil{t.Fatal(err)}
 found:=false
 for _,edge:=range out.Edges {
  if edge.From=="f2d3a7" && edge.To=="0f" {
   found=true
   if edge.FromNodeID!="" || !edge.FromAmbiguous {
    t.Fatalf("one full and one shorter signed prefix cannot prove unique path node: %+v",edge)
   }
  }
 }
 if !found{t.Fatalf("stored path edge missing: %+v",out.Edges)}
}

func TestVerifiedAdvertUnknownRoleRemainsInspectableWithoutInventedRole(t *testing.T){
 db,s:=fixture(t)
 id:=sha256.Sum256([]byte("signed-advert-role-missing-"+t.Name()))
 fp:=sha256.Sum256([]byte("signed-role-packet-"+t.Name()))
 _,err:=db.db.Exec(`INSERT INTO observer_observations
  (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,
   advert_node_hash,advert_prefix,advert_role,advert_verified)
  VALUES('unknown-role-observer','HE','internal',UTC_TIMESTAMP(6),?,4,101,?,UNHEX('f3a9c7'),NULL,TRUE)`,fp[:],id[:])
 if err!=nil{t.Fatal(err)}
 hexID:=hex.EncodeToString(id[:])
 for _,tc:=range []struct{endpoint string;isNetwork bool}{
  {"/api/admin/observer/network?hours=1&search="+hexID,true},
  {"/api/admin/observer/node?id="+hexID+"&hours=1",false},
 }{
  w:=httptest.NewRecorder()
  req:=httptest.NewRequest("GET",tc.endpoint,nil)
  if tc.isNetwork{
   s.observerNetwork(w,req,adminSession{role:"admin"})
  }else{
   s.observerNodeDetail(w,req,adminSession{role:"admin"})
  }
  if w.Code!=200{t.Fatalf("signed ADVERT with nullable role must still be observable: HTTP %d: %s",w.Code,w.Body.String())}
  if tc.isNetwork{
   var out networkResult
   if err:=json.Unmarshal(w.Body.Bytes(),&out);err!=nil{t.Fatal(err)}
   if len(out.Nodes)!=1||out.Nodes[0].Role!=255{t.Fatalf("missing role became a fabricated role: %+v",out.Nodes)}
  }else{
   var out observerNodeDetail
   if err:=json.Unmarshal(w.Body.Bytes(),&out);err!=nil{t.Fatal(err)}
   if out.Role!=255{t.Fatalf("missing role became a fabricated role: %d",out.Role)}
  }
 }
}

func TestObserverNetworkShortOnlyCandidateDoesNotBecomeUniqueRoute(t *testing.T){
 db,s:=fixture(t)
 at:=time.Now().UTC().Add(-time.Minute)
 node:=sha256.Sum256([]byte("short-only-node-"+t.Name()))
 adv:=sha256.Sum256([]byte("short-only-advert-"+t.Name()))
 _,err:=db.db.Exec(`INSERT INTO observer_observations
  (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,
   advert_node_hash,advert_prefix,advert_role,advert_verified)
  VALUES('short-only-observer','HE','internal',?,?,4,101,?,UNHEX('e4'),2,TRUE)`,at,adv[:],node[:])
 if err!=nil{t.Fatal(err)}
 frame:=sha256.Sum256([]byte("short-only-route-"+t.Name()))
 _,err=db.db.Exec(`INSERT INTO observer_observations
  (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,path_hashes,hash_size)
  VALUES('short-only-path','HE','internal',?,?,5,24,JSON_ARRAY('e4f2','bbee'),2)`,at,frame[:])
 if err!=nil{t.Fatal(err)}
 w:=httptest.NewRecorder()
 s.observerNetwork(w,httptest.NewRequest("GET","/api/admin/observer/network?hours=1",nil),adminSession{role:"admin"})
 if w.Code!=200{t.Fatalf("HTTP %d: %s",w.Code,w.Body.String())}
 var out networkResult
 if err:=json.Unmarshal(w.Body.Bytes(),&out);err!=nil{t.Fatal(err)}
 foundEdge,foundRoute:=false,false
 for _,edge:=range out.Edges{
  if edge.From=="e4f2"&&edge.To=="bbee"{
   foundEdge=true
   if edge.FromNodeID!="" || !edge.FromAmbiguous{
    t.Fatalf("one short ADVERT candidate was treated as complete path identity: %+v",edge)
   }
  }
 }
 for _,route:=range out.Routes{
  if len(route.Path)==2&&route.Path[0]=="e4f2"&&route.Path[1]=="bbee"{
   foundRoute=true
   if !route.Ambiguous{t.Fatalf("missing full route-prefix proof was treated as unique: %+v",route)}
  }
 }
 if !foundEdge||!foundRoute{t.Fatalf("route or edge missing: edges=%+v routes=%+v",out.Edges,out.Routes)}
}
