package main

import (
 "crypto/subtle"
 "database/sql"
 "errors"
 "fmt"
 "net/http"
 "time"
)

type stepUpRequest struct{ Password string `json:"password"` }
type stepUpConfirm struct{ Challenge string `json:"challenge"`; Code string `json:"code"` }

// Each session must revalidate password AND a new email OTP before security-sensitive changes.
func (s *server) registerStepUpRoutes(mux *http.ServeMux) {
 mux.HandleFunc("POST /api/admin/step-up/request",s.protected(s.requestStepUp,true))
 mux.HandleFunc("POST /api/admin/step-up/verify",s.protected(s.verifyStepUp,true))
 mux.HandleFunc("GET /api/admin/sessions",s.protected(s.listAdminSessions,false))
 mux.HandleFunc("POST /api/admin/sessions/revoke-other",s.protected(s.revokeOtherSessions,true))
 mux.HandleFunc("POST /api/admin/password/change",s.protected(s.changeAdminPassword,true))
}
func (s *server) requestStepUp(w http.ResponseWriter,r *http.Request,sess adminSession){
 var input stepUpRequest
 if readBody(r,&input)!=nil || len(input.Password)>1024 {http.Error(w,"Ungültige Anfrage",400);return}
 allowed,e:=s.limit(r.Context(),fmt.Sprintf("stepup-request:%d",sess.id),3,true)
 if adminRateLimitRejected(w,e,allowed,"Anfragelimit erreicht"){return}
 var email,hash string
 db:=s.adminDB()
 if e=db.QueryRowContext(r.Context(),"SELECT email,password_hash FROM admin_accounts WHERE id=? AND active=TRUE",sess.id).Scan(&email,&hash);e!=nil{
  http.Error(w,"Bestätigung nicht verfügbar",503);return
 }
 if !validPassword(hash,input.Password){s.audit(r.Context(),sess.id,"stepup_password_failed");http.Error(w,"Bestätigung fehlgeschlagen",401);return}
 token,e:=r.Cookie(adminCookie)
 if e!=nil{http.Error(w,"Sitzung abgelaufen",401);return}
 tokenHash:=digest(token.Value)
 challenge,e:=randomHex(32);if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 code,e:=newCode();if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 mac,e:=otpMAC(challenge,code);if e!=nil{http.Error(w,"Bestätigung nicht konfiguriert",503);return}
 tx,e:=db.BeginTx(r.Context(),nil);if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 defer tx.Rollback()
 var sessionKey string
 e=tx.QueryRowContext(r.Context(),"SELECT token_hash FROM admin_sessions WHERE token_hash=? FOR UPDATE",tokenHash).Scan(&sessionKey)
 if adminSessionDatabaseFailure(e){http.Error(w,"Admin-Datenbank derzeit nicht verfügbar",503);return}
 if e!=nil{http.Error(w,"Sitzung abgelaufen",401);return}
 if _,e=tx.ExecContext(r.Context(),"DELETE FROM admin_stepup_challenges WHERE session_hash=?",tokenHash);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),"DELETE FROM admin_stepup_grants WHERE session_hash=?",tokenHash);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),"INSERT INTO admin_stepup_challenges(id,session_hash,code_mac,expires_at) VALUES (?,?,?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 5 MINUTE))",challenge,tokenHash,mac);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if e=tx.Commit();e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if e=s.mailCode(email,code);e!=nil{
  _,_=db.ExecContext(r.Context(),"DELETE FROM admin_stepup_challenges WHERE id=?",challenge)
  s.audit(r.Context(),sess.id,"stepup_mail_failed")
  http.Error(w,"Bestätigungsmail nicht verfügbar",503);return
 }
 s.audit(r.Context(),sess.id,"stepup_code_sent")
 writeJSON(w,map[string]string{"status":"code_sent","challenge":challenge})
}
func (s *server) verifyStepUp(w http.ResponseWriter,r *http.Request,sess adminSession){
 var input stepUpConfirm
 if readBody(r,&input)!=nil||len(input.Challenge)!=64||len(input.Code)!=8{http.Error(w,"Ungültiger Code",400);return}
 for _,v:=range input.Code{if v<'0'||v>'9'{http.Error(w,"Ungültiger Code",400);return}}
 allowed,e:=s.limit(r.Context(),"stepup-otp-ip:"+clientIP(r),20,true)
 if adminRateLimitRejected(w,e,allowed,"Zu viele Versuche"){return}
 cookie,e:=r.Cookie(adminCookie);if e!=nil{http.Error(w,"Sitzung abgelaufen",401);return}
 tokenHash:=digest(cookie.Value)
 db:=s.adminDB()
 tx,e:=db.BeginTx(r.Context(),nil);if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 defer tx.Rollback()
 var mac string
 var attempts int
 e=tx.QueryRowContext(r.Context(),"SELECT code_mac,attempts FROM admin_stepup_challenges WHERE id=? AND session_hash=? AND expires_at>UTC_TIMESTAMP(6) FOR UPDATE",input.Challenge,tokenHash).Scan(&mac,&attempts)
 if adminSessionDatabaseFailure(e){http.Error(w,"Admin-Datenbank derzeit nicht verfügbar",503);return}
 if e!=nil||attempts>=5{http.Error(w,"Code ungültig oder abgelaufen",401);return}
 received,e:=otpMAC(input.Challenge,input.Code)
 if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if subtle.ConstantTimeCompare([]byte(mac),[]byte(received))!=1{
  if _,e=tx.ExecContext(r.Context(),"UPDATE admin_stepup_challenges SET attempts=attempts+1 WHERE id=?",input.Challenge);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
  if e=tx.Commit();e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
  s.audit(r.Context(),sess.id,"stepup_otp_failed")
  http.Error(w,"Code ungültig oder abgelaufen",401);return
 }
 if _,e=tx.ExecContext(r.Context(),"DELETE FROM admin_stepup_challenges WHERE id=?",input.Challenge);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),"INSERT INTO admin_stepup_grants(session_hash,expires_at) VALUES (?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 5 MINUTE)) ON DUPLICATE KEY UPDATE expires_at=VALUES(expires_at)",tokenHash);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if e=tx.Commit();e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 s.audit(r.Context(),sess.id,"stepup_confirmed")
 writeJSON(w,map[string]string{"status":"confirmed"})
}
func (s *server) listAdminSessions(w http.ResponseWriter,r *http.Request,sess adminSession){
 c,e:=r.Cookie(adminCookie);if e!=nil{http.Error(w,"Nicht angemeldet",401);return}
 current:=digest(c.Value)
 rows,e:=s.adminDB().QueryContext(r.Context(),"SELECT token_hash,created_at,seen_at,expires_at FROM admin_sessions WHERE admin_id=? ORDER BY created_at DESC LIMIT 50",sess.id)
 if e!=nil{http.Error(w,"Sitzungen nicht verfügbar",503);return}
 defer rows.Close()
 type item struct{Current bool `json:"current"`; Created time.Time `json:"created"`; Seen time.Time `json:"seen"`; Expires time.Time `json:"expires"`}
 result:=[]item{}
 for rows.Next(){
  var key string
  var val item
  if e=rows.Scan(&key,&val.Created,&val.Seen,&val.Expires);e!=nil{http.Error(w,"Sitzungen nicht verfügbar",503);return}
  val.Current=subtle.ConstantTimeCompare([]byte(current),[]byte(key))==1
  result=append(result,val)
 }
 if e=rows.Err();e!=nil{http.Error(w,"Sitzungen nicht verfügbar",503);return}
 writeJSON(w,map[string]any{"sessions":result})
}
func (s *server) revokeOtherSessions(w http.ResponseWriter,r *http.Request,sess adminSession){
 cookie,e:=r.Cookie(adminCookie);if e!=nil{http.Error(w,"Nicht angemeldet",401);return}
 key:=digest(cookie.Value)
 db:=s.adminDB()
 tx,e:=db.BeginTx(r.Context(),nil);if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 defer tx.Rollback()
 var until time.Time
 e=tx.QueryRowContext(r.Context(),"SELECT expires_at FROM admin_stepup_grants WHERE session_hash=? AND expires_at>UTC_TIMESTAMP(6) FOR UPDATE",key).Scan(&until)
 if errors.Is(e,sql.ErrNoRows){http.Error(w,"Erneute Passwort- und E-Mail-Bestätigung erforderlich",403);return}
 if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),"DELETE FROM admin_stepup_grants WHERE session_hash=?",key);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 result,e:=tx.ExecContext(r.Context(),"DELETE FROM admin_sessions WHERE admin_id=? AND token_hash<>?",sess.id,key)
 if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 count,e:=result.RowsAffected();if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if e=tx.Commit();e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 s.audit(r.Context(),sess.id,"other_sessions_revoked")
 var email string
 notified:=false
 if db.QueryRowContext(r.Context(),"SELECT email FROM admin_accounts WHERE id=?",sess.id).Scan(&email)==nil {
  if s.mailCode(email,"NOTICE-SESSIONS")==nil{notified=true}else{s.audit(r.Context(),sess.id,"session_revoke_notice_failed")}
 }
 writeJSON(w,map[string]any{"status":"revoked","other_sessions":count,"notice_sent":notified})
}

