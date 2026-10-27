package main

import (
	"context"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestBackupChecksumEndpoint(t *testing.T) {
	db, s := fixture(t)
	dir := privateBackupTestDir(t)
	t.Setenv("ANALYZER_BACKUP_DIR", dir)
	t.Setenv("ANALYZER_PUBLIC_ROOT", t.TempDir())
	name := "test_20261020.sql"
	path := filepath.Join(dir, name)
	source := []byte(strings.Repeat("-- Fixture for checksum checks\n", 10))
	if err := os.WriteFile(path, source, 0600); err != nil {
		t.Fatal(err)
	}
	if err := createBackupManifest(context.Background(), path); err != nil {
		t.Fatal(err)
	}
	suffix, err := randomHex(8)
	if err != nil {
		t.Fatal(err)
	}
	email := "checksum-user-" + suffix + "@example.invalid"
	if err := bootstrapAdmin(db.db, email, "lengthy test-only password 2026"); err != nil {
		t.Fatal(err)
	}
	var id uint64
	if err := db.db.QueryRow("SELECT id FROM admin_accounts WHERE email=?", email).Scan(&id); err != nil {
		t.Fatal(err)
	}
	token, _ := randomHex(32)
	csrf, _ := randomHex(32)
	if _, err := db.db.Exec("INSERT INTO admin_sessions(token_hash,admin_id,csrf_hash,created_at,seen_at,expires_at) VALUES (?,?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 HOUR))", digest(token), id, digest(csrf)); err != nil {
		t.Fatal(err)
	}
	cookie := &http.Cookie{Name: adminCookie, Value: token}
	data := backupDownloadInput{Name: name}
	if got := authCall(s, "POST", "/api/admin/backups/verify", data, nil, ""); got.Code != 401 {
		t.Fatalf("public access: %d", got.Code)
	}
	if got := authCall(s, "POST", "/api/admin/backups/verify", data, cookie, "bad"); got.Code != 403 {
		t.Fatalf("CSRF: %d", got.Code)
	}
	good := authCall(s, "POST", "/api/admin/backups/verify", data, cookie, csrf)
	if good.Code != 200 || !strings.Contains(good.Body.String(), "true") {
		t.Fatalf("check: %d %s", good.Code, good.Body.String())
	}
	altered := append([]byte{}, source...)
	altered[0] = '!'
	if err := os.WriteFile(path, altered, 0600); err != nil {
		t.Fatal(err)
	}
	bad := authCall(s, "POST", "/api/admin/backups/verify", data, cookie, csrf)
	if bad.Code != 200 || !strings.Contains(bad.Body.String(), "false") {
		t.Fatalf("change: %d %s", bad.Code, bad.Body.String())
	}
}
