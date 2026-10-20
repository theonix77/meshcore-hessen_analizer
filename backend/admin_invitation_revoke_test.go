package main

import (
 "net/http"
 "strings"
 "testing"
)

func TestInvitationRevocationRequiresOneUseStepUp(t *testing.T) {
 t.Setenv("ADMIN_OTP_SECRET",strings.Repeat("k",40))
 store,s:=fixture(t)
 suffix,_:=randomHex(8)
 owner:="owner-revoke-"+suffix+"@example.invalid"
 invited:="invited-revoke-"+suffix+"@example.invalid"
 if e:=bootstrapAdmin(store.db,owner,"secure initial owner password 123");e!=nil{t.Fatal(e)}
 var adminID uint64
 if e:=store.db.QueryRow("SELECT id FROM admin_accounts WHERE email=?",owner).Scan(&adminID);e!=nil{t.Fatal(e)}
 token,_:=randomHex(32);csrf,_:=randomHex(32)
 if _,e:=store.db.Exec("INSERT INTO admin_sessions(token_hash,admin_id,csrf_hash,created_at,seen_at,expires_at) VALUES (?,?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 HOUR))",digest(token),adminID,digest(csrf));e!=nil{t.Fatal(e)}
 challenge,_:=randomHex(32)
 code:="12345678"
 mac,e:=otpMAC(challenge,code);if e!=nil{t.Fatal(e)}
 if _,e=store.db.Exec("INSERT INTO admin_invitations(id,email,code_mac,invited_by,expires_at) VALUES (?,?,?,?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 10 MINUTE))",challenge,invited,mac,adminID);e!=nil{t.Fatal(e)}
 cookie:=&http.Cookie{Name:adminCookie,Value:token}
 input:=inviteRequest{Email:invited}
 if res:=authCall(s,"POST","/api/admin/invitations/revoke",input,nil,"");res.Code!=401{t.Fatal("public revocation permitted",res.Code)}
 if res:=authCall(s,"POST","/api/admin/invitations/revoke",input,cookie,csrf);res.Code!=403{t.Fatal("revocation without step-up",res.Code)}
 if _,e=store.db.Exec("INSERT INTO admin_stepup_grants(session_hash,expires_at) VALUES (?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 5 MINUTE))",digest(token));e!=nil{t.Fatal(e)}
 if res:=authCall(s,"POST","/api/admin/invitations/revoke",input,cookie,"invalid");res.Code!=403{t.Fatal("CSRF bypass",res.Code)}
 sent:=""
 s.smtpSender=func(addr,kind string)error{if addr!=invited{t.Fatal("wrong notification recipient")};sent=kind;return nil}
 result:=authCall(s,"POST","/api/admin/invitations/revoke",input,cookie,csrf)
 if result.Code!=200{t.Fatalf("revocation failed: %d %s",result.Code,result.Body.String())}
 if sent!="NOTICE-INVITATION-REVOKED"{t.Fatal("revocation notice missing")}
 if res:=authCall(s,"POST","/api/admin/invitations/revoke",input,cookie,csrf);res.Code!=403{t.Fatal("step-up grant reused",res.Code)}
 if res:=authCall(s,"POST","/api/admin/accounts/activate",inviteActivation{Challenge:challenge,Code:code,Password:"test secure invited password"},nil,"");res.Code!=401{t.Fatal("revoked invitation remained usable",res.Code)}
 var count int
 if e:=store.db.QueryRow("SELECT COUNT(*) FROM security_audit WHERE admin_id=? AND event_type='admin_invitation_revoked'",adminID).Scan(&count);e!=nil||count!=1{t.Fatalf("revocation audit missing %d %v",count,e)}
}
