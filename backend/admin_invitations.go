package main

import (
 "crypto/subtle"
 "database/sql"
 "errors"
 "net/http"
 "net/mail"
 "encoding/hex"
 "strconv"
 "strings"
 "time"
)

type inviteRequest struct {Email string `json:"email"`}
type inviteActivation struct {
 Challenge string `json:"challenge"`
 Code string `json:"code"`
 Password string `json:"password"`
}
func invitationEmail(raw string)(string,bool){
 if strings.ContainsAny(raw,"\r\n"){return "",false}
 address:=strings.ToLower(strings.TrimSpace(raw))
 if len(address)<5||len(address)>254{return "",false}
 parsed,e:=mail.ParseAddress(address)
 return address,e==nil&&parsed.Address==address
}
func (s *server) registerInviteRoutes(mux *http.ServeMux){
 mux.HandleFunc("POST /api/admin/accounts/invite",s.protected(s.inviteAdmin,true))
 mux.HandleFunc("POST /api/admin/accounts/activate",s.activateInvite)
 mux.HandleFunc("GET /api/admin/invitations",s.protected(s.listInvites,false))
 mux.HandleFunc("POST /api/admin/invitations/revoke",s.protected(s.revokeInvitation,true))
}
func (s *server) listInvites(w http.ResponseWriter,r *http.Request,_ adminSession){
 rows,e:=s.adminDB().QueryContext(r.Context(),"SELECT email,expires_at FROM admin_invitations WHERE expires_at>UTC_TIMESTAMP(6) ORDER BY created_at DESC LIMIT 100")
 if e!=nil{http.Error(w,"Einladungen nicht verfügbar",503);return}
 defer rows.Close()
 type invitation struct {Email string `json:"email"`; Expires time.Time `json:"expires"`}
 out:=[]invitation{}
 for rows.Next(){
  var v invitation
  if e=rows.Scan(&v.Email,&v.Expires);e!=nil{http.Error(w,"Einladungen nicht verfügbar",503);return}
  out=append(out,v)
 }
 if e=rows.Err();e!=nil{http.Error(w,"Einladungen nicht verfügbar",503);return}
 writeJSON(w,map[string]any{"invitations":out})
}
func (s *server) inviteAdmin(w http.ResponseWriter,r *http.Request,sess adminSession){
 var input inviteRequest
 if readBody(r,&input)!=nil{http.Error(w,"Ungültige Anfrage",400);return}
 email,valid:=invitationEmail(input.Email)
 if !valid{http.Error(w,"Ungültige E-Mail-Adresse",400);return}
 allowed,e:=s.limit(r.Context(),"admin-invite:"+stringID(sess.id),3,true)
 if adminRateLimitRejected(w,e,allowed,"Einladungslimit erreicht"){return}
 var existing int
 db:=s.adminDB()
 if e=db.QueryRowContext(r.Context(),"SELECT COUNT(*) FROM admin_accounts WHERE email=?",email).Scan(&existing);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if existing>0{http.Error(w,"Für diese Adresse besteht bereits ein Administratorkonto",409);return}
 cookie,e:=r.Cookie(adminCookie)
 if e!=nil{http.Error(w,"Nicht angemeldet",401);return}
 key:=digest(cookie.Value)
 id,e:=randomHex(32);if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 otp,e:=newCode();if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 mac,e:=otpMAC(id,otp);if e!=nil{http.Error(w,"Einmalcode nicht konfiguriert",503);return}
 tx,e:=db.BeginTx(r.Context(),nil);if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 defer tx.Rollback()
 var grant time.Time
 e=tx.QueryRowContext(r.Context(),"SELECT expires_at FROM admin_stepup_grants WHERE session_hash=? AND expires_at>UTC_TIMESTAMP(6) FOR UPDATE",key).Scan(&grant)
 if errors.Is(e,sql.ErrNoRows){http.Error(w,"Erneute Passwort- und E-Mail-Bestätigung erforderlich",403);return}
 if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),"DELETE FROM admin_stepup_grants WHERE session_hash=?",key);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),
  "INSERT INTO admin_invitations(id,email,code_mac,invited_by,expires_at) VALUES (?,?,?,?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 10 MINUTE)) ON DUPLICATE KEY UPDATE id=VALUES(id),code_mac=VALUES(code_mac),invited_by=VALUES(invited_by),attempts=0,expires_at=VALUES(expires_at)",
  id,email,mac,sess.id);e!=nil{http.Error(w,"Einladung nicht möglich",503);return}
 if _,e=tx.ExecContext(r.Context(),"INSERT INTO security_audit(admin_id,event_type,at) VALUES (?,'admin_invitation_created',UTC_TIMESTAMP(6))",sess.id);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if e=tx.Commit();e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if e=s.mailCode(email,"INVITE-"+id+"-"+otp);e!=nil {
  _,_=db.ExecContext(r.Context(),"DELETE FROM admin_invitations WHERE id=?",id)
  s.audit(r.Context(),sess.id,"admin_invitation_mail_failed")
  http.Error(w,"Einladung konnte nicht per E-Mail verschickt werden",503);return
 }
 s.audit(r.Context(),sess.id,"admin_invitation_sent")
 writeJSON(w,map[string]string{"status":"invited"})
}
func stringID(id uint64) string {return strconv.FormatUint(id,10)}
func (s *server) activateInvite(w http.ResponseWriter,r *http.Request){
 var input inviteActivation
 if readBody(r,&input)!=nil||len(input.Challenge)!=64||len(input.Code)!=8||len(input.Password)<12||len(input.Password)>1024{
  http.Error(w,"Ungültige Einladungsdaten",400);return
 }
 if _,e:=hex.DecodeString(input.Challenge);e!=nil{http.Error(w,"Ungültige Einladung",400);return}
 for _,c:=range input.Code{if c<'0'||c>'9'{http.Error(w,"Ungültiger Code",400);return}}
 allowed,e:=s.limit(r.Context(),"admin-activate-ip:"+clientIP(r),20,true)
 if adminRateLimitRejected(w,e,allowed,"Zu viele Aktivierungsversuche"){return}
 db:=s.adminDB()
 tx,e:=db.BeginTx(r.Context(),nil);if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 defer tx.Rollback()
 var email,mac string
 var attempts int
 e=tx.QueryRowContext(r.Context(),
  "SELECT email,code_mac,attempts FROM admin_invitations WHERE id=? AND expires_at>UTC_TIMESTAMP(6) FOR UPDATE",input.Challenge).Scan(&email,&mac,&attempts)
 if adminSessionDatabaseFailure(e){http.Error(w,"Admin-Datenbank derzeit nicht verfügbar",503);return}
 if e!=nil||attempts>=5{http.Error(w,"Einladung ungültig oder abgelaufen",401);return}
 received,e:=otpMAC(input.Challenge,input.Code);if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if subtle.ConstantTimeCompare([]byte(mac),[]byte(received))!=1{
  if _,e=tx.ExecContext(r.Context(),"UPDATE admin_invitations SET attempts=attempts+1 WHERE id=?",input.Challenge);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
  if e=tx.Commit();e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
  http.Error(w,"Einladung ungültig oder abgelaufen",401);return
 }
 hash,e:=makePassword(input.Password);if e!=nil{http.Error(w,"Ungültiges Passwort",400);return}
 result,e:=tx.ExecContext(r.Context(),"INSERT INTO admin_accounts(email,password_hash,role,active) VALUES (?,?,'admin',TRUE)",email,hash)
 if e!=nil{http.Error(w,"Konto kann nicht aktiviert werden",409);return}
 accountID,e:=result.LastInsertId();if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),"DELETE FROM admin_invitations WHERE id=?",input.Challenge);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),"INSERT INTO security_audit(admin_id,event_type,at) VALUES (?,'admin_invitation_accepted',UTC_TIMESTAMP(6))",accountID);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if e=tx.Commit();e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 writeJSON(w,map[string]string{"status":"activated","message":"Konto aktiviert; bitte mit Passwort und E-Mail-Code anmelden."})
}

