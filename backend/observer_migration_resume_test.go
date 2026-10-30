package main

import (
 "context"
 "testing"
)

func TestObserverDDLResumeRecognizesExactSchema(t *testing.T){
 db,_:=fixture(t)
 ctx:=context.Background()
 for _,version:=range []int{18,19,21,22}{
  got,err:=observerMigrationAlreadyApplied(ctx,db.db,version)
  if err!=nil||!got{t.Fatalf("schema migration %03d not recognized: applied=%t err=%v",version,got,err)}
 }
 if got,err:=observerMigrationAlreadyApplied(ctx,db.db,20);err!=nil||got{
  t.Fatalf("CREATE IF NOT EXISTS migration should remain normally runnable: %t %v",got,err)
 }
}

func TestObserverDDLResumeAfterLostVersionMarker(t *testing.T){
 db,_:=fixture(t)
 ctx:=context.Background()
 // Simulates a crash after ALTER TABLE 022 was committed, but before its
 // separate schema_version INSERT succeeded. Never drops existing columns.
 if _,err:=db.db.ExecContext(ctx,"DELETE FROM schema_version WHERE version BETWEEN 18 AND 22");err!=nil{t.Fatal(err)}
 t.Cleanup(func(){
  for version:=18;version<=22;version++{
   _,_ =db.db.Exec("INSERT IGNORE INTO schema_version(version,installed_at) VALUES(?,UTC_TIMESTAMP(6))",version)
  }
 })
 if err:=migrate(ctx,db.db);err!=nil{t.Fatalf("already-applied DDL not recoverable: %v",err)}
 var count int
 if err:=db.db.QueryRowContext(ctx,"SELECT COUNT(*) FROM schema_version WHERE version BETWEEN 18 AND 22").Scan(&count);err!=nil||count!=5{
  t.Fatalf("migration markers not recovered: count=%d err=%v",count,err)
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

func TestObserverDDLRejectsMissingIntermediateMarker(t *testing.T){
 db,_:=fixture(t)
 ctx:=context.Background()
 if _,err:=db.db.ExecContext(ctx,"DELETE FROM schema_version WHERE version=21");err!=nil{t.Fatal(err)}
 t.Cleanup(func(){
  _,_ =db.db.Exec("INSERT IGNORE INTO schema_version(version,installed_at) VALUES(21,UTC_TIMESTAMP(6))")
 })
 if err:=migrate(ctx,db.db);err==nil{
  t.Fatal("noncontiguous MariaDB schema_version silently passed MAX(version)")
 }
 // The diagnostic must leave all other schema-version rows undisturbed.
 var count int
 if err:=db.db.QueryRowContext(ctx,"SELECT COUNT(*) FROM schema_version WHERE version=22").Scan(&count);err!=nil||count!=1{
  t.Fatalf("corrupt migration history handling changed later version: %d %v",count,err)
 }
}
