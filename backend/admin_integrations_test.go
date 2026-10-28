package main

import (
	"encoding/base64"
	"net/http"
	"strings"
	"testing"
)

func TestIntegrationAdminRequiresSessionCSRFAndOneTimeEmailStepUp(t *testing.T) {
	t.Setenv("ADMIN_OTP_SECRET", strings.Repeat("o", 40))
	t.Setenv("ANALYZER_CONFIG_KEY", base64.StdEncoding.EncodeToString([]byte("0123456789abcdef0123456789abcdef")))
	db, s := fixture(t)
	suffix, _ := randomHex(6)
	email := "integration-" + suffix + "@example.invalid"
	if e := bootstrapAdmin(db.db, email, "a long initial administrator password"); e != nil {
		t.Fatal(e)
	}
	var id uint64
	if e := db.db.QueryRow("SELECT id FROM admin_accounts WHERE email=?", email).Scan(&id); e != nil {
		t.Fatal(e)
	}
	token, _ := randomHex(32)
	csrf, _ := randomHex(32)
	if _, e := db.db.Exec("INSERT INTO admin_sessions(token_hash,admin_id,csrf_hash,created_at,seen_at,expires_at) VALUES (?,?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 HOUR))", digest(token), id, digest(csrf)); e != nil {
		t.Fatal(e)
	}
	cookie := &http.Cookie{Name: adminCookie, Value: token}
	input := serviceConfigInput{BrokerURL: "mqtts://broker.example.invalid:8883", ClientID: "meshcore-test", ObserverID: "observer-test", TopicFilter: "meshcore/+/packets", TLScaPEM: "test-ca", Username: "secret-user", Password: "secret-password"}
	if got := authCall(s, "PUT", "/api/admin/config/integrations", input, nil, csrf); got.Code != 401 {
		t.Fatalf("write without session: %d", got.Code)
	}
	if got := authCall(s, "PUT", "/api/admin/config/integrations", input, cookie, "wrong"); got.Code != 403 {
		t.Fatalf("write without CSRF: %d", got.Code)
	}
	if got := authCall(s, "PUT", "/api/admin/config/integrations", input, cookie, csrf); got.Code != 403 {
		t.Fatalf("write without step-up: %d", got.Code)
	}
	if _, e := db.db.Exec("INSERT INTO admin_stepup_grants(session_hash,expires_at) VALUES (?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 5 MINUTE))", digest(token)); e != nil {
		t.Fatal(e)
	}
	saved := authCall(s, "PUT", "/api/admin/config/integrations", input, cookie, csrf)
	if saved.Code != 200 {
		t.Fatalf("valid configuration rejected: %d %s", saved.Code, saved.Body.String())
	}
	if strings.Contains(saved.Body.String(), input.Username) || strings.Contains(saved.Body.String(), input.Password) {
		t.Fatal("configuration response leaked credentials")
	}
	var auditCount int
	if err := db.db.QueryRow("SELECT COUNT(*) FROM security_audit WHERE admin_id=? AND event_type='integration_config_changed'", id).Scan(&auditCount); err != nil || auditCount != 1 {
		t.Fatalf("configuration update missing atomic audit record: %d %v", auditCount, err)
	}
	var userCipher, passCipher string
	if e := db.db.QueryRow("SELECT username_cipher,password_cipher FROM integration_settings WHERE id=1").Scan(&userCipher, &passCipher); e != nil {
		t.Fatal(e)
	}
	if userCipher == "" || passCipher == "" || strings.Contains(userCipher, input.Username) || strings.Contains(passCipher, input.Password) {
		t.Fatal("credentials were not encrypted")
	}
	if got := authCall(s, "PUT", "/api/admin/config/integrations", input, cookie, csrf); got.Code != 403 {
		t.Fatalf("step-up grant reused: %d", got.Code)
	}
	if _, e := db.db.Exec("INSERT INTO admin_stepup_grants(session_hash,expires_at) VALUES (?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 5 MINUTE))", digest(token)); e != nil {
		t.Fatal(e)
	}
	input.TLScaPEM = ""
	input.KeepTLSCA = true
	input.Username = ""
	input.Password = ""
	if got := authCall(s, "PUT", "/api/admin/config/integrations", input, cookie, csrf); got.Code != 200 {
		t.Fatalf("vorhandene TLS-CA konnte nicht sicher beibehalten werden: %d %s", got.Code, got.Body.String())
	}
	var retainedCA string
	if e := db.db.QueryRow("SELECT tls_ca_pem FROM integration_settings WHERE id=1").Scan(&retainedCA); e != nil || retainedCA != "test-ca" {
		t.Fatalf("TLS-CA nicht beibehalten: %q %v", retainedCA, e)
	}
}

func TestIntegrationAdminRejectsPlaintextBrokerAndObserverWithoutMQTT(t *testing.T) {
	for _, input := range []serviceConfigInput{
		{MQTTEnabled: true, BrokerURL: "mqtt://broker.example", ClientID: "x", TopicFilter: "#", TLScaPEM: "ca"},
		{ObserverEnabled: true, BrokerURL: "mqtts://broker.example", ClientID: "x", ObserverID: "observer", TopicFilter: "#", TLScaPEM: "ca"},
	} {
		if validateServiceConfig(input) == nil {
			t.Fatalf("unsafe integration accepted: %+v", input)
		}
	}
}