func (s *server) revokeInvitation(w http.ResponseWriter,r *http.Request,sess adminSession){
 var input inviteRequest
 if readBody(r,&input)!=nil{http.Error(w,"Ungültige Anfrage",400);return}
 email,ok:=invitationEmail(input.Email)
 if !ok{http.Error(w,"Ungültige E-Mail-Adresse",400);return}
 allowed,e:=s.limit(r.Context(),"admin-invite-revoke:"+stringID(sess.id),6,true)
 if adminRateLimitRejected(w,e,allowed,"Anfragelimit erreicht"){return}
 cookie,e:=r.Cookie(adminCookie)
 if e!=nil{http.Error(w,"Sitzung abgelaufen",401);return}
 tokenHash:=digest(cookie.Value)
 tx,e:=s.adminDB().BeginTx(r.Context(),nil)
 if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 defer tx.Rollback()
 var grant time.Time
 e=tx.QueryRowContext(r.Context(),"SELECT expires_at FROM admin_stepup_grants WHERE session_hash=? AND expires_at>UTC_TIMESTAMP(6) FOR UPDATE",tokenHash).Scan(&grant)
 if errors.Is(e,sql.ErrNoRows){http.Error(w,"Erneute Passwort- und E-Mail-Bestätigung erforderlich",403);return}
 if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 var inviteID string
 e=tx.QueryRowContext(r.Context(),"SELECT id FROM admin_invitations WHERE email=? AND expires_at>UTC_TIMESTAMP(6) FOR UPDATE",email).Scan(&inviteID)
 if errors.Is(e,sql.ErrNoRows){http.Error(w,"Keine aktive Einladung gefunden",404);return}
 if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 var actorRole string
 var actorActive bool
 e=tx.QueryRowContext(r.Context(),"SELECT role,active FROM admin_accounts WHERE id=?",sess.id).Scan(&actorRole,&actorActive)
 if adminSessionDatabaseFailure(e){http.Error(w,"Admin-Datenbank derzeit nicht verfügbar",503);return}
 if e!=nil||actorRole!="admin"||!actorActive{http.Error(w,"Keine Administrationsberechtigung",403);return}
 if _,e=tx.ExecContext(r.Context(),"DELETE FROM admin_stepup_grants WHERE session_hash=?",tokenHash);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),"DELETE FROM admin_invitations WHERE id=?",inviteID);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),"INSERT INTO security_audit(admin_id,event_type,at) VALUES (?,'admin_invitation_revoked',UTC_TIMESTAMP(6))",sess.id);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if e=tx.Commit();e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 sent:=s.mailCode(email,"NOTICE-INVITATION-REVOKED")==nil
 if !sent{s.audit(r.Context(),sess.id,"admin_invitation_revoke_notice_failed")}
 writeJSON(w,map[string]any{"status":"revoked","notice_sent":sent})
}
