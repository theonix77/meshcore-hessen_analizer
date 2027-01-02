package main

import (
 "context"
 "database/sql"
 "errors"
 "fmt"
)

// Only invoked by the operator CLI, never by public HTTP. The mailbox is not
// changed and the subsequent login still requires a valid email OTP.
func recoverAdminAccount(ctx context.Context, db *sql.DB, rawEmail, newPassword string, confirmed bool) error {
 return recoverAdminAccountWithPasskeys(ctx,db,rawEmail,newPassword,confirmed,false)
}

func recoverAdminAccountWithPasskeys(ctx context.Context, db *sql.DB, rawEmail, newPassword string, confirmed, resetPasskeys bool) error {
 if !confirmed{return errors.New("ausdrueckliche Offline-Recovery-Bestaetigung fehlt")}
 email,ok:=invitationEmail(rawEmail)
 if !ok{return errors.New("ungueltige Admin-E-Mail-Adresse")}
 if newPassword==""{return errors.New("ADMIN_RECOVERY_NEW_PASSWORD fehlt")}
 if len(newPassword)<12||len(newPassword)>1024{return errors.New("neues Passwort muss 12 bis 1024 Bytes lang sein")}
 tx,err:=db.BeginTx(ctx,nil)
 if err!=nil{return fmt.Errorf("Recovery-Transaktion: %w",err)}
 defer tx.Rollback()
 var id uint64
 var previous string
 err=tx.QueryRowContext(ctx,"SELECT id,password_hash FROM admin_accounts WHERE email=? AND active=TRUE FOR UPDATE",email).Scan(&id,&previous)
 if err!=nil{
  if errors.Is(err,sql.ErrNoRows){return errors.New("aktives Administratorkonto nicht gefunden")}
  return fmt.Errorf("Konto konnte nicht gelesen werden: %w",err)
 }
 if validPassword(previous,newPassword){return errors.New("bisheriges Passwort darf nicht wiederverwendet werden")}
 hash,err:=makePassword(newPassword)
 if err!=nil{return err}
 result,err:=tx.ExecContext(ctx,"UPDATE admin_accounts SET password_hash=? WHERE id=? AND active=TRUE",hash,id)
 if err!=nil{return fmt.Errorf("Passwort wurde nicht aktualisiert: %w",err)}
 n,err:=result.RowsAffected()
 if err!=nil||n!=1{return errors.New("Passwortaktualisierung nicht bestaetigt")}
 // Invalidate linked challenges before sessions, which could cascade-delete them.
 for _,q:=range []string{
  "DELETE FROM admin_email_changes WHERE admin_id=?",
  "DELETE FROM admin_sessions WHERE admin_id=?",
  "DELETE FROM otp_challenges WHERE admin_id=?",
  "DELETE FROM admin_passkey_ceremonies WHERE admin_id=?",
  "DELETE FROM admin_invitations WHERE invited_by=?",
 }{
  if _,err=tx.ExecContext(ctx,q,id);err!=nil{return fmt.Errorf("Recovery-Invalidierung: %w",err)}
 }
 if _,err=tx.ExecContext(ctx,
  "INSERT INTO security_audit(admin_id,event_type,at) VALUES (?,'admin_offline_password_recovery',UTC_TIMESTAMP(6))",id);err!=nil{
  return fmt.Errorf("Recovery-Audit: %w",err)
 }
 if resetPasskeys {
  if _,err=tx.ExecContext(ctx,"DELETE FROM admin_passkeys WHERE admin_id=?",id);err!=nil{return err}
  if err=auditTx(ctx,tx,id,"admin_offline_passkey_reset");err!=nil{return err}
 }
 return tx.Commit()
}
