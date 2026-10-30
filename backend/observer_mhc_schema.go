package main

import (
 "context"
 "database/sql"
 "fmt"
)

// CREATE TABLE IF NOT EXISTS is repeatable after a crash, but not proof that
// a pre-existing table matches the application's security-critical schema.
// This check deliberately runs BEFORE schema_version(20) is committed.
func validateMHCBaseTables(ctx context.Context,db *sql.DB)error{
 required:=map[string][]string{
  "observer_mhc_sessions":{
   "id","public_id","label","expected_observers",
   "starts_at","ends_at","created_by","created_at",
  },
  "observer_mhc_receipts":{
   "id","session_id","observation_id","packet_content_hash","matched_at",
  },
 }
 for table,columns:=range required{
  for _,column:=range columns{
   var count int
   err:=db.QueryRowContext(ctx,`SELECT COUNT(*)
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND COLUMN_NAME=?`,table,column).Scan(&count)
   if err!=nil{return err}
   if count!=1{return fmt.Errorf("unvollständige MHC-Tabelle %s: Spalte %s fehlt",table,column)}
  }
 }
 for _,fk:=range []struct{table,name,parent string}{
  {"observer_mhc_sessions","fk_mhc_sessions_admin","admin_accounts"},
  {"observer_mhc_receipts","fk_mhc_receipts_session","observer_mhc_sessions"},
  {"observer_mhc_receipts","fk_mhc_receipts_observation","observer_observations"},
 }{
  var count int
  err:=db.QueryRowContext(ctx,`SELECT COUNT(*)
   FROM information_schema.KEY_COLUMN_USAGE
   WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME=? AND CONSTRAINT_NAME=?
   AND REFERENCED_TABLE_NAME=?`,fk.table,fk.name,fk.parent).Scan(&count)
  if err!=nil{return err}
  if count!=1{
   return fmt.Errorf("unvollständige MHC-Tabelle %s: Fremdschlüssel %s fehlt",fk.table,fk.name)
  }
 }
 return nil
}
