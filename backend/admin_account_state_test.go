package main

import (
 "net/http"
 "strings"
 "testing"
)

func TestChangeAdminStateUsesOneTimeGrant(t *testing.T) {
 t.Setenv("ADMIN_OTP_SECRET",strings.Repeat("t",40))
 db,s:=fixture(t)
 pfx,_:=randomHex(8)
 owner:="owner-"+pfx+"@example.invalid"
 other:="other-"+pfx+"@example.invalid"
 for _,addr:=range []string{owner,other}{
  if e:=bootstrapAdmin(db.db,addr,"a long initial administrator password");e!=nil{t.Fatal(e)}
 }
 var ownerID,otherID uint64
 if e:=db.db.QueryRow("SELECT id FROM admin_accounts WHERE email=?",owner).Scan(&ownerID);e!=nil{t.Fatal(e)}
 if e:=db.db.QueryRow("SELECT id FROM admin_accounts WHERE email=?",other).Scan(&otherID);e!=nil{t.Fatal(e)}
 token,_:=randomHex(32);csrf,_:=randomHex(32)
 if _,e:=db.db.Exec("INSERT INTO admin_sessions(token_hash,admin_id,csrf_hash,created_at,seen_at,expires_at) VALUES (?,?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 HOUR))",digest(token),ownerID,digest(csrf));e!=nil{t.Fatal(e)}
 cookie:=&http.Cookie{Name:adminCookie,Value:token}
 change:=accountStateInput{Email:other,Active:false}
 if res:=authCall(s,"POST","/api/admin/accounts/status",change,cookie,csrf);res.Code!=403{t.Fatal("status change without step-up",res.Code)}
 if _,e:=db.db.Exec("INSERT INTO admin_stepup_grants(session_hash,expires_at) VALUES (?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 5 MINUTE))",digest(token));e!=nil{t.Fatal(e)}
 mailed:=""
 s.smtpSender=func(to,body string)error{if to!=other{t.Fatal("wrong notification recipient")};mailed=body;return nil}
 if res:=authCall(s,"POST","/api/admin/accounts/status",change,cookie,csrf);res.Code!=200{t.Fatal("status update rejected",res.Code)}
 if mailed!="NOTICE-ACCOUNT-DISABLED"{t.Fatal("notification missing")}
 if res:=authCall(s,"POST","/api/admin/accounts/status",accountStateInput{Email:other,Active:true},cookie,csrf);res.Code!=403{t.Fatal("step-up grant reused")}
 var enabled bool
 if e:=db.db.QueryRow("SELECT active FROM admin_accounts WHERE id=?",otherID).Scan(&enabled);e!=nil||enabled{t.Fatal("deactivation not persisted")}
 if res:=authCall(s,"POST","/api/admin/accounts/status",accountStateInput{Email:owner,Active:false},cookie,csrf);res.Code!=403{t.Fatal("own account could be disabled")}
}
