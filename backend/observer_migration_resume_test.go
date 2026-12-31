package main

import (
 "context"
 "testing"
 "crypto/sha256"
 "time"
 "database/sql"
)

func TestObserverDDLResumeRecognizesExactSchema(t *testing.T){
 db,_:=fixture(t)
 ctx:=context.Background()
 for _,version:=range []int{8,10,11,12,13,14,15,16,17,18,19,21,22,23,25,26}{
  got,err:=observerMigrationAlreadyApplied(ctx,db.db,version)
  if err!=nil||!got{t.Fatalf("schema migration %03d not recognized: applied=%t err=%v",version,got,err)}
 }
 if got,err:=observerMigrationAlreadyApplied(ctx,db.db,20);err!=nil||got{
  t.Fatalf("CREATE IF NOT EXISTS migration should remain normally runnable: %t %v",got,err)
 }
}

func TestObserverDDLPartialStateNeverMarkedComplete(t *testing.T){
 for _,tc:=range []struct{
  name string
  found,total int
  applied,wantError bool
 }{
  {"none",0,3,false,false},
  {"one_of_three",1,3,false,true},
  {"two_of_three",2,3,false,true},
  {"complete",3,3,true,false},
  {"overflow",4,3,false,true},
  {"negative",-1,3,false,true},
  {"zero_total",0,0,false,true},
 }{
  t.Run(tc.name,func(t *testing.T){
   applied,err:=observerDDLState(tc.found,tc.total)
   if applied!=tc.applied||(err!=nil)!=tc.wantError{
    t.Fatalf("observerDDLState(%d,%d)=%t,%v; want %t, error=%t",tc.found,tc.total,applied,err,tc.applied,tc.wantError)
   }
  })
 }
}


func TestSchemaVersionContinuityWithoutMutatingDatabase(t *testing.T){
 for _,tc:=range []struct{
  highest,installed int
  shouldFail bool
 }{
  {0,0,false},{1,1,false},{23,23,false},
  {23,22,true},{23,0,true},{-1,0,true},{0,-1,true},{24,23,true},
 }{
  err:=verifySchemaVersionContinuity(tc.highest,tc.installed)
  if (err!=nil)!=tc.shouldFail{
   t.Fatalf("version history (%d,%d): err=%v expectedFailure=%t",tc.highest,tc.installed,err,tc.shouldFail)
  }
 }
}

func TestMigrationColumnCompatibilityAndDefaults(t *testing.T){
 for _,tc:=range []struct{actual,expected string;want bool}{
  {"longtext","json",true},{"json","json",true},
  {"varchar(16)","varchar(16)",true},{"varchar(12)","varchar(16)",false},
 }{
  if got:=migrationColumnTypeMatches(tc.actual,tc.expected);got!=tc.want{
   t.Fatalf("migrationColumnTypeMatches(%q,%q)=%t, want %t",tc.actual,tc.expected,got,tc.want)
  }
 }
 for _,tc:=range []struct{version int;table,name,want string;checked bool}{
  {11,"observer_observations","scope_state","unscoped",true},
  {14,"integration_settings","observer_id","",true},
  {15,"integration_settings","observer_retention_days","30",true},
  {16,"observer_observations","source_id","",true},
  {17,"integration_settings","broker_url","",true},
  {19,"observer_health_checks","match_mode","frame",true},
  {23,"observer_observations","advert_timestamp","",false},
 }{
  got,checked:=migrationColumnDefault(tc.version,tc.table,tc.name)
  if got!=tc.want||checked!=tc.checked{t.Fatalf("default %d %s.%s=%q,%t; want %q,%t",tc.version,tc.table,tc.name,got,checked,tc.want,tc.checked)}
 }
}

func TestObserverScopeBackfillAfterCommittedDDL(t *testing.T) {
 db,_:=fixture(t)
 tx,err:=db.db.BeginTx(t.Context(),nil)
 if err!=nil{t.Fatal(err)}
 defer tx.Rollback()
 cases:=[]struct{route int;scope,want string}{
  {0,"unscoped","unresolved"},
  {3,"unscoped","unresolved"},
  {1,"unscoped","unscoped"},
  {0,"configured","configured"},
 }
 ids:=make([]int64,0,len(cases))
 for i,tc:=range cases{
  fingerprint:=sha256.Sum256(append([]byte(t.Name()),byte(i)))
  result,err:=tx.Exec(`INSERT INTO observer_observations
   (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,route_type,raw_bytes,scope_state)
   VALUES('resume-test','HE','local',?,?,2,?,25,?)`,
   time.Now().UTC().Add(-time.Minute),fingerprint[:],tc.route,tc.scope)
  if err!=nil{t.Fatal(err)}
  id,err:=result.LastInsertId()
  if err!=nil{t.Fatal(err)}
  ids=append(ids,id)
 }
 // MariaDB may already have committed ALTER while schema_version is absent.
 // The recovery UPDATE must be safely repeatable and leave other rows alone.
 for n:=0;n<2;n++{
  if _,err=tx.Exec(observerScopeMigrationBackfill());err!=nil{t.Fatal(err)}
 }
 for i,tc:=range cases{
  var got string
  if err:=tx.QueryRow("SELECT scope_state FROM observer_observations WHERE id=?",ids[i]).Scan(&got);err!=nil{t.Fatal(err)}
  if got!=tc.want{
   t.Errorf("route %d scope %q: after repeated migration replay got %q, want %q",tc.route,tc.scope,got,tc.want)
  }
 }
}

func TestObserverMigrationKnownPreAlterColumnShapesAreNotPartialDDL(t *testing.T){
 cases:=[]struct{
  version int
  col migrationColumn
  actual,nullable string
  defaultValue sql.NullString
  want bool
 }{
  {10,migrationColumn{"observer_health_checks","packet_fingerprint","binary(32)","YES"},"binary(32)","NO",sql.NullString{},true},
  {14,migrationColumn{"integration_settings","observer_id","varchar(1024)","NO"},"varchar(128)","NO",sql.NullString{String:"''",Valid:true},true},
  {17,migrationColumn{"integration_settings","broker_url","varchar(4096)","NO"},"varchar(512)","NO",sql.NullString{String:"''",Valid:true},true},
  // Do not reclassify an unknown width, wrong nullability or altered
  // default as a harmless legacy state.
  {10,migrationColumn{"observer_health_checks","packet_fingerprint","binary(32)","YES"},"varbinary(32)","NO",sql.NullString{},false},
  {10,migrationColumn{"observer_health_checks","packet_fingerprint","binary(32)","YES"},"binary(32)","YES",sql.NullString{},false},
  {14,migrationColumn{"integration_settings","observer_id","varchar(1024)","NO"},"varchar(200)","NO",sql.NullString{String:"''",Valid:true},false},
  {14,migrationColumn{"integration_settings","observer_id","varchar(1024)","NO"},"varchar(128)","NO",sql.NullString{String:"unsafe",Valid:true},false},
  {17,migrationColumn{"integration_settings","broker_url","varchar(4096)","NO"},"varchar(512)","YES",sql.NullString{String:"''",Valid:true},false},
 }
 for _,tc:=range cases{
  if got:=observerMigrationLegacyColumn(tc.version,tc.col,tc.actual,tc.nullable,tc.defaultValue);got!=tc.want{
   t.Errorf("migration %d pre-ALTER %s.%s (%s %s): got %t want %t",tc.version,tc.col.table,tc.col.name,tc.actual,tc.nullable,got,tc.want)
  }
 }
}
