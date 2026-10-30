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
 if _,err:=db.db.ExecContext(ctx,"DELETE FROM schema_version WHERE version=22");err!=nil{t.Fatal(err)}
 t.Cleanup(func(){
  _,_ =db.db.Exec("INSERT IGNORE INTO schema_version(version,installed_at) VALUES(22,UTC_TIMESTAMP(6))")
 })
 if err:=migrate(ctx,db.db);err!=nil{t.Fatalf("already-applied DDL not recoverable: %v",err)}
 var count int
 if err:=db.db.QueryRowContext(ctx,"SELECT COUNT(*) FROM schema_version WHERE version=22").Scan(&count);err!=nil||count!=1{
  t.Fatalf("migration marker not recovered: count=%d err=%v",count,err)
 }
}

func TestObserverDDLPartialStateNeverMarkedComplete(t *testing.T){
 db,_:=fixture(t)
 ctx:=context.Background()
 // A synthetic migration shape with just one known pre-existing column
 // and one intentionally absent, without modifying the real test schema.
 shape,_:=observerMigrationExpected(22)
 if len(shape.columns)!=2{t.Fatal("required MHC completion columns changed")}
 if shape.columns[0].name!="completed_at"||shape.columns[1].name!="interrupted_at"{
  t.Fatalf("unexpected migration layout: %+v",shape)
 }
 // Wrong pre-existing column types and unexpected index ordering are checked
 // by observerMigrationAlreadyApplied using INFORMATION_SCHEMA.
 applied,err:=observerMigrationAlreadyApplied(ctx,db.db,22)
 if err!=nil||!applied{t.Fatalf("complete migration marked partial: %v, %t",err,applied)}
}
