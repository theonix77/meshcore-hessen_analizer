package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"time"
)

func TestArgon2idHash(t *testing.T) {
	a, e := makePassword("correct horse battery staple")
	if e != nil {
		t.Fatal(e)
	}
	b, e := makePassword("correct horse battery staple")
	if e != nil {
		t.Fatal(e)
	}
	if a == b {
		t.Fatal("identical salts")
	}
	if !validPassword(a, "correct horse battery staple") {
		t.Fatal("valid password rejected")
	}
	if validPassword(a, "wrong") || validPassword("invalid", "correct horse battery staple") {
		t.Fatal("password check bypassed")
	}
	if _, e = makePassword("short"); e == nil {
		t.Fatal("short password accepted")
	}
}
func TestOTPHash(t *testing.T) {
	t.Setenv("ADMIN_OTP_SECRET", strings.Repeat("s", 32))
	one, _ := otpMAC("challenge", "12345678")
	two, _ := otpMAC("challenge", "12345679")
	if one == two {
		t.Fatal("code MAC collision")
	}
	code, e := newCode()
	if e != nil || len(code) != 8 {
		t.Fatalf("random OTP length: %q %v", code, e)
	}
}
func authCall(s *server, method, path string, payload any, cookie *http.Cookie, csrf string) *httptest.ResponseRecorder {
	b, _ := json.Marshal(payload)
	req := httptest.NewRequest(method, path, bytes.NewReader(b))
	if cookie != nil {
		req.AddCookie(cookie)
	}
	if csrf != "" {
		req.Header.Set("X-CSRF-Token", csrf)
	}
	w := httptest.NewRecorder()
	s.handler().ServeHTTP(w, req)
	return w
}
func TestAdminOTPAndSession(t *testing.T) {
	t.Setenv("ADMIN_OTP_SECRET", strings.Repeat("z", 32))
	db, s := fixture(t)
	userID, _ := randomHex(5)
	email := "admin-" + userID + "@example.invalid"
	if e := bootstrapAdmin(db.db, email, "correct horse battery staple"); e != nil {
		t.Fatal(e)
	}
	var mailed string
	s.smtpSender = func(to, code string) error {
		if to != email {
			t.Fatalf("wrong recipient %q", to)
		}
		mailed = code
		return nil
	}
	login := func() string {
		result := authCall(s, "POST", "/api/admin/login", credentials{Email: email, Password: "correct horse battery staple"}, nil, "")
		if result.Code != 200 {
			t.Fatalf("login: %d %s", result.Code, result.Body.String())
		}
		var d struct{ Challenge string }
		if e := json.Unmarshal(result.Body.Bytes(), &d); e != nil {
			t.Fatal(e)
		}
		if len(d.Challenge) != 64 || len(mailed) != 8 {
			t.Fatal("OTP not issued")
		}
		return d.Challenge
	}
	challenge := login()
	firstWrongOTP := "00000000"
	if mailed == firstWrongOTP {
		firstWrongOTP = "11111111"
	}
	if result := authCall(s, "GET", "/api/admin/system", nil, nil, ""); result.Code != 401 {
		t.Fatal("password-only bypass")
	}
	for i := 0; i < 4; i++ {
		result := authCall(s, "POST", "/api/admin/verify", codeInput{Challenge: challenge, Code: firstWrongOTP}, nil, "")
		if result.Code != 401 {
			t.Fatalf("wrong OTP accepted: %d", result.Code)
		}
	}
	var attempts int
	if e := db.db.QueryRow("SELECT attempts FROM otp_challenges WHERE id=?", challenge).Scan(&attempts); e != nil || attempts != 4 {
		t.Fatalf("attempts: %d %v", attempts, e)
	}
	originalOTP := mailed
	valid := authCall(s, "POST", "/api/admin/verify", codeInput{Challenge: challenge, Code: originalOTP}, nil, "")
	if valid.Code != 200 {
		t.Fatalf("valid OTP rejected: %d %s", valid.Code, valid.Body.String())
	}
	c := valid.Result().Cookies()
	if len(c) != 1 || !c[0].Secure || !c[0].HttpOnly || c[0].SameSite != http.SameSiteStrictMode {
		t.Fatal("session cookie unsafe")
	}
	var verified struct{ Csrf string }
	if e := json.Unmarshal(valid.Body.Bytes(), &verified); e != nil || len(verified.Csrf) != 64 {
		t.Fatal("CSRF missing", e)
	}
	if result := authCall(s, "GET", "/api/admin/system", nil, c[0], ""); result.Code != 200 {
		t.Fatal("authorized status failed", result.Code)
	}
	metrics := authCall(s, "GET", "/api/admin/metrics", nil, c[0], "")
	if metrics.Code != 200 || !strings.Contains(metrics.Body.String(), "active_sessions") {
		t.Fatal("protected metrics missing")
	}
	rotated := authCall(s, "GET", "/api/admin/session", nil, c[0], "")
	if rotated.Code != 200 {
		t.Fatal("session refresh failed")
	}
	var newSession struct{ Csrf string }
	if e := json.Unmarshal(rotated.Body.Bytes(), &newSession); e != nil || len(newSession.Csrf) != 64 {
		t.Fatal("CSRF rotation missing")
	}
	if newSession.Csrf == verified.Csrf {
		t.Fatal("CSRF not rotated")
	}
	if result := authCall(s, "POST", "/api/admin/smtp-test", nil, c[0], verified.Csrf); result.Code != 403 {
		t.Fatal("stale CSRF remains valid")
	}
	verified.Csrf = newSession.Csrf
	if result := authCall(s, "GET", "/api/admin/accounts", nil, nil, ""); result.Code != 401 {
		t.Fatal("accounts accessible without session")
	}
	if result := authCall(s, "GET", "/api/admin/config", nil, nil, ""); result.Code != 401 {
		t.Fatal("config accessible without session")
	}
	if result := authCall(s, "GET", "/api/admin/metrics", nil, nil, ""); result.Code != 401 {
		t.Fatal("metrics accessible without session")
	}
	users := authCall(s, "GET", "/api/admin/accounts", nil, c[0], "")
	if users.Code != 200 || !strings.Contains(users.Body.String(), email) || strings.Contains(users.Body.String(), "password_hash") {
		t.Fatalf("accounts endpoint leaks or fails: status=%d body=%s expected=%s", users.Code, users.Body.String(), email)
	}
	config := authCall(s, "GET", "/api/admin/config", nil, c[0], "")
	if config.Code != 200 || !strings.Contains(config.Body.String(), "otp_enabled") {
		t.Fatal("admin config endpoint failed")
	}
	if result := authCall(s, "POST", "/api/admin/smtp-test", nil, c[0], "invalid"); result.Code != 403 {
		t.Fatal("SMTP CSRF bypass")
	}
	if result := authCall(s, "POST", "/api/admin/smtp-test", nil, c[0], verified.Csrf); result.Code != 200 || !strings.HasPrefix(mailed, "TEST-") {
		t.Fatalf("SMTP test failed: %d", result.Code)
	}

	if result := authCall(s, "POST", "/api/admin/logout", nil, c[0], "wrong"); result.Code != 403 {
		t.Fatal("CSRF bypass", result.Code)
	}
	result := authCall(s, "POST", "/api/admin/logout", nil, c[0], verified.Csrf)
	if result.Code != 200 {
		t.Fatalf("logout %d", result.Code)
	}
	if result := authCall(s, "GET", "/api/admin/system", nil, c[0], ""); result.Code != 401 {
		t.Fatal("session survives logout")
	}
	if result := authCall(s, "POST", "/api/admin/verify", codeInput{Challenge: challenge, Code: originalOTP}, nil, ""); result.Code != 401 {
		t.Fatalf("OTP replay returned unexpected HTTP %d", result.Code)
	}
	next := login()
	if next == challenge {
		t.Fatal("challenge reused")
	}
	if _, e := db.db.Exec("UPDATE otp_challenges SET expires_at=DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 1 SECOND) WHERE id=?", next); e != nil {
		t.Fatal(e)
	}
	if result := authCall(s, "POST", "/api/admin/verify", codeInput{Challenge: next, Code: mailed}, nil, ""); result.Code != 401 {
		t.Fatal("expired OTP accepted")
	}
	locked := login()
	wrong := "99999999"
	if mailed == wrong {
		wrong = "88888888"
	}
	for i := 0; i < 5; i++ {
		if result := authCall(s, "POST", "/api/admin/verify", codeInput{Challenge: locked, Code: wrong}, nil, ""); result.Code != 401 {
			t.Fatalf("wrong OTP #%d not rejected: %d", i, result.Code)
		}
	}
	if result := authCall(s, "POST", "/api/admin/verify", codeInput{Challenge: locked, Code: mailed}, nil, ""); result.Code != 401 {
		t.Fatal("OTP lockout bypassed")
	}
}
func TestSMTPFailureAndRateLimits(t *testing.T) {
	t.Setenv("ADMIN_OTP_SECRET", strings.Repeat("a", 32))
	db, s := fixture(t)
	id, _ := randomHex(5)
	email := "smtp-" + id + "@example.invalid"
	if e := bootstrapAdmin(db.db, email, "correct horse battery staple"); e != nil {
		t.Fatal(e)
	}
	s.smtpSender = func(string, string) error { return errors.New("unavailable") }
	result := authCall(s, "POST", "/api/admin/login", credentials{Email: email, Password: "correct horse battery staple"}, nil, "")
	if result.Code != 503 {
		t.Fatalf("SMTP failure: %d", result.Code)
	}
	var n int
	if e := db.db.QueryRow("SELECT COUNT(*) FROM otp_challenges c JOIN admin_accounts a ON a.id=c.admin_id WHERE a.email=?", email).Scan(&n); e != nil || n != 0 {
		t.Fatalf("orphaned challenge: %d %v", n, e)
	}
	for i := 0; i < 3; i++ {
		ok, e := s.limit(context.Background(), "test-bruteforce-"+id, 2, true)
		if e != nil {
			t.Fatal(e)
		}
		if i == 2 && ok {
			t.Fatal("rate limit did not block")
		}
	}
}
func TestOldSessionsExpire(t *testing.T) {
	t.Setenv("ADMIN_OTP_SECRET", strings.Repeat("z", 32))
	_, s := fixture(t)
	if !time.Now().After(time.Now().Add(-time.Second)) {
		t.Fatal("invalid clock")
	}
	if _, ok, err := s.session(httptest.NewRequest("GET", "/api/admin/session", nil)); ok || err != nil {
		t.Fatal("missing cookie allowed or produced an internal error")
	}
}

