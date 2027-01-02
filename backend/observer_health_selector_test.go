package main

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestHealthCheckSelectorConjoinsAllProvidedIdentities(t *testing.T) {
	start := time.Now().UTC().Add(-time.Minute)
	end := start.Add(time.Minute)
	fp := bytes.Repeat([]byte{0x2a}, 32)
	tag := sql.NullInt64{Int64: 4242, Valid: true}
	for _, tc := range []struct {
		fp []byte
		tag sql.NullInt64
		where string
		nargs int
	}{
		{fp, tag, "packet_fingerprint=? AND trace_tag=? AND received_at BETWEEN ? AND ?", 4},
		{fp, sql.NullInt64{}, "packet_fingerprint=? AND received_at BETWEEN ? AND ?", 3},
		{nil, tag, "trace_tag=? AND received_at BETWEEN ? AND ?", 3},
	} {
		where, args, err := healthObservationWhere(tc.fp, tc.tag, start, end)
		if err != nil || where != tc.where || len(args) != tc.nargs {
			t.Fatalf("selector query=%q params=%d err=%v, expected %q params=%d",
				where, len(args), err, tc.where, tc.nargs)
		}
		if strings.Count(where, "?") != len(args) {
			t.Fatal("unbound selector placeholder")
		}
	}
	for _, tc := range []struct{ fp []byte; tag sql.NullInt64 }{
		{nil, sql.NullInt64{}},
		{[]byte{1}, tag},
		{nil, sql.NullInt64{Valid:true,Int64:-1}},
		{nil, sql.NullInt64{Valid:true,Int64:1<<32}},
	} {
		if _, _, err := healthObservationWhere(tc.fp, tc.tag, start, end); err == nil {
			t.Fatal("invalid selector accepted")
		}
	}
}

func TestHealthCheckBothFingerprintAndTraceExcludeCollisions(t *testing.T) {
	db, s := fixture(t)
	var adminID uint64
	if err := db.db.QueryRow("SELECT id FROM admin_accounts WHERE active=TRUE ORDER BY id LIMIT 1").Scan(&adminID); err != nil {
		t.Skip("no admin fixture available")
	}
	now := time.Now().UTC().Add(-time.Minute)
	fpA := bytes.Repeat([]byte{0xa1}, 32)
	fpB := bytes.Repeat([]byte{0xb2}, 32)
	tag := uint32(4182301)
	cases := []struct {
		observer string
		fingerprint []byte
		traceTag uint32
		path string
	}{
		{"health-both-matched",fpA,tag,`["ab","cd"]`},
		{"health-same-tag-other-packet",fpB,tag,`["fe"]`},
		{"health-same-packet-other-tag",fpA,tag+1,`["dc"]`},
	}
	for _, tc := range cases {
		if _, err := db.db.Exec(
			"INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,trace_tag,path_hashes,raw_bytes) VALUES(?,?,?,?,?,?,?,2)",
			tc.observer,"HE","meshcore/HE/tests/packets",now,tc.fingerprint,tc.traceTag,tc.path,
		); err != nil {
			t.Fatal(err)
		}
	}
	publicID, _ := randomHex(16)
	expected, _ := json.Marshal([]string{
		"health-both-matched","health-same-tag-other-packet","health-same-packet-other-tag",
	})
	if _, err := db.db.Exec(
		"INSERT INTO observer_health_checks(public_id,label,packet_fingerprint,trace_tag,starts_at,ends_at,expected_observers,created_by,created_at) VALUES(?,?,?,?,?,?,?,?,UTC_TIMESTAMP(6))",
		publicID,"Fingerprint und Tag",fpA,tag,now.Add(-10*time.Second),now.Add(10*time.Second),expected,adminID,
	); err != nil {
		t.Fatal(err)
	}
	w := httptest.NewRecorder()
	s.listObserverHealthChecks(w,
		httptest.NewRequest("GET","/api/admin/observer/health-checks",nil),
		adminSession{id:adminID,role:"admin"})
	if w.Code != 200 {
		t.Fatalf("Health-Check status %d: %s",w.Code,w.Body.String())
	}
	var result struct { HealthChecks []healthCheckResult `json:"health_checks"` }
	if err:=json.Unmarshal(w.Body.Bytes(),&result);err!=nil { t.Fatal(err) }
	for _, item := range result.HealthChecks {
		if item.ID != publicID { continue }
		count:=0
		for _, observer := range item.Observers {
			if observer.Status=="beobachtet" {
				count++
				if observer.ObserverID!="health-both-matched"{
					t.Fatalf("wrongly attributed receipt to %s",observer.ObserverID)
				}
			}
		}
		if count!=1 || len(item.Paths)!=1 || len(item.Paths[0].Path)!=2 ||
			item.Paths[0].Path[0]!="ab" {
			t.Fatalf("packet fingerprint/trace collision leaked into result: %+v",item)
		}
		return
	}
	t.Fatalf("new Health-Check %s not found",publicID)
}
