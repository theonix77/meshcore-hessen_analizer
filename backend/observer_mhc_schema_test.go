package main

import (
 "context"
 "testing"
)

func TestMHCBaseMigration020HasAllCriticalTablesAndForeignKeys(t *testing.T){
 db,_:=fixture(t)
 if err:=validateMHCBaseTables(context.Background(),db.db);err!=nil{
  t.Fatalf("installed MHC base schema does not match migration 020: %v",err)
 }
}
