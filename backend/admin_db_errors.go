package main

import (
 "database/sql"
 "errors"
)

// Missing SQL rows mean invalid credentials, OTP or sessions (401).
// SQL/driver/network failures must not be mistaken for an invalid login.
func adminSessionDatabaseFailure(err error) bool {
 return err!=nil && !errors.Is(err,sql.ErrNoRows)
}
