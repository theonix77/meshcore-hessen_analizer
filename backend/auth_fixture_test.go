package main

import (
	"database/sql"
	"errors"
)

// Test-only fixture: multiple independent synthetic admins share the disposable CI schema.
func bootstrapAdmin(db *sql.DB, email, password string) error {
	validated, ok := invitationEmail(email)
	if !ok {
		return errors.New("gültige Admin-E-Mail erforderlich")
	}
	email = validated
	hash, e := makePassword(password)
	if e != nil {
		return e
	}
	// Synthetic fixture only, not compiled into the backend binary.
	_, e = db.Exec("INSERT INTO admin_accounts(email,password_hash,role) VALUES (?,?,?)", email, hash, "admin")
	return e
}
