package main

import (
	"net/http"
	"strings"
	"testing"
)

func TestInvitationEmailValidation(t *testing.T) {
	for _, raw := range []string{"admin@example.invalid", "another.person@example.invalid"} {
		value, valid := invitationEmail(raw)
		if !valid || value != raw {
			t.Fatalf("rejected valid address: %q", raw)
		}
	}
	for _, raw := range []string{"", "example.invalid", "Name <admin@example.invalid>", "admin@example.invalid\n"} {
		_, valid := invitationEmail(raw)
		if valid && raw != "admin@example.invalid\n" {
			t.Fatalf("accepted malformed address: %q", raw)
		}
	}
}

func TestInvitationActivationInMariaDB(t *testing.T) {
	t.Setenv("ADMIN_OTP_SECRET", strings.Repeat("x", 40))
	db, s := fixture(t)
	suffix, e := randomHex(8)
	if e != nil {
		t.Fatal(e)
	}
	existing := "existing-" + suffix + "@example.invalid"
	accepted := "accepted-" + suffix + "@example.invalid"
	if e := bootstrapAdmin(db.db, existing, "long secure operator password"); e != nil {
		t.Fatal(e)
	}
	var owner uint64
	if e := db.db.QueryRow("SELECT id FROM admin_accounts WHERE email=?", existing).Scan(&owner); e != nil {
		t.Fatal(e)
	}
	challenge, e := randomHex(32)
	if e != nil {
		t.Fatal(e)
	}
	code := "12345678"
	mac, e := otpMAC(challenge, code)
	if e != nil {
		t.Fatal(e)
	}
	if _, e = db.db.Exec("INSERT INTO admin_invitations(id,email,code_mac,invited_by,expires_at) VALUES (?,?,?,?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 10 MINUTE))", challenge, accepted, mac, owner); e != nil {
		t.Fatal(e)
	}
	payload := inviteActivation{Challenge: challenge, Code: code, Password: "another secure account password"}
	wrong := payload
	wrong.Code = "87654321"
	if res := authCall(s, "POST", "/api/admin/accounts/activate", wrong, nil, ""); res.Code != 401 {
		t.Fatalf("wrong code: %d", res.Code)
	}
	if res := authCall(s, "POST", "/api/admin/accounts/activate", payload, nil, ""); res.Code != 200 {
		t.Fatalf("activation: %d %s", res.Code, res.Body.String())
	}
	if res := authCall(s, "POST", "/api/admin/accounts/activate", payload, nil, ""); res.Code != 401 {
		t.Fatalf("code replay: %d", res.Code)
	}
	var hash string
	if e := db.db.QueryRow("SELECT password_hash FROM admin_accounts WHERE email=? AND active=TRUE", accepted).Scan(&hash); e != nil {
		t.Fatal(e)
	}
	if !validPassword(hash, payload.Password) {
		t.Fatal("activated account has invalid password hash")
	}
}

func TestInvitationEndpointNeedsStepUp(t *testing.T) {
	t.Setenv("ADMIN_OTP_SECRET", strings.Repeat("y", 40))
	db, server := fixture(t)
	suffix, e := randomHex(8)
	if e != nil {
		t.Fatal(e)
	}
	owner := "inviter-" + suffix + "@example.invalid"
	if e := bootstrapAdmin(db.db, owner, "long secure operator password"); e != nil {
		t.Fatal(e)
	}
	var id uint64
	if e := db.db.QueryRow("SELECT id FROM admin_accounts WHERE email=?", owner).Scan(&id); e != nil {
		t.Fatal(e)
	}
	token, _ := randomHex(32)
	csrf, _ := randomHex(32)
	if _, e := db.db.Exec("INSERT INTO admin_sessions(token_hash,admin_id,csrf_hash,created_at,seen_at,expires_at) VALUES (?,?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 HOUR))", digest(token), id, digest(csrf)); e != nil {
		t.Fatal(e)
	}
	cookie := &http.Cookie{Name: adminCookie, Value: token}
	address := "recipient-" + suffix + "@example.invalid"
	var sent string
	server.smtpSender = func(to, code string) error {
		if to != address {
			t.Fatalf("wrong mailbox %q", to)
		}
		sent = code
		return nil
	}
	noGrant := authCall(server, "POST", "/api/admin/accounts/invite", inviteRequest{Email: address}, cookie, csrf)
	if noGrant.Code != 403 {
		t.Fatalf("invited without step-up: %d", noGrant.Code)
	}
	if _, e := db.db.Exec("INSERT INTO admin_stepup_grants(session_hash,expires_at) VALUES (?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 5 MINUTE))", digest(token)); e != nil {
		t.Fatal(e)
	}
	approved := authCall(server, "POST", "/api/admin/accounts/invite", inviteRequest{Email: address}, cookie, csrf)
	if approved.Code != 200 {
		t.Fatalf("invitation refused: %d", approved.Code)
	}
	if !strings.HasPrefix(sent, "INVITE-") {
		t.Fatal("no invite sent")
	}
	reused := authCall(server, "POST", "/api/admin/accounts/invite", inviteRequest{Email: address}, cookie, csrf)
	if reused.Code != 403 {
		t.Fatalf("step-up grant reused: %d", reused.Code)
	}
	var count int
	if e := db.db.QueryRow("SELECT COUNT(*) FROM admin_invitations WHERE email=?", address).Scan(&count); e != nil || count != 1 {
		t.Fatal("invite not persisted")
	}
}
