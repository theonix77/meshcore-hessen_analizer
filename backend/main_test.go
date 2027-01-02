package main

import (
	"context"
	"encoding/json"
	"github.com/coder/websocket"
	"net/http"
	"os"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func fixture(t *testing.T) (*MariaDB, *server) {
	t.Helper()
	s, e := openStore()
	if e != nil {
		t.Fatal(e)
	}
	t.Cleanup(func() { s.db.Close() })
	// The GitHub workflow reuses one ephemeral MariaDB schema across Go
	// tests. Without a clean Observer/MHC catalog, an unrelated earlier
	// test silently changes counts, prefix uniqueness and pagination.
	// This includes corrupt stored health-check targets deliberately injected by
	// fail-closed API tests; do not disable validation to hide cross-test rows.
	// Restrict cleanup to the named disposable GitHub CI database: never
	// erase a developer or production database merely because tests run.
	if os.Getenv("GITHUB_ACTIONS")=="true" && os.Getenv("DB_NAME")=="analyzer_test" {
		var actual string
		if err:=s.db.QueryRow("SELECT DATABASE()").Scan(&actual);err!=nil||actual!="analyzer_test" {
			t.Fatalf("refusing CI fixture cleanup for DB %q: %v",actual,err)
		}
		for _,table:=range []string{"observer_mhc_sessions","observer_health_checks","observer_observations"} {
			if _,err:=s.db.Exec("DELETE FROM "+table);err!=nil {
				t.Fatalf("cannot isolate %s in disposable CI schema: %v",table,err)
			}
		}
	}
	if _, e = s.db.Exec("DELETE FROM service_events"); e != nil { t.Fatal(e) }
 // Test cases share an ephemeral CI schema; isolate persistent rate limits per fixture.
 if _, e = s.db.Exec("DELETE FROM login_limits"); e != nil { t.Fatal(e) }
 if _, e = s.db.Exec("DELETE FROM security_alert_delivery"); e != nil { t.Fatal(e) }
	if e = s.start(); e != nil {
		t.Fatal(e)
	}
	return s, &server{store: s, origin: "https://analyzer.example", started: time.Now(), slots: make(chan struct{}, 2)}
}
func TestAPI(t *testing.T) {
	_, s := fixture(t)
	for _, tc := range []struct {
		method, path, origin string
		code                 int
	}{{"GET", "/api/health", "", 200}, {"GET", "/api/status", "", 200}, {"POST", "/api/status", "", 405}, {"POST", "/api/ingest", "", 404}, {"GET", "/api/admin", "", 404}, {"GET", "/api/health", "https://evil.example", 403}} {
		r := httptest.NewRequest(tc.method, tc.path, nil)
		r.Header.Set("Origin", tc.origin)
		w := httptest.NewRecorder()
		s.handler().ServeHTTP(w, r)
		if w.Code != tc.code {
			t.Fatalf("%s %s: %d", tc.method, tc.path, w.Code)
		}
	}
}
func TestMariaDBMigrationIdempotent(t *testing.T) {
 db, _ := fixture(t)
 if e := migrate(context.Background(),db.db); e != nil {t.Fatal(e)}
 var n int
 if e:=db.db.QueryRow("SELECT COUNT(*) FROM schema_version WHERE version=1").Scan(&n);e!=nil || n!=1 {t.Fatalf("migration versions: %d %v",n,e)}
}

func TestWebSocket(t *testing.T) {
	_, s := fixture(t)
	ts := httptest.NewServer(s.handler())
	defer ts.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	c, _, e := websocket.Dial(ctx, "ws"+strings.TrimPrefix(ts.URL, "http")+"/ws/status", &websocket.DialOptions{HTTPHeader: http.Header{"Origin": []string{s.origin}}})
	if e != nil {
		t.Fatal(e)
	}
	defer c.CloseNow()
	_, b, e := c.Read(ctx)
	if e != nil {
		t.Fatal(e)
	}
	var v map[string]any
	if json.Unmarshal(b, &v) != nil || v["source"] != "backend" {
		t.Fatalf("invalid status %s", b)
	}
}
func TestRateLimit(t *testing.T) {
	_, s := fixture(t)
	h := s.handler()
	for i := 0; i < guardPolicies[0].perIP; i++ {
		h.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest("GET", "/api/health", nil))
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, httptest.NewRequest("GET", "/api/health", nil))
	if w.Code != 429 {
		t.Fatal(w.Code)
	}
}

func TestOriginValidation(t *testing.T) {
 for _, value:=range []string{"https://analyzer.example", "https://analyzer.example:443", "http://localhost", "http://localhost:5173", "http://127.0.0.1:8080", "http://[::1]:8080"} {
  if !validOrigin(value){t.Errorf("safe origin rejected: %q",value)}
 }
 for _, value:=range []string{"http://example.com", "http://localhost.evil.com", "http://localhost@evil.com", "http://localhost/extra", "https://", "ftp://localhost", "https://test.example?x=1"} {
  if validOrigin(value){t.Errorf("unsafe origin accepted: %q",value)}
 }
}