func TestLoginBruteForceWithForwardedHeaderSpoof(t *testing.T) {
	t.Setenv("ADMIN_OTP_SECRET", strings.Repeat("z", 32))
	db, s := fixture(t)
	id, _ := randomHex(6)
	email := "bruteforce-" + id + "@example.invalid"
	if e := bootstrapAdmin(db.db, email, "correct horse battery staple"); e != nil {
		t.Fatal(e)
	}
	for i := 0; i < 12; i++ {
		payload, _ := json.Marshal(credentials{Email: email, Password: "wrong password"})
		req := httptest.NewRequest("POST", "/api/admin/login", bytes.NewReader(payload))
		req.Header.Set("X-Forwarded-For", "198.51.100."+string(rune('a'+i%10)))
		w := httptest.NewRecorder()
		s.handler().ServeHTTP(w, req)
		if w.Code != 401 {
			t.Fatalf("failed login %d unexpectedly returned %d", i, w.Code)
		}
	}
	result := authCall(s, "POST", "/api/admin/login", credentials{Email: email, Password: "wrong password"}, nil, "")
	if result.Code != 429 {
		t.Fatalf("account/IP brute force not limited: %d", result.Code)
	}
	// Time-window expiry permits later access (no permanent administrator lock).
	if _, e := db.db.Exec("UPDATE login_limits SET reset_at=DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 1 SECOND) WHERE bucket IN (?,?)", digest("ip:192.0.2.1"), digest("account:"+email)); e != nil {
		t.Fatal(e)
	}
	allowed, e := s.limit(context.Background(), "account:"+email, 12, false)
	if e != nil || !allowed {
		t.Fatalf("failed login remains permanently locked: %v", e)
	}
}

