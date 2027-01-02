package main

import (
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"crypto/tls"
	"database/sql"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math/big"
	"net"
	"net/http"
	"net/mail"
	"net/smtp"
	"os"
	"strings"
	"time"

	"golang.org/x/crypto/argon2"
)

const adminCookie = "__Host-meshcore_admin"
const roleChangedMailBody = "Die Berechtigungsrolle Ihres Administratorkontos wurde geändert. Alle bestehenden Sitzungen wurden beendet. Wenn Sie diese Änderung nicht erwartet haben, wenden Sie sich bitte an den Betreiber.\r\n"
const genericLogin = "Anmeldung konnte nicht abgeschlossen werden. Zugangsdaten, E-Mail-Versand oder Zugriffslimit prüfen."

type credentials struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}
type codeInput struct {
	Challenge string `json:"challenge"`
	Code      string `json:"code"`
}
type account struct {
	id                uint64
	email, hash, role string
}
type adminSession struct {
	id       uint64
	role     string
	csrfHash string
}

func readBody(r *http.Request, v any) error {
	r.Body = http.MaxBytesReader(nil, r.Body, 4096)
	defer r.Body.Close()
	dec := json.NewDecoder(r.Body)
	dec.DisallowUnknownFields()
	if err := dec.Decode(v); err != nil {
		return err
	}
	var extra any
	if err := dec.Decode(&extra); err != io.EOF {
		return errors.New("zusätzliche Daten")
	}
	return nil
}
func randomHex(n int) (string, error) {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}
func digest(s string) string {
	sum := sha256.Sum256([]byte(s))
	return hex.EncodeToString(sum[:])
}
func makePassword(password string) (string, error) {
	if len(password) < 12 || len(password) > 1024 {
		return "", errors.New("Passwortlänge muss 12 bis 1024 Bytes sein")
	}
	salt := make([]byte, 16)
	if _, err := rand.Read(salt); err != nil {
		return "", err
	}
	hash := argon2.IDKey([]byte(password), salt, 2, 19*1024, 1, 32)
	return "argon2id$v=19$m=19456,t=2,p=1$" + base64.RawStdEncoding.EncodeToString(salt) + "$" + base64.RawStdEncoding.EncodeToString(hash), nil
}
func validPassword(encoded, password string) bool {
	parts := strings.Split(encoded, "$")
	if len(parts) != 5 || parts[0] != "argon2id" || parts[1] != "v=19" || parts[2] != "m=19456,t=2,p=1" {
		return false
	}
	salt, e := base64.RawStdEncoding.DecodeString(parts[3])
	if e != nil || len(salt) != 16 {
		return false
	}
	want, e := base64.RawStdEncoding.DecodeString(parts[4])
	if e != nil || len(want) != 32 {
		return false
	}
	got := argon2.IDKey([]byte(password), salt, 2, 19*1024, 1, 32)
	return subtle.ConstantTimeCompare(got, want) == 1
}
func otpSecret() ([]byte, error) {
	s := os.Getenv("ADMIN_OTP_SECRET")
	if len(s) < 32 {
		return nil, errors.New("ADMIN_OTP_SECRET fehlt oder ist kürzer als 32 Zeichen")
	}
	return []byte(s), nil
}
func otpMAC(challenge, code string) (string, error) {
	key, err := otpSecret()
	if err != nil {
		return "", err
	}
	h := hmac.New(sha256.New, key)
	h.Write([]byte(challenge + ":" + code))
	return hex.EncodeToString(h.Sum(nil)), nil
}
func newCode() (string, error) {
	n, e := rand.Int(rand.Reader, big.NewInt(100000000))
	if e != nil {
		return "", e
	}
	return fmt.Sprintf("%08d", n.Int64()), nil
}
// The first account may be installed only through the offline CLI. Lock a
// stable migration row to serialize concurrent bootstrap invocations even
// when admin_accounts is empty. Later accounts require the authenticated
// invitation workflow; deleting or disabling a single account is no bypass.
func bootstrapFirstAdmin(db *sql.DB, email, password string) error {
	validated, ok := invitationEmail(email)
	if !ok {
		return errors.New("gültige Admin-E-Mail erforderlich")
	}
	if len(password) < 15 {
		return errors.New("Erstpasswort muss mindestens 15 Bytes haben")
	}
	hash, err := makePassword(password)
	if err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()
	tx, err := db.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelReadCommitted})
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var version int
	if err = tx.QueryRowContext(ctx, "SELECT version FROM schema_version WHERE version=1 FOR UPDATE").Scan(&version); err != nil {
		return err
	}
	var count int
	if err = tx.QueryRowContext(ctx, "SELECT COUNT(*) FROM admin_accounts").Scan(&count); err != nil {
		return err
	}
	if count != 0 {
		return errors.New("Erstanlage gesperrt: Ein Konto existiert bereits; Einladungsfunktion oder Offline-Recovery verwenden")
	}
	result, err := tx.ExecContext(ctx, "INSERT INTO admin_accounts(email,password_hash,role) VALUES (?,?,?)", validated, hash, "admin")
	if err != nil {
		return err
	}
	id, err := result.LastInsertId()
	if err != nil {
		return err
	}
	if err = auditTx(ctx, tx, id, "admin_bootstrap"); err != nil {
		return err
	}
	return tx.Commit()
}
func (s *server) audit(ctx context.Context, id any, event string) {
	if db := s.adminDB(); db != nil {
		_, _ = db.ExecContext(ctx, "INSERT INTO security_audit(admin_id,event_type,at) VALUES (?,?,UTC_TIMESTAMP(6))", id, event)
	}
}
func auditTx(ctx context.Context, tx *sql.Tx, id any, event string) error {
	_, err := tx.ExecContext(ctx, "INSERT INTO security_audit(admin_id,event_type,at) VALUES (?,?,UTC_TIMESTAMP(6))", id, event)
	return err
}
func (s *server) adminDB() *sql.DB {
	db, ok := s.store.(*MariaDB)
	if !ok {
		return nil
	}
	return db.db
}
func trustedProxy(ip string) bool {
	parsed := net.ParseIP(ip)
	if parsed == nil {
		return false
	}
	for _, raw := range strings.Split(os.Getenv("TRUSTED_PROXY_IPS"), ",") {
		raw = strings.TrimSpace(raw)
		if raw != "" && raw == parsed.String() {
			return true
		}
	}
	return false
}
func clientIP(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil || net.ParseIP(host) == nil {
		return r.RemoteAddr
	}
	// Never trust client-supplied forwarding headers from an untrusted immediate peer.
	if !trustedProxy(host) {
		return host
	}
	forwarded := strings.Split(r.Header.Get("X-Forwarded-For"), ",")
	// Rightmost untrusted address is the real peer before the trusted proxy chain.
	for i := len(forwarded) - 1; i >= 0; i-- {
		ip := strings.TrimSpace(forwarded[i])
		parsed := net.ParseIP(ip)
		if parsed == nil {
			return host
		}
		if !trustedProxy(ip) {
			return parsed.String()
		}
	}
	return host
}

