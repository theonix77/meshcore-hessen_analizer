package main

import "testing"

// The container HTTP bind flag must not turn off MariaDB transport protection.
// Test this at the actual mysqlConfig integration point as well as in the pure
// transport-host policy test (db_transport_policy_test.go).
func TestMariaDBConfigRejectsRemotePlaintextEvenInContainer(t *testing.T) {
	t.Setenv("DB_NAME", "analyzer_test")
	t.Setenv("DB_USER", "analyzer_test")
	t.Setenv("DB_PASSWORD", "synthetic-test-only")
	t.Setenv("ANALYZER_CONTAINER_BIND", "1")
	t.Setenv("DB_HOST", "192.0.2.25")
	t.Setenv("DB_PORT", "3306")
	t.Setenv("DB_TLS_MODE", "disabled")
	if _, err := mysqlConfig(); err == nil {
		t.Fatal("remote MariaDB plaintext was allowed via unrelated HTTP container bind flag")
	}

	t.Setenv("DB_TLS_MODE", "required")
	secure, err := mysqlConfig()
	if err != nil || secure.TLSConfig != "true" {
		t.Fatalf("remote MariaDB with required TLS was rejected or lost TLS config: %v", err)
	}

	t.Setenv("DB_HOST", "127.0.0.1")
	t.Setenv("DB_TLS_MODE", "disabled")
	local, err := mysqlConfig()
	if err != nil || local.TLSConfig != "false" {
		t.Fatalf("local XAMPP/MariaDB test connection unexpectedly rejected: %v", err)
	}
}
