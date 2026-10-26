package main

import (
 "net/http"
 "strings"
 "testing"
)

func TestAdminEmailChangeRequiresVerifiedNewMailbox(t *testing.T) {
 t.Setenv("ADMIN_OTP_SECRET",strings.Repeat("p",40))
 db,s:=fixture(t)
 suffix,_:=randomHex(7)
 oldEmail:="former-"+suffix+"@example.invalid"
 newEmail:="replacement-"+suffix+"@example.invalid"
 if e:=bootstrapAdmin(db.db,oldEmail,"sufficiently long admin test password");e!=nil{t.Fatal(e)}
 var userID uint64
 if e:=db.db.QueryRow("SELECT id FROM admin_accounts WHERE email=?",oldEmail).Scan(&userID);e!=nil{t.Fatal(e)}
 token,_:=randomHex(32);csrf,_:=randomHex(32)
 token2,_:=randomHex(32);csrf2,_:=randomHex(32)
 for _,pair:=range [][2]string{{token,csrf},{token2,csrf2}}{
  if _,e:=db.db.Exec("INSERT INTO admin_sessions(token_hash,admin_id,csrf_hash,created_at,seen_at,expires_at) VALUES (?,?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 HOUR))",digest(pair[0]),userID,digest(pair[1]));e!=nil{t.Fatal(e)}
 }
 cookie:=&http.Cookie{Name:adminCookie,Value:token}
 notifications:=map[string]string{}
 s.smtpSender=func(to,payload string)error{notifications[to]=payload;return nil}
 payload:=adminEmailChangeRequest{Email:newEmail}
 if x:=authCall(s,"POST","/api/admin/email/request",payload,nil,"");x.Code!=401{t.Fatal("public email change request accepted",x.Code)}
 if x:=authCall(s,"POST","/api/admin/email/request",payload,cookie,csrf);x.Code!=403{t.Fatal("email change accepted without step-up",x.Code)}
 if _,e:=db.db.Exec("INSERT INTO admin_stepup_grants(session_hash,expires_at) VALUES (?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 5 MINUTE))",digest(token));e!=nil{t.Fatal(e)}
 request:=authCall(s,"POST","/api/admin/email/request",payload,cookie,csrf)
 if request.Code!=200{t.Fatalf("email request refused: %d %s",request.Code,request.Body.String())}
 var challenge string
 if e:=db.db.QueryRow("SELECT id FROM admin_email_changes WHERE admin_id=?",userID).Scan(&challenge);e!=nil{t.Fatal(e)}
 sent:=notifications[newEmail]
 if !strings.HasPrefix(sent,"VERIFY-EMAIL-"+challenge+"-"){t.Fatal("new email OTP never sent")}
 code:=strings.TrimPrefix(sent,"VERIFY-EMAIL-"+challenge+"-")
 if len(code)!=8{t.Fatal("missing 8 digit verification code")}
 if x:=authCall(s,"POST","/api/admin/email/request",payload,cookie,csrf);x.Code!=403{t.Fatal("reused step-up grant",x.Code)}
 var persisted string
 if e:=db.db.QueryRow("SELECT email FROM admin_accounts WHERE id=?",userID).Scan(&persisted);e!=nil||persisted!=oldEmail{t.Fatal("email changed before verifying new mailbox")}
 invalid:="99999999"
 if invalid==code{invalid="88888888"}
 if x:=authCall(s,"POST","/api/admin/email/confirm",adminEmailChangeConfirmation{Challenge:challenge,Code:invalid},cookie,csrf);x.Code!=401{t.Fatal("incorrect code accepted")}
 confirmed:=authCall(s,"POST","/api/admin/email/confirm",adminEmailChangeConfirmation{Challenge:challenge,Code:code},cookie,csrf)
 if confirmed.Code!=200{t.Fatalf("email confirmation failed: %d %s",confirmed.Code,confirmed.Body.String())}
 if notifications[oldEmail]!="NOTICE-EMAIL-CHANGED"{t.Fatal("former mailbox was not notified")}
 if e:=db.db.QueryRow("SELECT email FROM admin_accounts WHERE id=?",userID).Scan(&persisted);e!=nil||persisted!=newEmail{t.Fatal("verified new email not persisted")}
 if x:=authCall(s,"GET","/api/admin/profile",nil,cookie,"");x.Code!=401{t.Fatal("original session survived")}
 secondCookie:=&http.Cookie{Name:adminCookie,Value:token2}
 if x:=authCall(s,"GET","/api/admin/profile",nil,secondCookie,"");x.Code!=401{t.Fatal("other session survived")}
 if x:=authCall(s,"POST","/api/admin/email/confirm",adminEmailChangeConfirmation{Challenge:challenge,Code:code},cookie,csrf);x.Code!=401{t.Fatal("code was reused")}
}
