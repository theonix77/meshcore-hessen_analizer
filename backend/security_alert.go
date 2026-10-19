package main

import (
 "context"
 "database/sql"
 "errors"
 "net/http"
 "time"
)

// Alert globally at most once per UTC hour; incoming user identifiers never enter the mail.
func (s *server) notifyLoginRateLimit(ctx context.Context) {
 db:=s.adminDB()
 if db==nil{return}
 key:="login-"+time.Now().UTC().Format("2006010215")
 result,err:=db.ExecContext(ctx,
  "INSERT IGNORE INTO security_alert_delivery(alert_key,created_at,status) VALUES (?,UTC_TIMESTAMP(6),'pending')",key)
 if err!=nil{s.audit(ctx,nil,"security_alert_storage_failed");return}
 claimed,err:=result.RowsAffected()
 if err!=nil||claimed!=1{return}
 // A completed password+email-code login verifies the alarm mailbox.
 var email string
 err=db.QueryRowContext(ctx,`SELECT a.email FROM admin_accounts a
  WHERE a.active=TRUE AND a.role='admin'
  AND EXISTS (SELECT 1 FROM security_audit q
   WHERE q.admin_id=a.id AND q.event_type='login_success')
  ORDER BY a.id ASC LIMIT 1`).Scan(&email)
 status:="pending"
 auditEvent:=""
 switch {
 case errors.Is(err,sql.ErrNoRows):
  status,auditEvent="no_recipient","security_alert_no_recipient"
 case err!=nil:
  status,auditEvent="failed","security_alert_query_failed"
 case s.mailCode(email,"ALERT-LOGIN")!=nil:
  status,auditEvent="failed","security_alert_delivery_failed"
 default:
  status,auditEvent="sent","security_alert_sent"
 }
 _,_=db.ExecContext(ctx,"UPDATE security_alert_delivery SET status=? WHERE alert_key=?",status,key)
 s.audit(ctx,nil,auditEvent)
}

func (s *server) registerSecurityAlertRoutes(mux *http.ServeMux) {
 mux.HandleFunc("GET /api/admin/security-alerts",s.protected(func(w http.ResponseWriter,r *http.Request,_ adminSession){
  rows,err:=s.adminDB().QueryContext(r.Context(),
   "SELECT created_at,status FROM security_alert_delivery ORDER BY created_at DESC LIMIT 25")
  if err!=nil{http.Error(w,"Sicherheitsalarme nicht verfügbar",503);return}
  defer rows.Close()
  type alert struct{At time.Time `json:"at"`; Status string `json:"status"`}
  list:=[]alert{}
  for rows.Next(){
   var v alert
   if err=rows.Scan(&v.At,&v.Status);err!=nil{http.Error(w,"Sicherheitsalarme nicht verfügbar",503);return}
   list=append(list,v)
  }
  if rows.Err()!=nil{http.Error(w,"Sicherheitsalarme nicht verfügbar",503);return}
  writeJSON(w,map[string]any{"alerts":list})
 },false))
}
