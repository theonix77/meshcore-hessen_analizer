package main

import (
 "database/sql"
 "database/sql/driver"
 "context"
 "errors"
 "fmt"
 "testing"
)

func TestAdminDatabaseLookupFailureClassification(t *testing.T) {
 cases:=[]struct{name string;err error;unavailable bool}{
  {"row-present",nil,false},
  {"missing-session",sql.ErrNoRows,false},
  {"wrapped-missing-challenge",fmt.Errorf("lookup: %w",sql.ErrNoRows),false},
  {"database-disconnected",sql.ErrConnDone,true},
  {"network-error",errors.New("connection refused"),true},
  {"wrapped-driver-failure",fmt.Errorf("check: %w",driver.ErrBadConn),true},
  {"transaction-aborted",sql.ErrTxDone,true},
  {"timeout",context.DeadlineExceeded,true},
  {"wrapped-not-found",fmt.Errorf("no code: %w",sql.ErrNoRows),false},
 }
 for _,tc:=range cases {
  t.Run(tc.name,func(t *testing.T){
   if got:=adminSessionDatabaseFailure(tc.err);got!=tc.unavailable {
    t.Fatalf("got unavailable=%v, want %v",got,tc.unavailable)
   }
  })
 }
}
