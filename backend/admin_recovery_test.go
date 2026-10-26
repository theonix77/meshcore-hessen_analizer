package main

import (
 "context"
 "strings"
 "testing"
)

func TestOfflineAdminRecovery(t *testing.T) {
 store,_:=fixture(t)
 suffix,_:=randomHex(8)
 email:="recover-"+suffix+"@example.invalid"
 oldPassword:="previous very secret password"
 newPassword:="updated very secret password"
 if err:=bootstrapAdmin(store.db,email,oldPassword);err!=nil{t.Fatal(err)}
 var id uint64
 var oldHash string
 if err:=store.db.QueryRow("SELECT id,password_hash FROM admin_accounts WHERE email=?",email).Scan(&id,&oldHash);err!=nil{t.Fatal(err)}
 session:=digest("test-session-"+suffix)
 marker:=strings.Repeat("e",64)
 if _,err:=store.db.Exec("INSERT INTO admin_sessions(token_hash,admin_id,csrf_hash,created_at,seen_at,expires_at) VALUES (?,?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 8 HOUR))",session,id,marker);err!=nil{t.Fatal(err)}
 if _,err:=store.db.Exec("INSERT INTO otp_challenges(id,admin_id,code_mac,expires_at) VALUES (?,?,?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 5 MINUTE))",marker,id,marker);err!=nil{t.Fatal(err)}
 if _,err:=store.db.Exec("INSERT INTO admin_invitations(id,email,code_mac,invited_by,expires_at) VALUES (?,?,?,?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 10 MINUTE))",strings.Repeat("f",64),"invite-"+suffix+"@example.invalid",marker,id);err!=nil{t.Fatal(err)}
 if _,err:=store.db.Exec("INSERT INTO admin_email_changes(id,session_hash,admin_id,old_email,new_email,code_mac,expires_at) VALUES (?,?,?,?,?,?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 10 MINUTE))",strings.Repeat("a",64),session,id,email,"new-"+suffix+"@example.invalid",marker);err!=nil{t.Fatal(err)}
 ctx:=context.Background()
 for _,tc:=range []struct{email,pw string;ok bool}{
  {email,newPassword,false},{"invalid\r\nX-Injection: a",newPassword,true},
  {"unknown-"+suffix+"@example.invalid",newPassword,true},
  {email,oldPassword,true},{email,"short",true},
 }{
  if err:=recoverAdminAccount(ctx,store.db,tc.email,tc.pw,tc.ok);err==nil{t.Fatal("invalid recovery request accepted")}
 }
 var unchanged string
 if err:=store.db.QueryRow("SELECT password_hash FROM admin_accounts WHERE id=?",id).Scan(&unchanged);err!=nil||unchanged!=oldHash{t.Fatal("rejected recovery changed account")}
 if err:=recoverAdminAccount(ctx,store.db,email,newPassword,true);err!=nil{t.Fatal(err)}
 var hash string
 if err:=store.db.QueryRow("SELECT password_hash FROM admin_accounts WHERE id=?",id).Scan(&hash);err!=nil{t.Fatal(err)}
 if hash==oldHash||!validPassword(hash,newPassword)||validPassword(hash,oldPassword){t.Fatal("Argon2id hash not rotated")}
 for _,q:=range []string{
  "SELECT COUNT(*) FROM admin_sessions WHERE admin_id=?",
  "SELECT COUNT(*) FROM otp_challenges WHERE admin_id=?",
  "SELECT COUNT(*) FROM admin_invitations WHERE invited_by=?",
  "SELECT COUNT(*) FROM admin_email_changes WHERE admin_id=?",
 }{
  var count int
  if err:=store.db.QueryRow(q,id).Scan(&count);err!=nil||count!=0{t.Fatalf("pending credential remains: %s count=%d err=%v",q,count,err)}
 }
 var audit int
 if err:=store.db.QueryRow("SELECT COUNT(*) FROM security_audit WHERE admin_id=? AND event_type='admin_offline_password_recovery'",id).Scan(&audit);err!=nil||audit!=1{t.Fatal("audit event missing")}
 if err:=recoverAdminAccount(ctx,store.db,email,newPassword,true);err==nil{t.Fatal("recovery reused current password")}
}
