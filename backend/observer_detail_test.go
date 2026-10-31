package main

import (
	"bytes"
	"context"
	"net/http/httptest"
	"testing"
	"time"
)

func TestObserverDetailRejectsUnsafeSelectionBeforeDatabase(t *testing.T) {
	s := &server{}
	for _, target := range []string{
		"/api/admin/observer/detail?id=observer%20OR%201=1&hours=24",
		"/api/admin/observer/detail?id=observer-a&region=..%2FHE&hours=24",
		"/api/admin/observer/detail?id=observer-a&hours=999",
	} {
		w := httptest.NewRecorder()
		s.observerDetail(w, httptest.NewRequest("GET", target, nil), adminSession{role: "admin"})
		if w.Code != 400 {
			t.Fatalf("unsafe selection %q returned %d", target, w.Code)
		}
	}
}

func TestObserverDetailRequiresAdminRole(t *testing.T) {
	w := httptest.NewRecorder()
	(&server{}).observerDetail(w, httptest.NewRequest("GET", "/api/admin/observer/detail?id=observer-a&hours=24", nil), adminSession{role: "auditor"})
	if w.Code != 403 {
		t.Fatalf("auditor received observer drilldown: %d", w.Code)
	}
}

func TestLoadObserverDetailReturnsOnlySignedObservedCoveragePoints(t *testing.T) {
	db, _ := fixture(t)
	now := time.Now().UTC()
	fingerprint := bytes.Repeat([]byte{0x31}, 32)
	nodeHash := bytes.Repeat([]byte{0x42}, 32)
	for i, verified := range []bool{true, false} {
		_, err := db.db.Exec(`INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,raw_bytes,advert_node_hash,advert_prefix,advert_role,advert_verified,advert_name,advert_lat,advert_lon,rssi,snr) VALUES('coverage-observer','HE','meshcore/HE/coverage-observer/packets',?,?,4,101,?,?,2,?,'Coverage Node',50.1,8.6,-91,4)`, now.Add(time.Duration(i)*time.Second), fingerprint, nodeHash, nodeHash[:1], verified)
		if err != nil {
			t.Fatal(err)
		}
	}
	out, err := loadObserverDetail(context.Background(), db.db, "coverage-observer", "HE", 1)
	if err != nil {
		t.Fatal(err)
	}
	if len(out.RecentPackets) != 2 || out.RecentPackets[0].ID == "" || out.RecentPacketsTruncated {
		t.Fatalf("unexpected bounded packet evidence: %+v", out.RecentPackets)
	}
	if len(out.CoveragePoints) != 1 || out.CoveragePoints[0].Observations != 1 || out.CoveragePoints[0].Latitude != 50.1 || out.CoveragePoints[0].Longitude != 8.6 {
		t.Fatalf("unexpected evidence-only coverage: %+v", out.CoveragePoints)
	}
}
