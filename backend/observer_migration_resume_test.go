package main

import (
 "context"
 "testing"
 "crypto/sha256"
 "time"
)

func TestObserverDDLResumeRecognizesExactSchema(t *testing.T){
 db,_:=fixture(t)
 ctx:=context.Background()
 for _,version:=range []int{8,10,11,12,13,14,15,16,17,18,19,21,22,23}{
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
 now:=time.Now().UTC().Add(-time.Minute)
 cases:=[]struct{route int;scope,want string}{
  {0,"unscoped","unresolved"},
  {3,"unscoped","unresolved"},
  {1,"unscoped","unscoped"},
  {0,"configured","configured"},
 }
 for i,tc:=range cases{
  fingerprint:=sha256.Sum256([]byte(t.Name()+string(rune(i))))
  result,err:=tx.Exec(`INSERT INTO observer_observations
   (observer_id,region_code,topic,received_at,packet_fingerprint,packet_type,route_type,raw_bytes,scope_state)
   VALUES('resume-test','HE','local',?,?,2,?,25,?)`,now,fingerprint[:],tc.route,tc.scope)
  if err!=nil{t.Fatal(err)}
  id,err:=result.LastInsertId()
  if err!=nil{t.Fatal(err)}
  // The DML half of migration 011 must be safe to replay more than once.
  if i==len(cases)-1{
   for n:=0;n<2;n++{
    if _,err=tx.Exec(observerScopeMigrationBackfill());err!=nil{t.Fatal(err)}
   }
  }
  var got string
  if err=tx.QueryRow("SELECT scope_state FROM observer_observations WHERE id=?",id).Scan(&got);err!=nil{t.Fatal(err)}
  // All rows are checked again after applying the backfill below.
  _=got
 }
 rows,err:=tx.Query(`SELECT route_type,scope_state FROM observer_observations
  WHERE observer_id='resume-test' AND topic='local' AND received_at=?`,now)
 if err!=nil{t.Fatal(err)}
 defer rows.Close()
 counts:=map[string]int{}
 for rows.Next(){
  var route int;var scope string
  if err:=rows.Scan(&route,&scope);err!=nil{t.Fatal(err)}
  counts[string(rune(route+48))+":"+scope]++
 }
 if err:=rows.Err();err!=nil{t.Fatal(err)}
 for _,tc:=range cases{
  key:=string(rune(tc.route+48))+":"+tc.want
  if counts[key]<1{t.Fatalf("migration 011 scope recovery missing %s, got %+v",key,counts)}
 }
}