type passwordChange struct{ Password string `json:"password"` }
func (s *server) changeAdminPassword(w http.ResponseWriter,r *http.Request,sess adminSession){
 var input passwordChange
 if readBody(r,&input)!=nil {http.Error(w,"Ungültige Anfrage",400);return}
 if len(input.Password)<12 || len(input.Password)>1024 {http.Error(w,"Neues Passwort muss mindestens 12 Bytes enthalten",400);return}
 cookie,e:=r.Cookie(adminCookie);if e!=nil{http.Error(w,"Nicht angemeldet",401);return}
 key:=digest(cookie.Value)
 tx,e:=s.adminDB().BeginTx(r.Context(),nil);if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 defer tx.Rollback()
 // Lock sensitive one-time grant and account until mutation commits.
 var expires time.Time
 e=tx.QueryRowContext(r.Context(),"SELECT expires_at FROM admin_stepup_grants WHERE session_hash=? AND expires_at>UTC_TIMESTAMP(6) FOR UPDATE",key).Scan(&expires)
 if errors.Is(e,sql.ErrNoRows){http.Error(w,"Erneute Passwort- und E-Mail-Bestätigung erforderlich",403);return}
 if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 var oldHash,email string
 e=tx.QueryRowContext(r.Context(),"SELECT password_hash,email FROM admin_accounts WHERE id=? AND active=TRUE FOR UPDATE",sess.id).Scan(&oldHash,&email)
 if e!=nil{http.Error(w,"Konto nicht verfügbar",503);return}
 if validPassword(oldHash,input.Password){http.Error(w,"Neues Passwort muss vom bisherigen Passwort abweichen",400);return}
 newHash,e:=makePassword(input.Password)
 if e!=nil{http.Error(w,"Ungültiges Passwort",400);return}
 if _,e=tx.ExecContext(r.Context(),"UPDATE admin_accounts SET password_hash=? WHERE id=?",newHash,sess.id);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),"DELETE FROM admin_sessions WHERE admin_id=?",sess.id);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),"DELETE FROM otp_challenges WHERE admin_id=?",sess.id);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),"DELETE FROM admin_passkey_ceremonies WHERE admin_id=?",sess.id);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),"INSERT INTO security_audit(admin_id,event_type,at) VALUES (?,'admin_password_changed',UTC_TIMESTAMP(6))",sess.id);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if e=tx.Commit();e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 notified:=s.mailCode(email,"NOTICE-PASSWORD")==nil
 if !notified{s.audit(r.Context(),sess.id,"password_change_notice_failed")}
 http.SetCookie(w,&http.Cookie{Name:adminCookie,Path:"/",Secure:true,HttpOnly:true,SameSite:http.SameSiteStrictMode,MaxAge:-1})
 writeJSON(w,map[string]any{"status":"password_changed","sessions_revoked":true,"notice_sent":notified})
}
