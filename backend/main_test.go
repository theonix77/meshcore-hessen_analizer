package main

import (
	"context"
	"encoding/json"
	"github.com/coder/websocket"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func fixture(t *testing.T) (*SQLite, *server) {
	t.Helper()
	s, e := openStore(filepath.Join(t.TempDir(), "test.db"))
	if e != nil {
		t.Fatal(e)
	}
	t.Cleanup(func() { s.db.Close() })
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
func TestBackupRestore(t *testing.T) {
	db, _ := fixture(t)
	p := filepath.Join(t.TempDir(), "backup.db")
	if e := db.backup(p); e != nil {
		t.Fatal(e)
	}
	copy, e := openStore(p)
	if e != nil {
		t.Fatal(e)
	}
	defer copy.db.Close()
	n, e := copy.Starts(context.Background())
	if e != nil || n != 1 {
		t.Fatalf("restore: %d %v", n, e)
	}
	if db.backup(p) == nil {
		t.Fatal("overwrote backup")
	}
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
	s.window = time.Now()
	s.requests = 600
	w := httptest.NewRecorder()
	s.handler().ServeHTTP(w, httptest.NewRequest("GET", "/api/health", nil))
	if w.Code != 429 {
		t.Fatal(w.Code)
	}
}
