package main

import (
 "strings"
 "testing"
)

// Regression: use actual CRLF bytes, not literal backslashes, in role-change mail.
func TestRoleChangedEmailBodyHasRealCRLF(t *testing.T) {
 if !strings.HasSuffix(roleChangedMailBody,"\r\n") {
  t.Fatal("role-change email lacks actual CRLF terminator")
 }
 if strings.Contains(roleChangedMailBody,`\r\n`) {
  t.Fatal("role-change email contains literal backslash line breaks")
 }
}
