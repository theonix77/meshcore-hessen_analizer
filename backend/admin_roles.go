package main

import (
 "database/sql"
 "errors"
 "fmt"
 "net/http"
 "time"
)

type roleChangeInput struct{
 Email string `json:"email"`
 Role string `json:"role"`
}

func (s *server) registerRoleRoutes(mux *http.ServeMux){
 mux.HandleFunc("POST /api/admin/accounts/role",s.protected(s.changeAccountRole,true))
}

func (s *server) changeAccountRole(w http.ResponseWriter,r *http.Request,sess adminSession){
 var input roleChangeInput
 if readBody(r,&input)!=nil || !changeableRole(input.Role) {
  http.Error(w,"Ungültige Rolle",400);return
 }
 email,valid:=invitationEmail(input.Email)
 if !valid {http.Error(w,"Ungültige Adresse",400);return}
 allowed,err:=s.limit(r.Context(),fmt.Sprintf("admin-role-change:%d",sess.id),6,true)
 if adminRateLimitRejected(w,err,allowed,"Änderungslimit erreicht"){return}
 cookie,err:=r.Cookie(adminCookie)
 if err!=nil{http.Error(w,"Sitzung abgelaufen",401);return}
 sessionHash:=digest(cookie.Value)
 db:=s.adminDB()
 tx,err:=db.BeginTx(r.Context(),nil)
 if err!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 defer tx.Rollback()

 // Consume exactly one recent, session-bound password + email re-verification.
 // Hold the grant row lock throughout the entire role change.
 var expires time.Time
 err=tx.QueryRowContext(r.Context(),
  "SELECT expires_at FROM admin_stepup_grants WHERE session_hash=? AND expires_at>UTC_TIMESTAMP(6) FOR UPDATE",
  sessionHash).Scan(&expires)
 if errors.Is(err,sql.ErrNoRows){http.Error(w,"Erneute Passwort- und E-Mail-Bestätigung erforderlich",403);return}
 if err!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}

 // Fixed lock order serializes concurrent role changes and prevents
 // two administrators from removing the last active administrator.
 rows,err:=tx.QueryContext(r.Context(),
  "SELECT id,email,role,active FROM admin_accounts ORDER BY id FOR UPDATE")
 if err!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 var targetID uint64
 var targetRole string
 targetFound:=false
 activeAdminCount:=0
 for rows.Next(){
  var id uint64
  var addr,role string
  var active bool
  if err=rows.Scan(&id,&addr,&role,&active);err!=nil{break}
  if active && role=="admin"{activeAdminCount++}
  if addr==email {targetID=id;targetRole=role;targetFound=true}
 }
 if err==nil{err=rows.Err()}
 _=rows.Close()
 if err!=nil{http.Error(w,"Konten konnten nicht geprüft werden",503);return}
 if !targetFound{http.Error(w,"Konto nicht gefunden",404);return}
 if targetID==sess.id{http.Error(w,"Eigene Rolle kann nicht geändert werden",403);return}
 if targetRole==input.Role{http.Error(w,"Die Rolle ist bereits zugewiesen",409);return}
 if targetRole=="admin" && input.Role!="admin" && activeAdminCount<=1{
  http.Error(w,"Letzter aktiver Administrator darf nicht herabgestuft werden",403);return
 }
 // The actor's privileges are evaluated afresh inside the transaction
 // to reject a concurrent downgrade of the requesting session.
 var actorRole string
 var actorActive bool
 err=tx.QueryRowContext(r.Context(),
  "SELECT role,active FROM admin_accounts WHERE id=?",sess.id).Scan(&actorRole,&actorActive)
 if adminSessionDatabaseFailure(err){http.Error(w,"Admin-Datenbank derzeit nicht verfügbar",503);return}
 if err!=nil || !actorActive || actorRole!="admin" {
  http.Error(w,"Administrationsberechtigung nicht mehr vorhanden",403);return
 }
 if _,err=tx.ExecContext(r.Context(),
  "DELETE FROM admin_stepup_grants WHERE session_hash=?",sessionHash);err!=nil{
  http.Error(w,"Dienst nicht verfügbar",503);return
 }
 if _,err=tx.ExecContext(r.Context(),
  "UPDATE admin_accounts SET role=? WHERE id=?",input.Role,targetID);err!=nil{
  http.Error(w,"Dienst nicht verfügbar",503);return
 }
 if _,err=tx.ExecContext(r.Context(),
  "DELETE FROM admin_sessions WHERE admin_id=?",targetID);err!=nil{
  http.Error(w,"Dienst nicht verfügbar",503);return
 }
 if _,err=tx.ExecContext(r.Context(),
  "DELETE FROM otp_challenges WHERE admin_id=?",targetID);err!=nil{
  http.Error(w,"Dienst nicht verfügbar",503);return
 }
 if _,err=tx.ExecContext(r.Context(),
  "DELETE FROM admin_passkey_ceremonies WHERE admin_id=?",targetID);err!=nil{
  http.Error(w,"Dienst nicht verfügbar",503);return
 }
 if _,err=tx.ExecContext(r.Context(),
  "INSERT INTO security_audit(admin_id,event_type,at) VALUES (?,'admin_role_changed',UTC_TIMESTAMP(6))",sess.id);err!=nil{
  http.Error(w,"Dienst nicht verfügbar",503);return
 }
 if err=tx.Commit();err!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 notified:=s.mailCode(email,"NOTICE-ROLE-CHANGED")==nil
 if !notified{s.audit(r.Context(),sess.id,"admin_role_notice_failed")}
 writeJSON(w,map[string]any{"status":"updated","role":input.Role,"sessions_revoked":true,"notice_sent":notified})
}
