package main

import (
	"bytes"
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
		_, err := db.db.Exec(`INSERT INTO observer_observations
			(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,route_type,rssi,snr,raw_bytes,advert_node_hash,advert_prefix,advert_role,advert_verified,advert_timestamp,advert_clock_drift_seconds)
			VALUES(?,?,?,?,?,4,?,?,?,101,?,?,2,TRUE,?,?)`, "observer-a", "HE", "meshcore/HE/observer-a/packets", now.Add(time.Duration(index)*time.Millisecond), fingerprint, index+1, -80+index, 4+index, nodeHash, []byte{0xaa}, 1_700_000_000+index, 42+index)
		if err != nil {
			t.Fatal(err)
		}
	}
	// A third node has an unrelated SHA-256 pseudonym, while the public
	// routing prefix is "bb". Only the prefix may be used for candidate matching.
	if _,err:=db.db.Exec(`INSERT INTO observer_observations
		(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,route_type,rssi,snr,raw_bytes,advert_node_hash,advert_prefix,advert_role,advert_verified)
		VALUES('observer-a','HE','meshcore/HE/observer-a/packets',?,?,4,1,-85,6,101,?,UNHEX('bb'),2,TRUE)`,now,fingerprint,bytes.Repeat([]byte{0x33},32));err!=nil{t.Fatal(err)}
	path, _ := json.Marshal([]string{"bb", "aa", "cc"})
	if _, err := db.db.Exec(`INSERT INTO observer_observations
		(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,path_hashes)
		VALUES('observer-a','HE','meshcore/HE/observer-a/packets',?,?,9,12,?)`, now, fingerprint, path); err != nil {
		t.Fatal(err)
	}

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
	if len(result.Nodes) < 2 || len(result.Collisions) < 1 {
		t.Fatalf("nodes=%d collisions=%d body=%s", len(result.Nodes), len(result.Collisions), w.Body.String())
	}
	if result.Status.Observations < 3 || result.Status.Observers != 1 || result.Status.RecentObservers5M != 1 || result.Status.BrokerSources != 1 {
		t.Fatalf("missing network reception status: %+v", result.Status)
	}
	foundCollision := false
	foundClockEvidence := false
	foundFloodAdvert := false
	foundDirectAdvert := false
	for _, node := range result.Nodes {
		if node.Role == 2 && node.ClockDriftSeconds != nil && node.ClockCheckedAt != "" {
			foundClockEvidence = true
		}
		foundFloodAdvert = foundFloodAdvert || node.FloodAdverts == 1
		foundDirectAdvert = foundDirectAdvert || node.DirectAdverts == 1
	}
	for _, collision := range result.Collisions {
		if collision.Prefix == "aa" && collision.Nodes >= 2 {
			foundCollision = true
		}
	}
	if len(result.Nodes[0].ID) != 64 || !foundCollision || !foundClockEvidence || !foundFloodAdvert || !foundDirectAdvert {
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
