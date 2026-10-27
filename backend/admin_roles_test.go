package main

import (
	"net/http"
	"strings"
	"testing"
)

func TestReadOnlyRoleCannotModifyAdminEndpoints(t *testing.T) {
	for _, tc := range []struct {
		method, path string
		allowed      bool
	}{
		{"GET", "/api/admin/system", true},
		{"GET", "/api/admin/audit", true},
		{"GET", "/api/admin/metrics", true},
		{"GET", "/api/admin/profile", true},
		{"GET", "/api/admin/session", true},
		{"GET", "/api/admin/accounts", false},
		{"GET", "/api/admin/invitations", false},
		{"POST", "/api/admin/accounts/role", false},
		{"POST", "/api/admin/accounts/status", false},
		{"POST", "/api/admin/accounts/invite", false},
		{"POST", "/api/admin/smtp-test", false},
		{"POST", "/api/admin/step-up/request", false},
		{"POST", "/api/admin/email/request", false},
		{"POST", "/api/admin/password/change", false},
		{"POST", "/api/admin/sessions/revoke-other", false},
		{"POST", "/api/admin/logout", true},
		{"POST", "/api/admin/arbitrary-future-endpoint", false},
	} {
		if got := roleMayAccess("auditor", tc.method, tc.path); got != tc.allowed {
			t.Errorf("%s %s allowed=%v expected=%v", tc.method, tc.path, got, tc.allowed)
		}
	}
	if roleMayAccess("unknown", "GET", "/api/admin/system") {
		t.Fatal("unknown role accepted")
	}
	if changeableRole("superadmin") || changeableRole("observer") {
		t.Fatal("unapproved role permitted")
	}
}

func TestRoleChangeStepUpAndExistingSessionRevocation(t *testing.T) {
	t.Setenv("ADMIN_OTP_SECRET", strings.Repeat("q", 40))
	db, s := fixture(t)
	suffix, _ := randomHex(8)
	actor := "admin-" + suffix + "@example.invalid"
	recipient := "target-" + suffix + "@example.invalid"
	if err := bootstrapAdmin(db.db, actor, "a suitably strong operator password"); err != nil {
		t.Fatal(err)
	}
	if err := bootstrapAdmin(db.db, recipient, "a separate suitably strong password"); err != nil {
		t.Fatal(err)
	}
	var actorID, targetID uint64
	if err := db.db.QueryRow("SELECT id FROM admin_accounts WHERE email=?", actor).Scan(&actorID); err != nil {
		t.Fatal(err)
	}
	if err := db.db.QueryRow("SELECT id FROM admin_accounts WHERE email=?", recipient).Scan(&targetID); err != nil {
		t.Fatal(err)
	}
	token, _ := randomHex(32)
	csrf, _ := randomHex(32)
	targetToken, _ := randomHex(32)
	targetCSRF, _ := randomHex(32)
	for _, v := range []struct {
		tok, csrf string
		id        uint64
	}{{token, csrf, actorID}, {targetToken, targetCSRF, targetID}} {
		if _, err := db.db.Exec("INSERT INTO admin_sessions(token_hash,admin_id,csrf_hash,created_at,seen_at,expires_at) VALUES (?,?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 HOUR))", digest(v.tok), v.id, digest(v.csrf)); err != nil {
			t.Fatal(err)
		}
	}
	actorCookie := &http.Cookie{Name: adminCookie, Value: token}
	targetCookie := &http.Cookie{Name: adminCookie, Value: targetToken}
	request := roleChangeInput{Email: recipient, Role: "auditor"}
	if res := authCall(s, "POST", "/api/admin/accounts/role", request, nil, ""); res.Code != 401 {
		t.Fatal("unauthenticated role change", res.Code)
	}
	if res := authCall(s, "POST", "/api/admin/accounts/role", request, actorCookie, csrf); res.Code != 403 {
		t.Fatal("role change without step-up", res.Code)
	}
	if _, err := db.db.Exec("INSERT INTO admin_stepup_grants(session_hash,expires_at) VALUES (?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 5 MINUTE))", digest(token)); err != nil {
		t.Fatal(err)
	}
	if res := authCall(s, "POST", "/api/admin/accounts/role", request, actorCookie, "bad"); res.Code != 403 {
		t.Fatal("CSRF bypass", res.Code)
	}
	if res := authCall(s, "POST", "/api/admin/accounts/role", roleChangeInput{Email: actor, Role: "auditor"}, actorCookie, csrf); res.Code != 403 {
		t.Fatal("self downgrade", res.Code)
	}
	if res := authCall(s, "POST", "/api/admin/accounts/role", roleChangeInput{Email: recipient, Role: "superuser"}, actorCookie, csrf); res.Code != 400 {
		t.Fatal("unknown role accepted", res.Code)
	}
	mailed := ""
	s.smtpSender = func(to, kind string) error {
		if to != recipient {
			t.Fatal("wrong notification recipient")
		}
		mailed = kind
		return nil
	}
	changed := authCall(s, "POST", "/api/admin/accounts/role", request, actorCookie, csrf)
	if changed.Code != 200 {
		t.Fatalf("role update rejected: %d %s", changed.Code, changed.Body.String())
	}
	if mailed != "NOTICE-ROLE-CHANGED" {
		t.Fatal("role update mail absent")
	}
	var role string
	if err := db.db.QueryRow("SELECT role FROM admin_accounts WHERE id=?", targetID).Scan(&role); err != nil || role != "auditor" {
		t.Fatalf("role not stored: %q %v", role, err)
	}
	if res := authCall(s, "GET", "/api/admin/system", nil, targetCookie, ""); res.Code != 401 {
		t.Fatal("old target session survived")
	}
	if res := authCall(s, "POST", "/api/admin/accounts/role", roleChangeInput{Email: recipient, Role: "admin"}, actorCookie, csrf); res.Code != 403 {
		t.Fatal("step-up grant reusable")
	}
	if res := authCall(s, "GET", "/api/admin/system", nil, actorCookie, ""); res.Code != 200 {
		t.Fatal("actor session lost", res.Code)
	}
	var count int
	if err := db.db.QueryRow("SELECT COUNT(*) FROM security_audit WHERE admin_id=? AND event_type='admin_role_changed'", actorID).Scan(&count); err != nil || count != 1 {
		t.Fatalf("role audit missing: %d %v", count, err)
	}
}

