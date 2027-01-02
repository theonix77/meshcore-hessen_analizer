package main

import (
	"encoding/json"
	"net/http/httptest"
	"testing"
	"time"
)

func TestHealthTargetsValidateAndAuthorize(t *testing.T) {
	s := &server{}
	for _, tc := range []struct {
		url  string
		role string
		want int
	}{
		{"/api/admin/observer/health-targets?hours=24", "auditor", 403},
		{"/api/admin/observer/health-targets?hours=999", "admin", 400},
		{"/api/admin/observer/health-targets?hours=24&region=HE%2Funsafe", "admin", 400},
	} {
		w := httptest.NewRecorder()
		s.observerHealthTargets(w, httptest.NewRequest("GET", tc.url, nil), adminSession{role: tc.role})
		if w.Code != tc.want {
			t.Fatalf("%q (%s): status=%d, want=%d", tc.url, tc.role, w.Code, tc.want)
		}
	}
}

func TestHealthTargetsUseObservedActivityNotRegisteredGuess(t *testing.T) {
	db, s := fixture(t)
	now := time.Now().UTC().Add(-time.Minute)
	fingerprint := make([]byte, 32)
	for _, tc := range []struct {
		observer string
		region   string
		when     time.Time
	}{
		{"health-active-a", "HT", now},
		{"health-active-a", "HT", now.Add(-time.Second)},
		{"health-active-b", "HT", now},
		{"health-old", "HT", now.Add(-48*time.Hour)},
		{"health-elsewhere", "BY", now},
	} {
		if _, err := db.db.Exec(
			"INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,raw_bytes) VALUES(?,?,?,?,?,2)",
			tc.observer, tc.region, "meshcore/test", tc.when, fingerprint,
		); err != nil {
			t.Fatal(err)
		}
	}
	w := httptest.NewRecorder()
	s.observerHealthTargets(w,
		httptest.NewRequest("GET", "/api/admin/observer/health-targets?hours=24&region=HT", nil),
		adminSession{role:"admin"})
	if w.Code != 200 {
		t.Fatalf("status=%d %s", w.Code, w.Body.String())
	}
	var body observerHealthTargetsResult
	if err := json.Unmarshal(w.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if len(body.Targets) != 2 || body.Targets[0].ObserverID != "health-active-a" ||
		body.Targets[0].Observations != 2 || body.Targets[1].ObserverID != "health-active-b" {
		t.Fatalf("wrong scoped activity candidates: %+v", body.Targets)
	}
	if body.Targets[0].LastSeen == "" || body.Source != "admin_observer_metadata" {
		t.Fatalf("missing source or timestamp: %+v", body)
	}
}
