package main

import (
	"net/http/httptest"
	"testing"
)

func TestObserverCompareRejectsInvalidPairBeforeDatabase(t *testing.T) {
	s := &server{}
	for _, target := range []string{
		"/api/admin/observer/compare?a=observer-a&b=observer-a&hours=24",
		"/api/admin/observer/compare?a=observer-a&b=..%2Fetc&hours=24",
		"/api/admin/observer/compare?a=observer-a&b=observer-b&hours=720",
	} {
		w := httptest.NewRecorder()
		s.observerCompare(w, httptest.NewRequest("GET", target, nil), adminSession{role: "admin"})
		if w.Code != 400 {
			t.Fatalf("invalid pair %q returned %d", target, w.Code)
		}
	}
}

func TestObserverCompareRequiresAdmin(t *testing.T) {
	w := httptest.NewRecorder()
	(&server{}).observerCompare(w, httptest.NewRequest("GET", "/api/admin/observer/compare?a=observer-a&b=observer-b&hours=24", nil), adminSession{role: "auditor"})
	if w.Code != 403 {
		t.Fatalf("auditor received packet overlap: %d", w.Code)
	}
}

func TestObserverCompareRejectsUnknownCorrelationMode(t *testing.T) {
 w:=httptest.NewRecorder()
 (&server{}).observerCompare(w,httptest.NewRequest("GET",
  "/api/admin/observer/compare?a=observer-a&b=observer-b&hours=24&mode=unknown",nil),
  adminSession{role:"admin"})
 if w.Code!=400{t.Fatalf("invalid mode accepted: %d",w.Code)}
}