// Windowed database counters survive restarts. No unbounded permanent lockouts.
func (s *server) limit(ctx context.Context, key string, max int, increment bool) (bool, error) {
	db := s.adminDB()
	if db == nil {
		return false, errors.New("Datenbank fehlt")
	}
	bucket := digest(key)
	if increment {
		_, err := db.ExecContext(ctx, "INSERT INTO login_limits(bucket,failures,reset_at) VALUES (?,1,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 15 MINUTE)) ON DUPLICATE KEY UPDATE failures=IF(reset_at<UTC_TIMESTAMP(6),1,failures+1),reset_at=IF(reset_at<UTC_TIMESTAMP(6),DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 15 MINUTE),reset_at)", bucket)
		if err != nil {
			return false, err
		}
	}
	var n int
	err := db.QueryRowContext(ctx, "SELECT CASE WHEN reset_at < UTC_TIMESTAMP(6) THEN 0 ELSE failures END FROM login_limits WHERE bucket=?", bucket).Scan(&n)
	if errors.Is(err, sql.ErrNoRows) {
		return true, nil
	}
	if increment {
		return n <= max, err
	}
	return n < max, err
}
// Require a bare RFC mailbox before any mock or real SMTP call. Do not
// interpolate recipient-controlled text into RFC 5322 headers.
func smtpMailbox(raw string) (*mail.Address, error) {
	if len(raw) > 254 || strings.ContainsAny(raw, "\x00\r\n") {
		return nil, errors.New("ungültige E-Mail")
	}
	address, err := mail.ParseAddress(raw)
	if err != nil || address.Address != raw || address.Name != "" {
		return nil, errors.New("ungültige E-Mail")
	}
	return address, nil
}

