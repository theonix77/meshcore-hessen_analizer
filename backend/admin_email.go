package main

import (
 "crypto/subtle"
 "database/sql"
 "errors"
 "fmt"
 "net/http"
 "time"
)

type adminEmailChangeRequest struct{ Email string `json:"email"` }
type adminEmailChangeConfirmation struct {
 Challenge string `json:"challenge"`
 Code string `json:"code"`
}
func (s *server) registerAdminEmailRoutes(mux *http.ServeMux){
 mux.HandleFunc("GET /api/admin/profile",s.protected(func(w http.ResponseWriter,r *http.Request,session adminSession){
  var email string
  if e:=s.adminDB().QueryRowContext(r.Context(),"SELECT email FROM admin_accounts WHERE id=? AND active=TRUE",session.id).Scan(&email);e!=nil{
   http.Error(w,"Profil nicht verfügbar",503);return
  }
  writeJSON(w,map[string]string{"email":email,"role":session.role})
 },false))
 mux.HandleFunc("POST /api/admin/email/request",s.protected(s.requestAdminEmailChange,true))
 mux.HandleFunc("POST /api/admin/email/confirm",s.protected(s.confirmAdminEmailChange,true))
}
func (s *server) requestAdminEmailChange(w http.ResponseWriter,r *http.Request,sess adminSession){
 var input adminEmailChangeRequest
 if readBody(r,&input)!=nil{http.Error(w,"Ungültige Anfrage",400);return}
 newEmail,ok:=invitationEmail(input.Email)
 if !ok{http.Error(w,"Ungültige E-Mail-Adresse",400);return}
 allowed,e:=s.limit(r.Context(),fmt.Sprintf("change-email:%d",sess.id),3,true)
 if adminRateLimitRejected(w,e,allowed,"Zu viele Anfragen"){return}
 cookie,e:=r.Cookie(adminCookie)
 if e!=nil{http.Error(w,"Sitzung abgelaufen",401);return}
 sessionHash:=digest(cookie.Value)
 challenge,e:=randomHex(32)
 if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 code,e:=newCode()
 if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 mac,e:=otpMAC(challenge,code)
 if e!=nil{http.Error(w,"Mailbestätigung nicht konfiguriert",503);return}
 db:=s.adminDB()
 tx,e:=db.BeginTx(r.Context(),nil)
 if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 defer tx.Rollback()
 var grant time.Time
 e=tx.QueryRowContext(r.Context(),"SELECT expires_at FROM admin_stepup_grants WHERE session_hash=? AND expires_at>UTC_TIMESTAMP(6) FOR UPDATE",sessionHash).Scan(&grant)
 if errors.Is(e,sql.ErrNoRows){http.Error(w,"Erneute Passwort- und E-Mail-Bestätigung erforderlich",403);return}
 if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 var oldEmail string
 e=tx.QueryRowContext(r.Context(),"SELECT email FROM admin_accounts WHERE id=? AND active=TRUE FOR UPDATE",sess.id).Scan(&oldEmail)
 if e!=nil{http.Error(w,"Konto nicht verfügbar",503);return}
 if oldEmail==newEmail{http.Error(w,"Neue und bisherige Adresse sind identisch",400);return}
 var already int
 if e=tx.QueryRowContext(r.Context(),"SELECT COUNT(*) FROM admin_accounts WHERE email=? AND id<>?",newEmail,sess.id).Scan(&already);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if already>0{http.Error(w,"Die neue Adresse wird bereits verwendet",409);return}
 if _,e=tx.ExecContext(r.Context(),"DELETE FROM admin_email_changes WHERE admin_id=?",sess.id);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),"DELETE FROM admin_stepup_grants WHERE session_hash=?",sessionHash);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),
  "INSERT INTO admin_email_changes(id,session_hash,admin_id,old_email,new_email,code_mac,expires_at) VALUES (?,?,?,?,?,?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 10 MINUTE))",
  challenge,sessionHash,sess.id,oldEmail,newEmail,mac);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if e=tx.Commit();e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if e=s.mailCode(newEmail,"VERIFY-EMAIL-"+challenge+"-"+code);e!=nil{
  _,_=db.ExecContext(r.Context(),"DELETE FROM admin_email_changes WHERE id=?",challenge)
  s.audit(r.Context(),sess.id,"admin_email_code_delivery_failed")
  http.Error(w,"Bestätigung an neue Mailbox fehlgeschlagen",503);return
 }
 s.audit(r.Context(),sess.id,"admin_email_code_sent")
 writeJSON(w,map[string]string{"status":"code_sent","challenge":challenge})
}
func (s *server) confirmAdminEmailChange(w http.ResponseWriter,r *http.Request,sess adminSession){
 var input adminEmailChangeConfirmation
 if readBody(r,&input)!=nil||len(input.Challenge)!=64||len(input.Code)!=8{http.Error(w,"Ungültige Bestätigung",400);return}
 for _,v:=range input.Code{if v<'0'||v>'9'{http.Error(w,"Ungültiger Code",400);return}}
 allowed,e:=s.limit(r.Context(),"change-email-verify:"+clientIP(r),20,true)
 if adminRateLimitRejected(w,e,allowed,"Zu viele Versuche"){return}
 cookie,e:=r.Cookie(adminCookie)
 if e!=nil{http.Error(w,"Sitzung abgelaufen",401);return}
 sessionHash:=digest(cookie.Value)
 db:=s.adminDB()
 tx,e:=db.BeginTx(r.Context(),nil)
 if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 defer tx.Rollback()
 var oldEmail,newEmail,mac string
 var attempts int
 e=tx.QueryRowContext(r.Context(),
  "SELECT old_email,new_email,code_mac,attempts FROM admin_email_changes WHERE id=? AND admin_id=? AND session_hash=? AND expires_at>UTC_TIMESTAMP(6) FOR UPDATE",
  input.Challenge,sess.id,sessionHash).Scan(&oldEmail,&newEmail,&mac,&attempts)
 if adminSessionDatabaseFailure(e){http.Error(w,"Admin-Datenbank derzeit nicht verfügbar",503);return}
 if e!=nil||attempts>=5{http.Error(w,"Code ungültig oder abgelaufen",401);return}
 got,e:=otpMAC(input.Challenge,input.Code)
 if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if subtle.ConstantTimeCompare([]byte(mac),[]byte(got))!=1{
  if _,e=tx.ExecContext(r.Context(),"UPDATE admin_email_changes SET attempts=attempts+1 WHERE id=?",input.Challenge);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
  if e=tx.Commit();e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
  s.audit(r.Context(),sess.id,"admin_email_code_failed")
  http.Error(w,"Code ungültig oder abgelaufen",401);return
 }
 changed,e:=tx.ExecContext(r.Context(),"UPDATE admin_accounts SET email=? WHERE id=? AND email=? AND active=TRUE",newEmail,sess.id,oldEmail)
 if e!=nil{http.Error(w,"Admin-Datenbank derzeit nicht verfügbar",503);return}
 count,e:=changed.RowsAffected()
 if e!=nil{http.Error(w,"Admin-Datenbank derzeit nicht verfügbar",503);return}
 if count!=1{http.Error(w,"Altes Konto wurde zwischenzeitlich geändert",409);return}
 if _,e=tx.ExecContext(r.Context(),"DELETE FROM admin_sessions WHERE admin_id=?",sess.id);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),"DELETE FROM otp_challenges WHERE admin_id=?",sess.id);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),"DELETE FROM admin_passkey_ceremonies WHERE admin_id=?",sess.id);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),"INSERT INTO security_audit(admin_id,event_type,at) VALUES (?,'admin_email_changed',UTC_TIMESTAMP(6))",sess.id);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if e=tx.Commit();e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 notified:=s.mailCode(oldEmail,"NOTICE-EMAIL-CHANGED")==nil
 if !notified{s.audit(r.Context(),sess.id,"admin_email_notice_failed")}
 http.SetCookie(w,&http.Cookie{Name:adminCookie,Path:"/",Secure:true,HttpOnly:true,SameSite:http.SameSiteStrictMode,MaxAge:-1})
 writeJSON(w,map[string]any{"status":"changed","sessions_revoked":true,"notice_sent":notified})
}
