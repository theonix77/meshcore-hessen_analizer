package main

import (
 "database/sql"
 "errors"
 "fmt"
 "net/http"
 "time"
)

type accountStateInput struct {
 Email string `json:"email"`
 Active bool `json:"active"`
}
func (s *server) registerAccountStateRoutes(mux *http.ServeMux) {
 mux.HandleFunc("POST /api/admin/accounts/status",s.protected(s.changeAccountState,true))
}
func (s *server) changeAccountState(w http.ResponseWriter,r *http.Request,sess adminSession){
 var input accountStateInput
 if readBody(r,&input)!=nil {http.Error(w,"Ungültige Anfrage",400);return}
 email,valid:=invitationEmail(input.Email)
 if !valid{http.Error(w,"Ungültige E-Mail-Adresse",400);return}
 allowed,e:=s.limit(r.Context(),fmt.Sprintf("admin-state:%d",sess.id),6,true)
 if adminRateLimitRejected(w,e,allowed,"Änderungslimit erreicht"){return}
 cookie,e:=r.Cookie(adminCookie)
 if e!=nil{http.Error(w,"Nicht angemeldet",401);return}
 key:=digest(cookie.Value)
 db:=s.adminDB()
 tx,e:=db.BeginTx(r.Context(),nil)
 if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 defer tx.Rollback()
 var grant time.Time
 e=tx.QueryRowContext(r.Context(),"SELECT expires_at FROM admin_stepup_grants WHERE session_hash=? AND expires_at>UTC_TIMESTAMP(6) FOR UPDATE",key).Scan(&grant)
 if errors.Is(e,sql.ErrNoRows){http.Error(w,"Erneute Passwort- und E-Mail-Bestätigung erforderlich",403);return}
 if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 // Lock all administrators so concurrent disable operations cannot remove the last active one.
 rows,e:=tx.QueryContext(r.Context(),"SELECT id,email,role,active FROM admin_accounts ORDER BY id FOR UPDATE")
 if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 activeCount:=0
 var targetID uint64
 targetFound:=false
 currentActive:=false
 targetRole:=""
 for rows.Next(){
  var id uint64
  var addr,role string
  var active bool
  if e=rows.Scan(&id,&addr,&role,&active);e!=nil{break}
  if active&&role=="admin"{activeCount++}
  if addr==email{targetID=id;targetRole=role;currentActive=active;targetFound=true}
 }
 if e==nil{e=rows.Err()}
 rows.Close()
 if e!=nil{http.Error(w,"Kontoabfrage fehlgeschlagen",503);return}
 if !targetFound{http.Error(w,"Konto nicht vorhanden",404);return}
 if targetID==sess.id{http.Error(w,"Eigenes Administratorkonto kann hier nicht geändert werden",403);return}
 if currentActive==input.Active{http.Error(w,"Kontostatus ist bereits gesetzt",409);return}
 if !input.Active&&targetRole=="admin"&&activeCount<=1{http.Error(w,"Letzter Administrator darf nicht deaktiviert werden",403);return}
 var actorRole string
 var actorActive bool
 e=tx.QueryRowContext(r.Context(),"SELECT role,active FROM admin_accounts WHERE id=?",sess.id).Scan(&actorRole,&actorActive)
 if adminSessionDatabaseFailure(e){http.Error(w,"Admin-Datenbank derzeit nicht verfügbar",503);return}
 if e!=nil||!actorActive||actorRole!="admin"{
  http.Error(w,"Administrationsberechtigung nicht mehr vorhanden",403);return
 }
 if _,e=tx.ExecContext(r.Context(),"DELETE FROM admin_stepup_grants WHERE session_hash=?",key);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),"UPDATE admin_accounts SET active=? WHERE id=?",input.Active,targetID);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if !input.Active{
  if _,e=tx.ExecContext(r.Context(),"DELETE FROM admin_sessions WHERE admin_id=?",targetID);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
  if _,e=tx.ExecContext(r.Context(),"DELETE FROM otp_challenges WHERE admin_id=?",targetID);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
  if _,e=tx.ExecContext(r.Context(),"DELETE FROM admin_passkey_ceremonies WHERE admin_id=?",targetID);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 }
 event:="admin_account_disabled"
 notice:="NOTICE-ACCOUNT-DISABLED"
 if input.Active{event="admin_account_enabled";notice="NOTICE-ACCOUNT-ENABLED"}
 if _,e=tx.ExecContext(r.Context(),"INSERT INTO security_audit(admin_id,event_type,at) VALUES (?,?,UTC_TIMESTAMP(6))",sess.id,event);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if e=tx.Commit();e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 sent:=s.mailCode(email,notice)==nil
 if !sent{s.audit(r.Context(),sess.id,"account_status_notice_failed")}
 writeJSON(w,map[string]any{"status":"updated","active":input.Active,"notice_sent":sent})
}