func (s *server) mailCode(email, code string) error {
	recipient, err := smtpMailbox(email)
	if err != nil {
		return err
	}
	if s.smtpSender != nil {
		return s.smtpSender(email, code)
	}
	host := os.Getenv("SMTP_HOST")
	port := os.Getenv("SMTP_PORT")
	user := os.Getenv("SMTP_USER")
	password := os.Getenv("SMTP_PASSWORD")
	from := os.Getenv("SMTP_FROM")
	if host == "" || port == "" || user == "" || password == "" || from == "" {
		return errors.New("SMTP unvollständig")
	}
	sender, err := smtpMailbox(from)
	if err != nil {
		return err
	}
	mode := os.Getenv("SMTP_TLS_MODE")
	if mode == "" { mode = "starttls" }
	if mode != "starttls" && mode != "implicit" {
		return errors.New("ungültiger SMTP-TLS-Modus")
	}
	addr := net.JoinHostPort(host, port)
	var conn net.Conn
	dial := &net.Dialer{Timeout: 8 * time.Second}
	if mode == "implicit" {
		conn, err = tls.DialWithDialer(dial, "tcp", addr, &tls.Config{ServerName: host, MinVersion: tls.VersionTLS12})
	} else {
		conn, err = dial.Dial("tcp", addr)
	}
	if err != nil {
		return err
	}
	defer conn.Close()
	// Bound greeting, TLS negotiation, authentication and message delivery.
	if err = conn.SetDeadline(time.Now().Add(8*time.Second)); err != nil { return err }
	client, err := smtp.NewClient(conn, host)
	if err != nil {
		return err
	}
	defer client.Close()
	if mode != "implicit" {
		supported, _ := client.Extension("STARTTLS")
		if !supported {
			return errors.New("SMTP-Server unterstützt kein STARTTLS")
		}
		if err = client.StartTLS(&tls.Config{ServerName: host, MinVersion: tls.VersionTLS12}); err != nil {
			return err
		}
	}
	if err = client.Auth(smtp.PlainAuth("", user, password, host)); err != nil {
		return err
	}
	if err = client.Mail(sender.Address); err != nil {
		return err
	}
	if err = client.Rcpt(recipient.Address); err != nil {
		return err
	}
	writer, err := client.Data()
	if err != nil {
		return err
	}
	subject := "MeshCore Hessen - Admin-Einmalcode"
	body := "Ihr einmaliger Code: " + code + "\r\nGültig für maximal 5 Minuten. Falls Sie sich nicht angemeldet haben, ignorieren Sie diese E-Mail.\r\n"
	if strings.HasPrefix(code, "TEST-") {
		subject = "MeshCore Hessen - SMTP-Test"
		body = "Dies ist eine SMTP-Testnachricht. Sie enthält KEINEN gültigen Anmeldecode.\r\n"
	}
	if strings.HasPrefix(code, "NOTICE-") {
		subject = "MeshCore Hessen - Sicherheitsinformation"
		body = "Andere Administratorsitzungen Ihres Kontos wurden nach erneuter E-Mail-Bestätigung beendet. Falls Sie dies nicht veranlasst haben, prüfen Sie Ihr Konto.\r\n"
	}
	if strings.HasPrefix(code, "INVITE-") {
		parts := strings.SplitN(strings.TrimPrefix(code, "INVITE-"), "-", 2)
		if len(parts) != 2 {
			return errors.New("invalid invitation mail payload")
		}
		subject = "MeshCore Hessen - Einladung zur Administration"
		body = "Sie wurden zur Verwaltung von MeshCore Hessen eingeladen.\r\nEinladungskennung: " + parts[0] + "\r\nEinmalcode: " + parts[1] + "\r\nÖffnen Sie die Analyzer-Administration und wählen Sie Einladung annehmen. Kennung und Code werden getrennt eingegeben; der Code ist nur zehn Minuten gültig und kann einmal verwendet werden. Legen Sie dabei ein eigenes Passwort fest. Falls Sie diese Einladung nicht angefordert haben, ignorieren Sie sie.\r\n"
	}
	if code == "NOTICE-ACCOUNT-DISABLED" {
		subject = "MeshCore Hessen - Administratorkonto deaktiviert"
		body = "Ihr Administratorkonto wurde nach erneuter Bestätigung durch einen Administrator deaktiviert. Vorhandene Sitzungen wurden beendet. Wenn Sie dies für unberechtigt halten, wenden Sie sich an den Betreiber.\r\n"
	}
	if code == "NOTICE-ACCOUNT-ENABLED" {
		subject = "MeshCore Hessen - Administratorkonto aktiviert"
		body = "Ihr vorhandenes Administratorkonto wurde nach erneuter Bestätigung wieder aktiviert. Für die Anmeldung sind weiterhin Ihr Passwort und ein Einmalcode an diese Mailbox erforderlich.\r\n"
	}
	if strings.HasPrefix(code, "VERIFY-EMAIL-") {
		parts := strings.SplitN(strings.TrimPrefix(code, "VERIFY-EMAIL-"), "-", 2)
		if len(parts) != 2 {
			return errors.New("invalid email change mail payload")
		}
		subject = "MeshCore Hessen - Neue Admin-E-Mail bestätigen"
		body = "Für Ihr Administratorkonto wurde eine Änderung der E-Mail-Adresse angefordert.\r\nBestätigungskennung: " + parts[0] + "\r\nEinmalcode: " + parts[1] + "\r\nÖffnen Sie die Admin-Oberfläche und bestätigen Sie die neue Mailbox innerhalb von zehn Minuten. Falls Sie das nicht angefordert haben, ignorieren Sie diese E-Mail.\r\n"
	}
	if code == "NOTICE-EMAIL-CHANGED" {
		subject = "MeshCore Hessen - Admin-E-Mail geändert"
		body = "Die E-Mail-Adresse Ihres Administratorkontos wurde nach einer erneuten Sicherheitsbestätigung und Kontrolle der neuen Mailbox geändert. Alle vorherigen Sitzungen sind beendet. Haben Sie dies nicht veranlasst, kontaktieren Sie bitte den Betreiber.\r\n"
	}
	if code == "ALERT-LOGIN" {
		subject = "MeshCore Hessen - Sicherheitsalarm"
		body = "Der Administrationszugang hat wiederholt fehlgeschlagene Anmeldungen durch das serverseitige Rate-Limit abgewehrt. Bitte pruefen Sie die Sicherheitsereignisse im Adminbereich. Diese E-Mail enthaelt keine Zugangsdaten oder IP-Adressen.\r\n"
	}
	if code == "NOTICE-INVITATION-REVOKED" {
		subject = "MeshCore Hessen - Administratoreinladung widerrufen"
		body = "Die für Ihre Mailbox ausgestellte Einladung zur Administration wurde widerrufen. Ein gegebenenfalls früher erhaltener Einmalcode ist nicht mehr gültig. Falls Sie die Einladung nicht kennen, ist keine weitere Aktion nötig.\r\n"
	}
	if code == "NOTICE-ROLE-CHANGED" {
		subject = "MeshCore Hessen - Administrationsrolle geändert"
		body = roleChangedMailBody
	}
	if code == "NOTICE-PASSWORD" {
		subject = "MeshCore Hessen - Adminpasswort geändert"
		body = "Das Passwort Ihres Administratorkontos wurde nach erneuter Bestätigung geändert. Alle Sitzungen wurden beendet. Falls Sie diese Änderung nicht veranlasst haben, prüfen Sie unverzüglich den Zugang zu Ihrem Konto und Ihrer Mailbox.\r\n"
	}
	text := "From: " + sender.String() + "\r\nTo: undisclosed-recipients:;\r\nSubject: " + subject + "\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n" + body
	if _, err = io.WriteString(writer, text); err != nil {
		writer.Close()
		return err
	}
	return writer.Close()
}
func (s *server) login(w http.ResponseWriter, r *http.Request) {
	var input credentials
	if readBody(r, &input) != nil || len(input.Email) > 254 || len(input.Password) > 1024 {
		http.Error(w, genericLogin, 400)
		return
	}
	email := strings.ToLower(strings.TrimSpace(input.Email))
	ip := clientIP(r)
	for _, k := range []struct {
		key string
		max int
	}{{"ip:" + ip, 12}, {"account:" + email, 25}} {
		ok, e := s.limit(r.Context(), k.key, k.max, false)
		if e != nil {
			http.Error(w, "Anmeldedienst nicht verfügbar", 503)
			return
		}
		if !ok {
			s.notifyLoginRateLimit(r.Context())
			http.Error(w, genericLogin, 429)
			return
		}
	}
	db := s.adminDB()
	var a account
	e := db.QueryRowContext(r.Context(), "SELECT id,email,password_hash,role FROM admin_accounts WHERE email=? AND active=TRUE", email).Scan(&a.id, &a.email, &a.hash, &a.role)
	if adminSessionDatabaseFailure(e) {
		http.Error(w, "Anmeldedienst nicht verfügbar", 503)
		return
	}
	authenticated := e == nil && validPassword(a.hash, input.Password)
	if !authenticated {
		// Avoid account-specific timing differences as far as feasible.
		if e != nil {
			_, _ = makePassword("dummy-password-that-is-never-accepted")
		}
		for _, k := range []string{"ip:" + ip, "account:" + email} {
			_, _ = s.limit(r.Context(), k, 12, true)
		}
		s.audit(r.Context(), nil, "login_failed")
		http.Error(w, genericLogin, 401)
		return
	}
	allowed, e := s.limit(r.Context(), "otp-send:"+email, 5, true)
	if adminRateLimitRejected(w, e, allowed, genericLogin) {
		return
	}
	challenge, e := randomHex(32)
	if e != nil {
		http.Error(w, genericLogin, 503)
		return
	}
	code, e := newCode()
	if e != nil {
		http.Error(w, genericLogin, 503)
		return
	}
	mac, e := otpMAC(challenge, code)
	if e != nil {
		http.Error(w, "Admin-Konfiguration unvollständig", 503)
		return
	}
	tx, e := db.BeginTx(r.Context(), nil)
	if e != nil {
		http.Error(w, genericLogin, 503)
		return
	}
	defer tx.Rollback()
	// Password/email may have changed between the first Argon2id check and
	// this transaction. Lock and revalidate the same credentials before OTP.
	var lockedEmail, lockedHash string
	var lockedActive bool
	if e = tx.QueryRowContext(r.Context(), "SELECT email,password_hash,active FROM admin_accounts WHERE id=? FOR UPDATE", a.id).Scan(&lockedEmail, &lockedHash, &lockedActive); e != nil {
		http.Error(w, genericLogin, 503)
		return
	}
	if !sameLoginCredentials(a.email, a.hash, lockedEmail, lockedHash, lockedActive) {
		http.Error(w, genericLogin, 401)
		return
	}
	if _, e = tx.Exec("DELETE FROM otp_challenges WHERE admin_id=?", a.id); e != nil {
		http.Error(w, genericLogin, 503)
		return
	}
	if _, e = tx.Exec("INSERT INTO otp_challenges(id,admin_id,code_mac,expires_at) VALUES (?,?,?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 5 MINUTE))", challenge, a.id, mac); e != nil {
		http.Error(w, genericLogin, 503)
		return
	}
	if e = tx.Commit(); e != nil {
		http.Error(w, genericLogin, 503)
		return
	}
	if e = s.mailCode(a.email, code); e != nil {
		_, _ = db.ExecContext(r.Context(), "DELETE FROM otp_challenges WHERE id=?", challenge)
		s.audit(r.Context(), a.id, "otp_delivery_failed")
		http.Error(w, genericLogin, 503)
		return
	}
	s.audit(r.Context(), a.id, "otp_sent")
	writeJSON(w, map[string]string{"status": "code_sent", "challenge": challenge})
}
func (s *server) verify(w http.ResponseWriter, r *http.Request) {
	var input codeInput
	if readBody(r, &input) != nil || len(input.Challenge) != 64 || len(input.Code) != 8 {
		http.Error(w, "Code ungültig", 400)
		return
	}
	for _, ch := range input.Code {
		if ch < '0' || ch > '9' {
			http.Error(w, "Code ungültig", 400)
			return
		}
	}
	ip := clientIP(r)
	allowed, e := s.limit(r.Context(), "otp-ip:"+ip, 20, true)
	if adminRateLimitRejected(w, e, allowed, "Zu viele Versuche") {
		return
	}
	db := s.adminDB()
	tx, e := db.BeginTx(r.Context(), nil)
	if e != nil {
		http.Error(w, "Dienst nicht verfügbar", 503)
		return
	}
	defer tx.Rollback()
	var id uint64
	var mac, role string
	var attempts int
	e = tx.QueryRow("SELECT c.admin_id,c.code_mac,c.attempts,a.role FROM otp_challenges c JOIN admin_accounts a ON a.id=c.admin_id WHERE c.id=? AND c.expires_at>UTC_TIMESTAMP(6) AND a.active=TRUE FOR UPDATE", input.Challenge).Scan(&id, &mac, &attempts, &role)
	if adminSessionDatabaseFailure(e) {
		http.Error(w, "Anmeldedienst nicht verfügbar", 503)
		return
	}
	if e != nil || attempts >= 5 || !changeableRole(role) {
		http.Error(w, "Code ungültig oder abgelaufen", 401)
		return
	}
	got, e := otpMAC(input.Challenge, input.Code)
	if e != nil {
		http.Error(w, "Dienst nicht verfügbar", 503)
		return
	}
	if subtle.ConstantTimeCompare([]byte(mac), []byte(got)) != 1 {
		if _, e = tx.Exec("UPDATE otp_challenges SET attempts=attempts+1 WHERE id=?", input.Challenge); e != nil {
			http.Error(w, "Dienst nicht verfügbar", 503)
			return
		}
		if e = tx.Commit(); e != nil {
			http.Error(w, "Dienst nicht verfügbar", 503)
			return
		}
		s.audit(r.Context(), id, "otp_failed")
		http.Error(w, "Code ungültig oder abgelaufen", 401)
		return
	}
	// The existing password and OTP checks are still mandatory. Once a key
	// is registered, no full session is issued until its assertion verifies.
	pending, passkeyErr := s.preparePasskeyLogin(r.Context(), tx, id)
	if passkeyErr != nil {
		http.Error(w, "Passkey-Anmeldedienst nicht verfügbar", 503)
		return
	}
	if pending != nil {
		if _, e = tx.Exec("DELETE FROM otp_challenges WHERE id=?", input.Challenge); e != nil {
			http.Error(w, "Dienst nicht verfügbar", 503); return
		}
		if e = tx.Commit(); e != nil { http.Error(w, "Dienst nicht verfügbar", 503); return }
		writeJSON(w, pending)
		return
	}
	token, e := randomHex(32)
	if e != nil {
		http.Error(w, "Dienst nicht verfügbar", 503)
		return
	}
	csrf, e := randomHex(32)
	if e != nil {
		http.Error(w, "Dienst nicht verfügbar", 503)
		return
	}
	if _, e = tx.Exec("DELETE FROM otp_challenges WHERE id=?", input.Challenge); e != nil {
		http.Error(w, "Dienst nicht verfügbar", 503)
		return
	}
	if _, e = tx.Exec("INSERT INTO admin_sessions(token_hash,admin_id,csrf_hash,created_at,seen_at,expires_at) VALUES (?,?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 8 HOUR))", digest(token), id, digest(csrf)); e != nil {
		http.Error(w, "Dienst nicht verfügbar", 503)
		return
	}
	if e = tx.Commit(); e != nil {
		http.Error(w, "Dienst nicht verfügbar", 503)
		return
	}
	s.audit(r.Context(), id, "login_success")
	http.SetCookie(w, &http.Cookie{Name: adminCookie, Value: token, Path: "/", Secure: true, HttpOnly: true, SameSite: http.SameSiteStrictMode, MaxAge: 8 * 3600})
	writeJSON(w, map[string]string{"status": "authenticated", "csrf": csrf, "role": role})
}
func (s *server) session(r *http.Request) (adminSession, bool, error) {
	cookie, e := r.Cookie(adminCookie)
	if e != nil || len(cookie.Value) != 64 {
		return adminSession{}, false, nil
	}
	db := s.adminDB()
	var sess adminSession
	e = db.QueryRowContext(r.Context(), "SELECT a.id,a.role,s.csrf_hash FROM admin_sessions s JOIN admin_accounts a ON s.admin_id=a.id WHERE s.token_hash=? AND s.expires_at>UTC_TIMESTAMP(6) AND s.seen_at>DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 30 MINUTE) AND a.active=TRUE", digest(cookie.Value)).Scan(&sess.id, &sess.role, &sess.csrfHash)
	if e != nil {
		if adminSessionDatabaseFailure(e) {
			return adminSession{}, false, e
		}
		return adminSession{}, false, nil
	}
	// The idle limit and account state must still be valid at the update.
	// Rechecking closes the gap between the preceding SELECT and this write.
	// Preserve the role observed during the session lookup: concurrent
	// account downgrades must not authorize requests with stale admin rights.
	fresh, e := refreshAdminSessionWithRole(r.Context(), db, digest(cookie.Value), sess.role)
	if e != nil {
		return adminSession{}, false, e
	}
	if !fresh {
		return adminSession{}, false, nil
	}
	return sess, true, nil
}
func (s *server) protected(next func(http.ResponseWriter, *http.Request, adminSession), modify bool) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		sess, ok, err := s.session(r)
		if err != nil {
			http.Error(w, "Admin-Datenbank derzeit nicht verfügbar", 503)
			return
		}
		if !ok {
			http.Error(w, "Nicht angemeldet", 401)
			return
		}
		if !roleMayAccess(sess.role, r.Method, r.URL.Path) {
			http.Error(w, "Nicht berechtigt", 403)
			return
		}
		if modify {
			csrf := r.Header.Get("X-CSRF-Token")
			if len(csrf) != 64 || subtle.ConstantTimeCompare([]byte(digest(csrf)), []byte(sess.csrfHash)) != 1 {
				http.Error(w, "CSRF-Schutz: Token fehlt oder ungültig", 403)
				return
			}
		}
		next(w, r, sess)
	}
}
func (s *server) adminRoutes(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/admin/login", s.login)
	mux.HandleFunc("POST /api/admin/verify", s.verify)
	mux.HandleFunc("GET /api/admin/session", s.protected(func(w http.ResponseWriter, r *http.Request, sess adminSession) {
		csrf, e := randomHex(32)
		if e != nil {
			http.Error(w, "Dienst nicht verfügbar", 503)
			return
		}
		cookie, _ := r.Cookie(adminCookie)
		changed, e := s.adminDB().ExecContext(r.Context(), "UPDATE admin_sessions SET csrf_hash=? WHERE token_hash=? AND csrf_hash=?", digest(csrf), digest(cookie.Value), sess.csrfHash)
		if e != nil {
			http.Error(w, "Dienst nicht verfügbar", 503)
			return
		}
		n, e := changed.RowsAffected()
		if e != nil {
			http.Error(w, "Admin-Datenbank derzeit nicht verfügbar", 503)
			return
		}
		if n != 1 {
			http.Error(w, "Sitzung nicht mehr gültig", 401)
			return
		}
		writeJSON(w, map[string]any{"status": "authenticated", "role": sess.role, "admin_id": sess.id, "csrf": csrf})
	}, false))
	mux.HandleFunc("GET /api/admin/audit", s.protected(func(w http.ResponseWriter, r *http.Request, _ adminSession) {
		rows, e := s.adminDB().QueryContext(r.Context(), "SELECT event_type,at FROM security_audit ORDER BY id DESC LIMIT 100")
		if e != nil {
			http.Error(w, "Abfrage fehlgeschlagen", 503)
			return
		}
		defer rows.Close()
		result, e := readAdminAuditRows(rows)
		if e != nil {
			http.Error(w, "Abfrage fehlgeschlagen", 503)
			return
		}
		writeJSON(w, map[string]any{"events": result})
	}, false))
	mux.HandleFunc("GET /api/admin/system", s.protected(func(w http.ResponseWriter, r *http.Request, _ adminSession) {
		info, e := s.status(r.Context())
		if e != nil {
			http.Error(w, "Status nicht verfügbar", 503)
			return
		}
		info["database"] = "MariaDB/MySQL"
		writeJSON(w, info)
	}, false))
	mux.HandleFunc("GET /api/admin/accounts", s.protected(func(w http.ResponseWriter, r *http.Request, _ adminSession) {
		rows, e := s.adminDB().QueryContext(r.Context(), "SELECT email,role,active FROM admin_accounts ORDER BY id DESC LIMIT 100")
		if e != nil {
			http.Error(w, "Konten nicht verfügbar", 503)
			return
		}
		defer rows.Close()
		accounts, e := readAdminAccountRows(rows)
		if e != nil {
			http.Error(w, "Konten nicht verfügbar", 503)
			return
		}
		writeJSON(w, map[string]any{"accounts": accounts})
	}, false))
	mux.HandleFunc("GET /api/admin/config", s.protected(func(w http.ResponseWriter, r *http.Request, _ adminSession) {
		services, e := readPreparedServices(r.Context(), s.adminDB())
		if e != nil {
			http.Error(w, "Konfiguration nicht verfügbar", 503)
			return
		}
		writeJSON(w, map[string]any{
			"smtp_configured":              os.Getenv("SMTP_HOST") != "" && os.Getenv("SMTP_USER") != "" && os.Getenv("SMTP_PASSWORD") != "" && os.Getenv("SMTP_FROM") != "",
			"smtp_tls_mode":                os.Getenv("SMTP_TLS_MODE"),
			"database":                     "MariaDB/MySQL",
			"otp_enabled":                  len(os.Getenv("ADMIN_OTP_SECRET")) >= 32,
			"mqtt_enabled":                 services.MQTTEnabled,
			"mqtt_broker_configured":       services.MQTTBrokerConfigured,
			"mqtt_tls_configured":          services.MQTTTLSConfigured,
			"observer_enabled":             services.ObserverEnabled,
			"observer_identity_configured": services.ObserverIdentityConfigured,
			"broker_url":                   services.BrokerURL,
			"client_id":                    services.ClientID,
			"observer_id":                  services.ObserverID,
			"topic_filter":                 services.TopicFilter,
			"observer_retention_days":      services.ObserverRetentionDays,
			"username_configured":          services.UsernameConfigured,
			"password_configured":          services.PasswordConfigured,
			"managed_via":                  services.ManagedVia,
			"runtime":                      s.integrationStatus(),
		})
	}, false))
	mux.HandleFunc("PUT /api/admin/config/integrations", s.protected(s.updateIntegrationSettings, true))
 s.registerGatewayRoutes(mux)
	mux.HandleFunc("GET /api/admin/observer/observations", s.protected(s.observerAnalytics, false))
 mux.HandleFunc("GET /api/admin/observer/directory",s.protected(s.observerDirectorySearch,false))
	s.registerObserverHealthRoutes(mux)
    s.registerEvidenceCatalog(mux)
    mux.HandleFunc("GET /api/admin/observer/rf-status",s.protected(s.observerRFStatus,false))
    mux.HandleFunc("GET /api/admin/observer/signed-geo",s.protected(s.observerSignedGeo,false))
    mux.HandleFunc("GET /api/admin/observer/scope-reports",s.protected(s.observerScopeReports,false))
	mux.HandleFunc("GET /api/admin/observer/network", s.protected(s.observerNetwork, false))
 mux.HandleFunc("GET /api/admin/observer/route-search",s.protected(s.observerRouteSearch,false))
 mux.HandleFunc("GET /api/admin/observer/region-directory",s.protected(s.observerRegionDirectory,false))
 mux.HandleFunc("GET /api/admin/observer/advertisers",s.protected(s.observerAdvertisers,false))
	mux.HandleFunc("GET /api/admin/observer/node", s.protected(s.observerNodeDetail, false))
	mux.HandleFunc("GET /api/admin/observer/detail", s.protected(s.observerDetail, false))
	mux.HandleFunc("GET /api/admin/observer/compare", s.protected(s.observerCompare, false))
	mux.HandleFunc("POST /api/admin/smtp-test", s.protected(func(w http.ResponseWriter, r *http.Request, sess adminSession) {
		allowed, e := s.limit(r.Context(), fmt.Sprintf("smtp-test:%d", sess.id), 3, true)
		if adminRateLimitRejected(w, e, allowed, "SMTP-Testlimit erreicht") {
			return
		}
		var email string
		if e = s.adminDB().QueryRowContext(r.Context(), "SELECT email FROM admin_accounts WHERE id=?", sess.id).Scan(&email); e != nil {
			http.Error(w, "Konto nicht verfügbar", 503)
			return
		}
		id, e := randomHex(4)
		if e != nil {
			http.Error(w, "Dienst nicht verfügbar", 503)
			return
		}
		if e = s.mailCode(email, "TEST-"+id); e != nil {
			s.audit(r.Context(), sess.id, "smtp_test_failed")
			http.Error(w, "SMTP-Test fehlgeschlagen", 503)
			return
		}
		s.audit(r.Context(), sess.id, "smtp_test_sent")
		writeJSON(w, map[string]string{"status": "sent"})
	}, true))
	s.registerAdminEmailRoutes(mux)
	s.registerInviteRoutes(mux)
	s.registerAccountStateRoutes(mux)
	s.registerRoleRoutes(mux)
	s.registerBackupRoutes(mux)
	s.registerAdminMetrics(mux)
	s.registerSecurityAlertRoutes(mux)
	s.registerStepUpRoutes(mux)
	s.registerPasskeyRoutes(mux)
	mux.HandleFunc("POST /api/admin/logout", s.protected(func(w http.ResponseWriter, r *http.Request, sess adminSession) {
		cookie, _ := r.Cookie(adminCookie)
		if e := revokeAdminSession(r.Context(), s.adminDB(), digest(cookie.Value)); e != nil {
			http.Error(w, "Abmeldung konnte nicht bestätigt werden", 503)
			return
		}
		s.audit(r.Context(), sess.id, "logout")
		http.SetCookie(w, &http.Cookie{Name: adminCookie, Path: "/", Secure: true, HttpOnly: true, SameSite: http.SameSiteStrictMode, MaxAge: -1})
		writeJSON(w, map[string]string{"status": "logged_out"})
	}, true))
}
