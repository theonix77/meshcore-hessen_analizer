package main

import (
 "context"
 "testing"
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