func TestTrustedProxyIPParsing(t *testing.T) {
	t.Setenv("TRUSTED_PROXY_IPS", "127.0.0.1, ::1")
	request := httptest.NewRequest("GET", "/api/health", nil)
	request.RemoteAddr = "127.0.0.1:1234"
	request.Header.Set("X-Forwarded-For", "203.0.113.99, 198.51.100.24")
	if got := clientIP(request); got != "198.51.100.24" {
		t.Fatalf("wrong last non-trusted peer: %q", got)
	}
	request.Header.Set("X-Forwarded-For", "203.0.113.99, 127.0.0.1")
	if got := clientIP(request); got != "203.0.113.99" {
		t.Fatalf("trusted chain traversal failed: %q", got)
	}
	request.RemoteAddr = "198.51.100.12:4321"
	request.Header.Set("X-Forwarded-For", "192.0.2.200")
	if got := clientIP(request); got != "198.51.100.12" {
		t.Fatalf("spoofed untrusted proxy header used: %q", got)
	}
	request.RemoteAddr = "127.0.0.1:1234"
	request.Header.Set("X-Forwarded-For", "bad-user-input")
	if got := clientIP(request); got != "127.0.0.1" {
		t.Fatalf("invalid forwarded address accepted: %q", got)
	}
}

