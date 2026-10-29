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
	if out.Observers != 2 || out.PrefixIdentities != 2 || len(out.Perspectives) != 2 || len(out.Timeline) != 1 {
		t.Fatalf("unexpected detail: %+v", out)
	}
}
