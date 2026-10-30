package main

import (
 "context"
 "database/sql"
 "errors"
 "fmt"
 "strings"
)

// Observer migrations have schema_version markers committed separately from
// MariaDB's implicit DDL commits. If the process crashes after ALTER TABLE
// but before its marker, resume only if all columns and indexes were applied.
// Partial/mismatching schemas fail closed: never record an incomplete version.
type migrationColumn struct{
 table, name, columnType, nullable string
}
type migrationIndex struct{
 table, name, columns string
}
type observerMigrationShape struct{
 columns []migrationColumn
 indexes []migrationIndex
}
func observerMigrationExpected(version int)(observerMigrationShape,bool){
 switch version{
 case 18:
  return observerMigrationShape{
   columns:[]migrationColumn{{"observer_observations","packet_content_hash","binary(32)","YES"}},
   indexes:[]migrationIndex{{"observer_observations","idx_observer_observations_content_time","packet_content_hash,received_at"}},
  },true
 case 19:
  return observerMigrationShape{columns:[]migrationColumn{
   {"observer_health_checks","packet_content_hash","binary(32)","YES"},
   {"observer_health_checks","match_mode","varchar(12)","NO"},
  }},true
 case 21:
  return observerMigrationShape{columns:[]migrationColumn{{"observer_mhc_sessions","stopped_at","datetime(6)","YES"}}},true
 case 22:
  return observerMigrationShape{columns:[]migrationColumn{
   {"observer_mhc_sessions","completed_at","datetime(6)","YES"},
   {"observer_mhc_sessions","interrupted_at","datetime(6)","YES"},
  }},true
 case 23:
  return observerMigrationShape{columns:[]migrationColumn{
   {"observer_observations","advert_timestamp","bigint(20) unsigned","YES"},
   {"observer_observations","advert_clock_drift_seconds","bigint(20)","YES"},
  }},true
 default:
  return observerMigrationShape{},false
 }
}
func observerMigrationAlreadyApplied(ctx context.Context,db *sql.DB,version int)(bool,error){
 expected,ok:=observerMigrationExpected(version)
 if !ok{return false,nil}
 found:=0
 for _,want:=range expected.columns{
  var typ,nullable string
  var defaultValue sql.NullString
  err:=db.QueryRowContext(ctx,`SELECT LOWER(COLUMN_TYPE),IS_NULLABLE,COLUMN_DEFAULT
   FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE()
   AND TABLE_NAME=? AND COLUMN_NAME=?`,want.table,want.name).Scan(&typ,&nullable,&defaultValue)
  if errors.Is(err,sql.ErrNoRows){continue}
  if err!=nil{return false,err}
  if strings.ToLower(typ)!=want.columnType||nullable!=want.nullable{
   return false,fmt.Errorf("vorhandene Spalte %s.%s hat unerwarteten Typ/NULL-Status: %s %s",want.table,want.name,typ,nullable)
  }
  // MariaDB 10.x quotes literal defaults in INFORMATION_SCHEMA. A wrong
  // default would misclassify legacy health checks after an interrupted DDL.
  if version==19&&want.name=="match_mode"&&
   (!defaultValue.Valid||strings.Trim(defaultValue.String,"'")!="frame"){
   return false,fmt.Errorf("vorhandene Spalte %s.%s hat nicht den erwarteten Standardwert frame",want.table,want.name)
  }
  found++
 }
 for _,want:=range expected.indexes{
  var columns sql.NullString
  var nonUnique,partial sql.NullInt64
  err:=db.QueryRowContext(ctx,`SELECT GROUP_CONCAT(LOWER(COLUMN_NAME) ORDER BY SEQ_IN_INDEX SEPARATOR ','),
       MIN(NON_UNIQUE),SUM(SUB_PART IS NOT NULL)
   FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE()
   AND TABLE_NAME=? AND INDEX_NAME=?`,want.table,want.name).Scan(&columns,&nonUnique,&partial)
  if err!=nil{return false,err}
  if !columns.Valid{continue}
  if columns.String!=want.columns||!nonUnique.Valid||nonUnique.Int64!=1||
   !partial.Valid||partial.Int64!=0{
   return false,fmt.Errorf("vorhandener Index %s.%s entspricht nicht dem erwarteten vollständigen, nicht-eindeutigen Index",want.table,want.name)
  }
  found++
 }
 total:=len(expected.columns)+len(expected.indexes)
 return observerDDLState(found,total)
}

// Pure, testable final guard. Any partially installed DDL must be surfaced
// as an actionable repair state; do not retry ALTER TABLE or write a marker.
func observerDDLState(found,total int)(bool,error){
 if total<1||found<0||found>total{
  return false,fmt.Errorf("ungültige Observer-DDL-Strukturzählung: %d/%d",found,total)
 }
 if found==0{return false,nil}
 if found!=total{
  return false,fmt.Errorf("Schema nur teilweise vorhanden (%d von %d Strukturen); keine automatische Versionsfreigabe",found,total)
 }
 return true,nil
}

func verifySchemaVersionContinuity(highest,installed int)error{
 if highest<0||installed<0||highest!=installed{
  return fmt.Errorf("MariaDB-Migrationshistorie hat Lücken oder unzulässige Versionen (höchste Version %d, installierte Marker %d); Datenbank vor Fortsetzung prüfen",highest,installed)
 }
 return nil
}
