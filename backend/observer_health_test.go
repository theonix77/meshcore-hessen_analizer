package main

import (
	"bytes"
	"encoding/json"
	"net/http/httptest"
	"testing"
	"time"
)

func TestHealthCheckValidation(t *testing.T) {
	if _, e := normalizeExpectedObservers([]string{"observer-b", "observer-a", "observer-a"}); e != nil {
		t.Fatal(e)
	}
	if _, e := normalizeExpectedObservers([]string{"bad\nobserver"}); e == nil {
		t.Fatal("invalid observer accepted")
	}
	now := time.Now().UTC().Add(-30 * time.Second)
	input := healthCheckInput{PacketFingerprint: string(bytes.Repeat([]byte{'a'}, 64)), StartsAt: now.Add(-time.Minute).Format(time.RFC3339), EndsAt: now.Add(time.Minute).Format(time.RFC3339)}
	if _, _, fp, e := parseHealthWindow(input); e != nil || len(fp) != 32 {
		t.Fatalf("valid health window rejected: %v", e)
	}
	input.EndsAt = now.Add(time.Hour).Format(time.RFC3339)
	if _, _, _, e := parseHealthWindow(input); e == nil {
		t.Fatal("oversized health window accepted")
	}
	tag := uint32(42)
	input.PacketFingerprint = ""
	input.TraceTag = &tag
	input.EndsAt = now.Add(time.Minute).Format(time.RFC3339)
	if _, _, fp, e := parseHealthWindow(input); e != nil || len(fp) != 0 {
		t.Fatalf("trace-tag window rejected: %v", e)
	}
}

func TestObserverHealthCheckUsesActualReceipts(t *testing.T) {
	db, s := fixture(t)
	var adminID uint64
	if e := db.db.QueryRow("SELECT id FROM admin_accounts WHERE active=TRUE ORDER BY id LIMIT 1").Scan(&adminID); e != nil {
		t.Skip("no admin fixture available")
	}
	// Keep the real receipt inside an already completed health-check window.
	now := time.Now().UTC().Add(-30 * time.Second)
	fingerprint := bytes.Repeat([]byte{0x42}, 32)
	if _, e := db.db.Exec("INSERT INTO observer_observations(observer_id,region_code,topic,received_at,packet_fingerprint,raw_bytes) VALUES('health-observer','HE','meshcore/HE/health-observer/packets',?, ?,2)", now, fingerprint); e != nil {
		t.Fatal(e)
	}
	publicID, _ := randomHex(16)
	expected, _ := json.Marshal([]string{"health-observer", "missing-observer"})
	if _, e := db.db.Exec("INSERT INTO observer_health_checks(public_id,label,packet_fingerprint,starts_at,ends_at,expected_observers,created_by,created_at) VALUES(?,?,?,?,?,?,?,UTC_TIMESTAMP(6))", publicID, "Test", fingerprint, now.Add(-time.Minute), now.Add(time.Second), expected, adminID); e != nil {
		t.Fatal(e)
	}
	w := httptest.NewRecorder()
	r := httptest.NewRequest("GET", "/api/admin/observer/health-checks", nil)
	s.listObserverHealthChecks(w, r, adminSession{id: adminID, role: "admin"})
	if w.Code != 200 {
		t.Fatalf("status %d: %s", w.Code, w.Body.String())
	}
	var body struct {
		HealthChecks []healthCheckResult `json:"health_checks"`
	}
	if e := json.Unmarshal(w.Body.Bytes(), &body); e != nil || len(body.HealthChecks) == 0 {
		t.Fatalf("invalid response: %v %s", e, w.Body.String())
	}
	var got healthCheckResult
	found := false
	for _, item := range body.HealthChecks {
		if item.ID == publicID {
			got, found = item, true
			break
		}
	}
	if !found {
		t.Fatalf("created health check %s missing", publicID)
	}
	if got.Status != "beobachtet" {
		t.Fatalf("status=%s", got.Status)
	}
}

func TestStoredHealthTargetsRejectCorruptionInsteadOfInventingCoverage(t *testing.T){
 for _,raw:=range []string{`null`,`{}`,`["ok","ok"]`,`["ok", 123]`,`["bad\nobserver"]`} {
  if _,err:=decodeStoredExpectedObservers([]byte(raw));err==nil{
   t.Fatalf("corrupted target group silently accepted: %q",raw)
  }
 }
 accepted,err:=decodeStoredExpectedObservers([]byte(`["observer-b","observer-a"]`))
 if err!=nil||len(accepted)!=2||accepted[0]!="observer-a"||accepted[1]!="observer-b"{
  t.Fatalf("valid target group rejected: %+v %v",accepted,err)
 }
 empty,err:=decodeStoredExpectedObservers([]byte(`[]`))
 if err!=nil||empty==nil||len(empty)!=0{t.Fatalf("valid empty group rejected: %+v %v",empty,err)}
}

func TestCorruptStoredHealthTargetGroupFailsClosedInAPI(t *testing.T){
 db,s:=fixture(t)
 var adminID uint64
 if err:=db.db.QueryRow("SELECT id FROM admin_accounts WHERE active=TRUE LIMIT 1").Scan(&adminID);err!=nil{
  t.Skip("no active admin fixture")
 }
 id,_:=randomHex(16)
 now:=time.Now().UTC().Add(-time.Minute)
 hash:=bytes.Repeat([]byte{0x79},32)
 // JSON null is valid SQL JSON but invalid as a target-observer list.
 _,err:=db.db.Exec("INSERT INTO observer_health_checks(public_id,label,packet_fingerprint,starts_at,ends_at,expected_observers,created_by,created_at) VALUES(?,?,?,?,?,'null',?,UTC_TIMESTAMP(6))",
  id,"Invalid stored target group",hash,now.Add(-time.Second),now.Add(time.Second),adminID)
 if err!=nil{t.Fatal(err)}
 w:=httptest.NewRecorder()
 s.listObserverHealthChecks(w,httptest.NewRequest("GET","/api/admin/observer/health-checks",nil),adminSession{id:adminID,role:"admin"})
 if w.Code!=503{
  t.Fatalf("invalid stored targets must not be interpreted as an empty target group, status=%d body=%s",w.Code,w.Body.String())
 }
}
