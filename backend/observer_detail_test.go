package main

import (
	"net/http/httptest"
	"testing"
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