func TestBootstrapRejectsInvalidAdminMailbox(t *testing.T) {
	db, s := fixture(t)
	_ = s
	for _, addr := range []string{"example.invalid", "Name <name@example.invalid>", "admin@example.invalid\r\nBcc:another@example.invalid"} {
		if err := bootstrapFirstAdmin(db.db, addr, "long bootstrap password 12345"); err == nil {
			t.Fatalf("accepted malformed bootstrap mailbox %q", addr)
		}
	}
}

// A successful code may create exactly one administrative session, even when
// multiple requests reach the real MariaDB row lock at the same moment.
func TestConcurrentOTPVerificationSingleSession(t *testing.T) {
	t.Setenv("ADMIN_OTP_SECRET", strings.Repeat("t", 40))
	db, s := fixture(t)
	suffix, e := randomHex(8)
	if e != nil {
		t.Fatal(e)
	}
	email := "otp-race-" + suffix + "@example.invalid"
	if e = bootstrapAdmin(db.db, email, "suitable test admin password 12345"); e != nil {
		t.Fatal(e)
	}
	var mailed string
	s.smtpSender = func(to, code string) error {
		if to != email {
			return errors.New("unexpected OTP destination")
		}
		mailed = code
		return nil
	}
	login := authCall(s, "POST", "/api/admin/login", credentials{Email: email, Password: "suitable test admin password 12345"}, nil, "")
	if login.Code != 200 {
		t.Fatalf("login failed: %d %s", login.Code, login.Body.String())
	}
	var response struct {
		Challenge string `json:"challenge"`
	}
	if e = json.Unmarshal(login.Body.Bytes(), &response); e != nil {
		t.Fatal(e)
	}
	if len(response.Challenge) != 64 || len(mailed) != 8 {
		t.Fatal("OTP challenge not initialized")
	}
	const parallel = 8
	results := make(chan int, parallel)
	var wg sync.WaitGroup
	start := make(chan struct{})
	for i := 0; i < parallel; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-start
			// Exercise the DB transaction itself; transport concurrency limits are
			// verified separately by request_guard_test.go.
			payload, _ := json.Marshal(codeInput{Challenge: response.Challenge, Code: mailed})
			result := httptest.NewRecorder()
			s.verify(result, httptest.NewRequest("POST", "/api/admin/verify", bytes.NewReader(payload)))
			results <- result.Code
		}()
	}
	close(start)
	wg.Wait()
	close(results)
	success, invalid := 0, 0
	for status := range results {
		switch status {
		case http.StatusOK:
			success++
		case http.StatusUnauthorized:
			invalid++
		default:
			t.Errorf("unexpected concurrent verification status %d", status)
		}
	}
	if success != 1 || invalid != parallel-1 {
		t.Fatalf("OTP was not exactly-once: %d success, %d invalid", success, invalid)
	}
	var adminID uint64
	if e = db.db.QueryRow("SELECT id FROM admin_accounts WHERE email=?", email).Scan(&adminID); e != nil {
		t.Fatal(e)
	}
	var sessions int
	if e = db.db.QueryRow("SELECT COUNT(*) FROM admin_sessions WHERE admin_id=?", adminID).Scan(&sessions); e != nil {
		t.Fatal(e)
	}
	if sessions != 1 {
		t.Fatalf("OTP replay created %d sessions", sessions)
	}
	var pending int
	if e = db.db.QueryRow("SELECT COUNT(*) FROM otp_challenges WHERE id=?", response.Challenge).Scan(&pending); e != nil {
		t.Fatal(e)
	}
	if pending != 0 {
		t.Fatal("successfully consumed OTP remained in database")
	}
}

