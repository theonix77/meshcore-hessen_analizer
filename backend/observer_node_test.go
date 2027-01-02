package main

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http/httptest"
	"testing"
	"time"
)

func TestObserverNodeDetailShowsTimelinePerspectivesAndAmbiguity(t *testing.T) {
	db, s := fixture(t)
	now := time.Now().UTC()
	fp := bytes.Repeat([]byte{0x44}, 32)
	suffix, _ := randomHex(8)
	nodeHash := sha256.Sum256([]byte(suffix))
	otherHash := nodeHash
	otherHash[31] ^= 0xff
	nodeID := hex.EncodeToString(nodeHash[:])
	prefix := nodeHash[:1]
	for i, observer := range []string{"node-observer-a", "node-observer-b"} {
		_, e := db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,advert_node_hash,advert_prefix,advert_role,advert_verified,rssi,snr) VALUES(?,?,?,?,?,4,101,?,?,2,TRUE,?,?)`, observer, "HE", "meshcore/HE/"+observer+"/packets", now.Add(time.Duration(i)*time.Second), fp, nodeHash[:], prefix, -90+i, 3+i)
		if e != nil {
			t.Fatal(e)
		}
	}
	_, e := db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,advert_node_hash,advert_prefix,advert_role,advert_verified) VALUES('node-observer-c','HE','meshcore/HE/node-observer-c/packets',?,?,4,101,?,?,2,TRUE)`, now, fp, otherHash[:], prefix)
	if e != nil {
		t.Fatal(e)
	}
	// A two-byte verified prefix that extends an existing one-byte
	// prefix remains a possible collision; exact-length counting is unsafe.
	thirdHash := nodeHash
	thirdHash[30] ^= 0xff
	longerPrefix := []byte{prefix[0],0x99}
	_, e = db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,advert_node_hash,advert_prefix,advert_role,advert_verified) VALUES('node-observer-d','HE','meshcore/HE/node-observer-d/packets',?,?,4,101,?,?,2,TRUE)`, now, fp, thirdHash[:], longerPrefix)
	if e!=nil {t.Fatal(e)}
	w := httptest.NewRecorder()
	r := httptest.NewRequest("GET", "/api/admin/observer/node?id="+nodeID+"&hours=1", nil)
	s.observerNodeDetail(w, r, adminSession{role: "admin"})
	if w.Code != 200 {
		t.Fatalf("%d %s", w.Code, w.Body.String())
	}
	var out observerNodeDetail
	if e = json.Unmarshal(w.Body.Bytes(), &out); e != nil {
		t.Fatal(e)
	}
	if out.Observers != 2 || out.PrefixIdentities != 3 || len(out.Perspectives) != 2 || len(out.ReachRegions) != 1 || out.ReachRegions[0].Observers != 2 || len(out.RecentPackets) != 2 || len(out.Timeline) != 1 {
		t.Fatalf("unexpected detail: %+v", out)
	}
	if out.Analytics.ObservedHours!=1 || len(out.Heatmap)!=1 {
  t.Fatalf("Node detail calculated uptime before loading the recorded timeline: analytics=%+v heat=%+v",out.Analytics,out.Heatmap)
 }
	if out.RecentPackets[0].ID == "" || out.RecentPackets[0].Fingerprint != hex.EncodeToString(fp) {
		t.Fatalf("missing bounded packet evidence: %+v", out.RecentPackets)
	}
}

func TestObserverNodeDetailVerifiedAdvertWithoutRoutingPrefix(t *testing.T){
 db,s:=fixture(t)
 id:=sha256.Sum256([]byte("signed-no-route-prefix-"+t.Name()))
 packet:=sha256.Sum256([]byte("packet-no-route-prefix-"+t.Name()))
 _,err:=db.db.Exec(`INSERT INTO observer_observations
   (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,advert_node_hash,advert_role,advert_verified,rssi,snr)
   VALUES('no-prefix-observer','HE','internal',UTC_TIMESTAMP(6),?,4,101,?,2,TRUE,-95,7)`,
  packet[:],id[:])
 if err!=nil{t.Fatal(err)}
 w:=httptest.NewRecorder()
 s.observerNodeDetail(w,httptest.NewRequest("GET","/api/admin/observer/node?id="+hex.EncodeToString(id[:])+"&hours=1",nil),adminSession{role:"admin"})
 if w.Code!=200{t.Fatalf("verified Node without routing hash must retain reception profile: HTTP %d: %s",w.Code,w.Body.String())}
 var out observerNodeDetail
 if err:=json.Unmarshal(w.Body.Bytes(),&out);err!=nil{t.Fatal(err)}
 if out.Prefix!="" || out.Observations!=1 || out.Observers!=1 || len(out.Timeline)!=1 ||
  out.Analytics.ObservedHours!=1 || len(out.Heatmap)!=1 || len(out.Paths)!=0 ||
  len(out.HopDistribution)!=0 || out.PrefixIdentities!=0{
  t.Fatalf("no-prefix Node invented route evidence or lost hourly ADVERT data: %+v",out)
 }
}

func TestBuildNodeAdvertAnalyticsKeepsAvailabilityEvidenceBounded(t *testing.T) {
	now := time.Date(2026, 10, 29, 12, 30, 0, 0, time.UTC)
	out := observerNodeDetail{
		Observations: 12,
		Timeline: []nodeTimelinePoint{
			{Hour: "2026-10-28T11:00:00Z", Count: 5},
			{Hour: "2026-10-29T10:00:00Z", Count: 7},
		},
	}
	buildNodeAdvertAnalytics(&out, 48, now.Add(-48*time.Hour), now)
	if out.Analytics.ObservedHours != 2 || out.Analytics.WindowHours != 48 {
		t.Fatalf("unexpected analytics: %+v", out.Analytics)
	}
	if out.Analytics.AdvertAvailability == nil || *out.Analytics.AdvertAvailability <= 0 || *out.Analytics.AdvertAvailability > 100 {
		t.Fatalf("invalid availability: %+v", out.Analytics.AdvertAvailability)
	}
	if out.Analytics.AveragePerDay != 6 || len(out.Heatmap) != 2 || out.Analytics.LongestSilenceMS <= 0 {
		t.Fatalf("missing derived analytics: %+v heat=%+v", out.Analytics, out.Heatmap)
	}
}

func TestObserverNodeDetailCountsAllAdvertWidthsAndMatchedPathLengths(t *testing.T) {
 db,s:=fixture(t)
 now:=time.Now().UTC().Add(-time.Minute)
 nodeKey:=sha256.Sum256([]byte("varying-advert-widths-"+t.Name()))
 nodeID:=hex.EncodeToString(nodeKey[:])
 fp:=sha256.Sum256([]byte("advert-width-test"))
 for index,publicPrefix:=range [][]byte{{0xaa},{0xaa,0xbb}}{
  observer:="width-a"
  if index==1{observer="width-b"}
  _,err:=db.db.Exec(`INSERT INTO observer_observations
   (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,advert_node_hash,advert_prefix,advert_role,advert_verified)
   VALUES(?,'HE','internal',?,?,4,101,?,?,2,TRUE)`,
   observer,now.Add(time.Duration(index)*time.Second),fp[:],nodeKey[:],publicPrefix)
  if err!=nil{t.Fatal(err)}
 }
 // Another verified node shares the 1-byte prefix, but not the
 // 2-byte route hash. The first route must stay ambiguous and the second
 // may be uniquely correlated within the observed candidate catalog.
 otherKey:=sha256.Sum256([]byte("other-width-node-"+t.Name()))
 _,err:=db.db.Exec(`INSERT INTO observer_observations
  (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,advert_node_hash,advert_prefix,advert_role,advert_verified)
  VALUES('other-width-observer','HE','internal',?,?,4,101,?,UNHEX('aacc'),2,TRUE)`,now,fp[:],otherKey[:])
 if err!=nil{t.Fatal(err)}
 for _,route:=range []string{`["aa","ee"]`,`["aabb","dd"]`} {
  _,err:=db.db.Exec(`INSERT INTO observer_observations
   (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,path_hashes)
   VALUES('width-path','HE','internal',?,?,5,24,?)`,now,fp[:],route)
  if err!=nil{t.Fatal(err)}
 }
 w:=httptest.NewRecorder()
 r:=httptest.NewRequest("GET","/api/admin/observer/node?id="+nodeID+"&hours=1",nil)
 s.observerNodeDetail(w,r,adminSession{role:"admin"})
 if w.Code!=200{t.Fatalf("HTTP %d: %s",w.Code,w.Body.String())}
 var out observerNodeDetail
 if err:=json.Unmarshal(w.Body.Bytes(),&out);err!=nil{t.Fatal(err)}
 if out.Prefix!="aabb"||out.Observations!=2||out.Observers!=2||out.PrefixIdentities!=2{
  t.Fatalf("node aggregates depend on one ADVERT prefix group: %+v",out)
 }
 if len(out.Paths)!=2||out.PathsTruncated{
  t.Fatalf("verified 1-/2-byte routes are not both visible: %+v",out.Paths)
 }
 seenAmbiguous,seenUnique:=false,false
 for _,path:=range out.Paths{
  if len(path.Path)<1{t.Fatalf("empty route: %+v",path)}
  switch path.Path[0]{
  case "aa": seenAmbiguous=path.Ambiguous
  case "aabb": seenUnique=!path.Ambiguous
  }
 }
 if !seenAmbiguous||!seenUnique||len(out.HopDistribution)!=1||out.HopDistribution[0].Observations!=1{
  t.Fatalf("hop widths must distinguish ambiguous and unique candidates: paths=%+v hops=%+v",out.Paths,out.HopDistribution)
 }
}

func TestObserverNodeDetailDoesNotAssignHopWhenVerifiedOtherNodeHasNoPublicPrefix(t *testing.T){
 db,s:=fixture(t)
 at:=time.Now().UTC().Add(-time.Minute)
 known:=sha256.Sum256([]byte("known-public-prefix-"+t.Name()))
 unknown:=sha256.Sum256([]byte("signed-without-public-prefix-"+t.Name()))
 for i,node:=range []struct{id [32]byte;prefix any}{
  {known,[]byte{0xed,0xa2,0x79}},
  {unknown,nil},
 }{
  fp:=sha256.Sum256([]byte{0x5a,byte(i)})
  _,err:=db.db.Exec(`INSERT INTO observer_observations
   (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,
    advert_node_hash,advert_prefix,advert_role,advert_verified)
   VALUES('missing-prefix-test','HE','internal',?,?,4,101,?,?,2,TRUE)`,
   at,fp[:],node.id[:],node.prefix)
  if err!=nil{t.Fatal(err)}
 }
 frame:=sha256.Sum256([]byte(t.Name()+"-route"))
 _,err:=db.db.Exec(`INSERT INTO observer_observations
  (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,path_hashes,hash_size)
  VALUES('missing-prefix-path','HE','internal',?,?,5,24,JSON_ARRAY('eda279','ff0011'),3)`,at,frame[:])
 if err!=nil{t.Fatal(err)}
 w:=httptest.NewRecorder()
 s.observerNodeDetail(w,httptest.NewRequest("GET","/api/admin/observer/node?id="+hex.EncodeToString(known[:])+"&hours=1",nil),adminSession{role:"admin"})
 if w.Code!=200{t.Fatalf("HTTP %d: %s",w.Code,w.Body.String())}
 var out observerNodeDetail
 if err:=json.Unmarshal(w.Body.Bytes(),&out);err!=nil{t.Fatal(err)}
 if !out.PrefixEvidenceIncomplete || len(out.Paths)!=1 || !out.Paths[0].Ambiguous || len(out.HopDistribution)!=0 {
  t.Fatalf("signed ADVERT without prefix must block definitive hop attribution: %+v",out)
 }
}
