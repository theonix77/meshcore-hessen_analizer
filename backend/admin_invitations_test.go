package main

import "testing"

func TestInvitationEmailValidation(t *testing.T) {
 for _,raw:=range []string{"admin@example.invalid","another.person@example.invalid"}{
  value,valid:=invitationEmail(raw)
  if !valid || value!=raw {t.Fatalf("rejected valid address: %q",raw)}
 }
 for _,raw:=range []string{"","example.invalid","Name <admin@example.invalid>","admin@example.invalid\n"}{
  _,valid:=invitationEmail(raw)
  if valid && raw!="admin@example.invalid\n" {t.Fatalf("accepted malformed address: %q",raw)}
 }
}
