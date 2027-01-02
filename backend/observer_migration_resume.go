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
 case 8:
  return observerMigrationShape{
   columns:[]migrationColumn{
    {"observer_observations","packet_version","smallint(5) unsigned","YES"},
    {"observer_observations","hash_size","smallint(5) unsigned","YES"},
    {"observer_observations","hop_count","smallint(5) unsigned","YES"},
   },
   indexes:[]migrationIndex{{"observer_observations","idx_observer_observations_filters","received_at,observer_id,region_code,packet_type,route_type"}},
  },true
 case 10:
  return observerMigrationShape{
   columns:[]migrationColumn{
    {"observer_observations","trace_tag","bigint(20) unsigned","YES"},
    {"observer_observations","path_hashes","json","YES"},
    {"observer_observations","advert_node_hash","binary(32)","YES"},
    {"observer_observations","advert_prefix","varbinary(3)","YES"},
    {"observer_observations","advert_role","smallint(5) unsigned","YES"},
    {"observer_health_checks","packet_fingerprint","binary(32)","YES"},
    {"observer_health_checks","trace_tag","bigint(20) unsigned","YES"},
   },
   indexes:[]migrationIndex{
    {"observer_observations","idx_observer_observations_trace","trace_tag,received_at"},
    {"observer_observations","idx_observer_observations_advert","advert_node_hash,received_at"},
    {"observer_health_checks","idx_observer_health_checks_trace","trace_tag,starts_at,ends_at"},
   },
  },true
 case 11:
  return observerMigrationShape{
   columns:[]migrationColumn{
    {"observer_observations","transport_code1","varbinary(2)","YES"},
    {"observer_observations","transport_code2","varbinary(2)","YES"},
    {"observer_observations","scope_state","varchar(16)","NO"},
   },
   indexes:[]migrationIndex{
    {"observer_observations","idx_observer_observations_scope","scope_state,received_at"},
    {"observer_observations","idx_observer_observations_transport_code","transport_code1,received_at"},
   },
  },true
 case 12:
  return observerMigrationShape{
   columns:[]migrationColumn{{"observer_observations","advert_verified","tinyint(1)","YES"}},
   indexes:[]migrationIndex{{"observer_observations","idx_observer_observations_advert_verified","advert_verified,received_at"}},
  },true
 case 13:
  return observerMigrationShape{
   columns:[]migrationColumn{
    {"observer_observations","advert_name","varchar(96)","YES"},
    {"observer_observations","advert_lat","decimal(9,6)","YES"},
    {"observer_observations","advert_lon","decimal(9,6)","YES"},
   },
   indexes:[]migrationIndex{{"observer_observations","idx_observer_observations_advert_location","advert_lat,advert_lon,received_at"}},
  },true
 case 14:
  return observerMigrationShape{columns:[]migrationColumn{{"integration_settings","observer_id","varchar(1024)","NO"}}},true
 case 15:
  return observerMigrationShape{columns:[]migrationColumn{{"integration_settings","observer_retention_days","smallint(5) unsigned","NO"}}},true
 case 16:
  return observerMigrationShape{
   columns:[]migrationColumn{{"observer_observations","source_id","char(32)","NO"}},
   indexes:[]migrationIndex{{"observer_observations","idx_observer_observations_source","source_id,received_at"}},
  },true
 case 17:
  return observerMigrationShape{columns:[]migrationColumn{{"integration_settings","broker_url","varchar(4096)","NO"}}},true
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
 case 27:
  return observerMigrationShape{columns:[]migrationColumn{{"observer_observations","trace_forwarded_snrs","json","YES"}}},true
 case 26:
  return observerMigrationShape{columns:[]migrationColumn{
   {"integration_settings","gateway_enabled","tinyint(1)","NO"},
   {"integration_settings","gateway_region","varchar(32)","NO"},
   {"integration_settings","gateway_observer_id","varchar(128)","NO"},
   {"integration_settings","gateway_token_hash","char(64)","YES"},
   {"integration_settings","gateway_lease_hash","char(64)","YES"},
   {"integration_settings","gateway_seen_at","datetime(6)","YES"},
  }},true
 case 25:
  return observerMigrationShape{columns:[]migrationColumn{{"observer_mhc_receipts","scope_evidence","json","YES"}}},true
 default:
  return observerMigrationShape{},false
 }
}
func migrationColumnTypeMatches(actual,expected string)bool{
 actual=strings.ToLower(strings.TrimSpace(actual))
 expected=strings.ToLower(strings.TrimSpace(expected))
 if expected=="json"{
  return actual=="json"||actual=="longtext"
 }
 return actual==expected
}
func migrationColumnDefault(version int,table,name string)(string,bool){
 key:=fmt.Sprintf("%d:%s.%s",version,table,name)
 switch key{
 case "11:observer_observations.scope_state":return "unscoped",true
 case "14:integration_settings.observer_id":return "",true
 case "15:integration_settings.observer_retention_days":return "30",true
 case "16:observer_observations.source_id":return "",true
 case "17:integration_settings.broker_url":return "",true
 case "19:observer_health_checks.match_mode":return "frame",true
 case "26:integration_settings.gateway_enabled":return "0",true
 case "26:integration_settings.gateway_region","26:integration_settings.gateway_observer_id":return "",true
 default:return "",false
 }
}
// These fields existed BEFORE the specified ALTER migration. Their
// documented old type is not a partially installed DDL; it is the exact
// predecessor state. Unknown alternatives must still fail closed.
func observerMigrationLegacyColumn(version int,want migrationColumn,actualType,nullable string,defaultValue sql.NullString)bool{
 key:=fmt.Sprintf("%d:%s.%s",version,want.table,want.name)
 actualType=strings.ToLower(strings.TrimSpace(actualType))
 switch key{
 case "10:observer_health_checks.packet_fingerprint":
  return actualType=="binary(32)" && nullable=="NO" && !defaultValue.Valid
 case "14:integration_settings.observer_id":
  return actualType=="varchar(128)" && nullable=="NO" &&
   defaultValue.Valid && strings.Trim(defaultValue.String,"'")==""
 case "17:integration_settings.broker_url":
  return actualType=="varchar(512)" && nullable=="NO" &&
   defaultValue.Valid && strings.Trim(defaultValue.String,"'")==""
 default:return false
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
  if !migrationColumnTypeMatches(strings.ToLower(typ),want.columnType)||nullable!=want.nullable{
   if observerMigrationLegacyColumn(version,want,typ,nullable,defaultValue){continue}
   return false,fmt.Errorf("vorhandene Spalte %s.%s hat unerwarteten Typ/NULL-Status: %s %s",want.table,want.name,typ,nullable)
  }
  // MariaDB 10.x quotes literal defaults in INFORMATION_SCHEMA. A wrong
  // default would misclassify legacy health checks after an interrupted DDL.
  if expectedDefault,check:=migrationColumnDefault(version,want.table,want.name);check&&
   (!defaultValue.Valid||strings.Trim(defaultValue.String,"'")!=expectedDefault){
   return false,fmt.Errorf("vorhandene Spalte %s.%s hat nicht den erwarteten Standardwert %q",want.table,want.name,expectedDefault)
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

// The DML half of migration 011 must be retried if MariaDB committed the
// ALTER TABLE before its schema_version marker was persisted. Only default
// unscoped legacy transport packets are changed; already classified rows
// must not be overwritten during a recovery.
func observerScopeMigrationBackfill() string {
 return "UPDATE observer_observations SET scope_state='unresolved' WHERE route_type IN (0,3) AND scope_state='unscoped'"
}
