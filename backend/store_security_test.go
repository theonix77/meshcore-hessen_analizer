package main

import (
 "testing"
 mysql "github.com/go-sql-driver/mysql"
)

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

func TestMariaDBConfigPrivateCAAndFailClosed(t *testing.T) {
 t.Setenv("DB_NAME","analyzer_test")
 t.Setenv("DB_USER","analyzer_test")
 t.Setenv("DB_PASSWORD","synthetic-only")
 t.Setenv("DB_HOST","db")
 t.Setenv("DB_PORT","3306")
 t.Setenv("ANALYZER_CONTAINER_BIND","1")
 ca,_:=testTLSCert(t)
 t.Setenv("DB_TLS_CA_FILE",ca)
 t.Setenv("DB_TLS_MODE","disabled")
 if _,err:=mysqlConfig();err==nil{t.Fatal("network plaintext must be refused")}
 t.Setenv("DB_TLS_MODE","required")
 cfg,err:=mysqlConfig()
 if err!=nil||cfg.TLS==nil||cfg.TLS.ServerName!="db"||cfg.TLS.InsecureSkipVerify {
  t.Fatalf("Compose client must authenticate CA and DNS name: %v",err)
 }
 if _,err:=mysql.NewConnector(cfg);err!=nil{t.Fatalf("verified mysql TLS connector invalid: %v",err)}
 t.Setenv("DB_TLS_CA_FILE","/not-a-real-ca.crt")
 if _,err:=mysqlConfig();err==nil{t.Fatal("missing CA must fail closed")}
 t.Setenv("DB_HOST","127.0.0.1")
 t.Setenv("DB_TLS_MODE","disabled")
 t.Setenv("DB_TLS_CA_FILE","")
 cfg,err=mysqlConfig()
 if err!=nil||cfg.TLSConfig!="false"{t.Fatalf("local XAMPP regression: %v",err)}
}