func TestAuditorProtectedRequestIsDeniedOnServer(t *testing.T) {
	db, s := fixture(t)
	suffix, err := randomHex(8)
	if err != nil {
		t.Fatal(err)
	}
	addr := "readonly-" + suffix + "@example.invalid"
	if err := bootstrapAdmin(db.db, addr, "suitable readonly password 12345"); err != nil {
		t.Fatal(err)
	}
	var id uint64
	if err := db.db.QueryRow("SELECT id FROM admin_accounts WHERE email=?", addr).Scan(&id); err != nil {
		t.Fatal(err)
	}
	if _, err := db.db.Exec("UPDATE admin_accounts SET role='auditor' WHERE id=?", id); err != nil {
		t.Fatal(err)
	}
	token, _ := randomHex(32)
	csrf, _ := randomHex(32)
	if _, err := db.db.Exec("INSERT INTO admin_sessions(token_hash,admin_id,csrf_hash,created_at,seen_at,expires_at) VALUES (?,?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 HOUR))", digest(token), id, digest(csrf)); err != nil {
		t.Fatal(err)
	}
	cookie := &http.Cookie{Name: adminCookie, Value: token}
	if res := authCall(s, "GET", "/api/admin/system", nil, cookie, ""); res.Code != 200 {
		t.Fatal("auditor status view blocked", res.Code)
	}
	if res := authCall(s, "GET", "/api/admin/accounts", nil, cookie, ""); res.Code != 403 {
		t.Fatal("auditor gained account list", res.Code)
	}
	if res := authCall(s, "POST", "/api/admin/accounts/role", roleChangeInput{Email: addr, Role: "admin"}, cookie, csrf); res.Code != 403 {
		t.Fatal("auditor self elevation allowed", res.Code)
	}
	if res := authCall(s, "POST", "/api/admin/accounts/invite", inviteRequest{Email: "new@example.invalid"}, cookie, csrf); res.Code != 403 {
		t.Fatal("auditor invitation allowed", res.Code)
	}
}
