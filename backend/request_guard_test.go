package main

import (
	"fmt"
	"net/http"
	"testing"
	"time"
)

func TestRequestGuardIsolation(t *testing.T) {
	g := newRequestGuard()
	now := time.Now()
	for i := 0; i < guardPolicies[0].total; i++ {
		release, status := g.acquire(0, fmt.Sprintf("10.0.%d.%d", i/256, i%256), now)
		if status != 0 { t.Fatal(status) }
		release()
	}
	if _, status := g.acquire(0, "192.0.2.1", now); status != http.StatusTooManyRequests { t.Fatal(status) }
	for _, path := range []string{"/api/admin/login", "/api/admin/system", "/api/gateway/ingest", "/ws/status", "/api/admin/observer/stream"} {
		release, status := g.acquire(requestLane(path), "192.0.2.1", now)
		if status != 0 { t.Fatalf("%s: %d", path, status) }
		release()
	}
	release, status := g.acquire(0, "192.0.2.1", now.Add(time.Minute))
	if status != 0 { t.Fatal(status) }
	release()
}
func TestRequestGuardConcurrentIPv6(t *testing.T) {
	g := newRequestGuard()
	now := time.Now()
	a, status := g.acquire(4, "2001:db8::1", now)
	if status != 0 { t.Fatal(status) }
	b, status := g.acquire(4, "2001:db8::2", now)
	if status != 0 { t.Fatal(status) }
	if _, status = g.acquire(4, "2001:db8::3", now.Add(time.Minute)); status != http.StatusServiceUnavailable { t.Fatal(status) }
	admin, status := g.acquire(5, "2001:db8::3", now)
	if status != 0 { t.Fatal(status) }
	admin()
	a(); a(); b()
	c, status := g.acquire(4, "2001:db8::3", now.Add(time.Minute))
	if status != 0 { t.Fatal(status) }
	c()
}
func TestFirstAdminCannotBeRepeated(t *testing.T) {
	db, _ := fixture(t)
	id, _ := randomHex(6)
	if err := bootstrapAdmin(db.db, "fixture-"+id+"@example.invalid", "synthetic fixture password"); err != nil { t.Fatal(err) }
	if err := bootstrapFirstAdmin(db.db, "blocked-"+id+"@example.invalid", "synthetic bootstrap password"); err == nil { t.Fatal("second CLI admin accepted") }
	var count int
	if err := db.db.QueryRow("SELECT COUNT(*) FROM admin_accounts WHERE email=?", "blocked-"+id+"@example.invalid").Scan(&count); err != nil || count != 0 { t.Fatal(count, err) }
}

func TestInvitationActivationUsesAuthenticationBudget(t *testing.T) {
	if requestLane("/api/admin/accounts/activate") != requestLane("/api/admin/login") { t.Fatal("invitation activation not isolated from authenticated management") }
	if requestLane("/api/admin/accounts/invite") == requestLane("/api/admin/login") { t.Fatal("protected invitation creation shares public authentication budget") }
}