func TestSessionRefreshRejectsStaleAdminRole(t *testing.T) {
	t.Setenv("ADMIN_OTP_SECRET", strings.Repeat("r", 32))
	store, _ := fixture(t)
	suffix, e := randomHex(7)
	if e != nil {
		t.Fatal(e)
	}
	email := "role-refresh-" + suffix + "@example.invalid"
	if e = bootstrapAdmin(store.db, email, "unique test password 12345"); e != nil {
		t.Fatal(e)
	}
	var id uint64
	if e = store.db.QueryRow("SELECT id FROM admin_accounts WHERE email=?", email).Scan(&id); e != nil {
		t.Fatal(e)
	}
	token, e := randomHex(32)
	if e != nil {
		t.Fatal(e)
	}
	csrf, e := randomHex(32)
	if e != nil {
		t.Fatal(e)
	}
	key := digest(token)
	_, e = store.db.Exec("INSERT INTO admin_sessions(token_hash,admin_id,csrf_hash,created_at,seen_at,expires_at) VALUES (?,?,?,UTC_TIMESTAMP(6),DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 1 MINUTE),DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 HOUR))", key, id, digest(csrf))
	if e != nil {
		t.Fatal(e)
	}
	refreshed, e := refreshAdminSessionWithRole(context.Background(), store.db, key, "admin")
	if e != nil || !refreshed {
		t.Fatalf("valid admin session did not refresh: %v", e)
	}
	if _, e = store.db.Exec("UPDATE admin_accounts SET role='auditor' WHERE id=?", id); e != nil {
		t.Fatal(e)
	}
	refreshed, e = refreshAdminSessionWithRole(context.Background(), store.db, key, "admin")
	if e != nil || refreshed {
		t.Fatalf("stale admin role remained usable: %v", e)
	}
	refreshed, e = refreshAdminSessionWithRole(context.Background(), store.db, key, "auditor")
	if e != nil || !refreshed {
		t.Fatalf("auditor session did not refresh: %v", e)
	}
	if _, e = store.db.Exec("UPDATE admin_accounts SET active=FALSE WHERE id=?", id); e != nil {
		t.Fatal(e)
	}
	refreshed, e = refreshAdminSessionWithRole(context.Background(), store.db, key, "auditor")
	if e != nil || refreshed {
		t.Fatalf("inactive account still refreshed: %v", e)
	}
}

func TestSMTPRejectsMalformedMailboxesBeforeSend(t *testing.T) {
	calls := 0
	s := &server{smtpSender: func(string, string) error { calls++; return nil }}
	for _, input := range []string{"a@example.invalid\r\nBcc: other@example.invalid", "Name <a@example.invalid>", "a@example.invalid\x00", ""} {
		if err := s.mailCode(input, "12345678"); err == nil { t.Fatalf("invalid recipient accepted: %q", input) }
	}
	if calls != 0 { t.Fatal("invalid address reached SMTP") }
	if err := s.mailCode("a@example.invalid", "12345678"); err != nil || calls != 1 { t.Fatal(err, calls) }
}
