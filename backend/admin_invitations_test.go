package main

import ("testing"; "strings")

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

func TestInvitationActivationInMariaDB(t *testing.T) {
 t.Setenv("ADMIN_OTP_SECRET",strings.Repeat("x",40))
 db,s:=fixture(t)
 if e:=bootstrapAdmin(db.db,"existing@example.invalid","long secure operator password");e!=nil{t.Fatal(e)}
 var owner uint64
 if e:=db.db.QueryRow("SELECT id FROM admin_accounts WHERE email=?","existing@example.invalid").Scan(&owner);e!=nil{t.Fatal(e)}
 challenge,e:=randomHex(32);if e!=nil{t.Fatal(e)}
 code:="12345678"
 mac,e:=otpMAC(challenge,code);if e!=nil{t.Fatal(e)}
 if _,e=db.db.Exec("INSERT INTO admin_invitations(id,email,code_mac,invited_by,expires_at) VALUES (?,?,?,?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 10 MINUTE))",challenge,"accepted@example.invalid",mac,owner);e!=nil{t.Fatal(e)}
 payload:=inviteActivation{Challenge:challenge,Code:code,Password:"another secure account password"}
 wrong:=payload;wrong.Code="87654321"
 if res:=authCall(s,"POST","/api/admin/accounts/activate",wrong,nil,"");res.Code!=401{t.Fatalf("wrong code: %d",res.Code)}
 if res:=authCall(s,"POST","/api/admin/accounts/activate",payload,nil,"");res.Code!=200{t.Fatalf("activation: %d %s",res.Code,res.Body.String())}
 if res:=authCall(s,"POST","/api/admin/accounts/activate",payload,nil,"");res.Code!=401{t.Fatalf("code replay: %d",res.Code)}
 var hash string
 if e:=db.db.QueryRow("SELECT password_hash FROM admin_accounts WHERE email=? AND active=TRUE","accepted@example.invalid").Scan(&hash);e!=nil{t.Fatal(e)}
 if !validPassword(hash,payload.Password){t.Fatal("activated account has invalid password hash")}
}
