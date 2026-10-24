package main

import (
 "errors"
 "testing"
 "time"
)

type adminFakeRows struct {
 count int
 index int
 failure error
}
func (f *adminFakeRows) Next()bool{
 if f.index>=f.count{return false}
 f.index++
 return true
}
func (f *adminFakeRows) Scan(dest ...any)error{
 for _,ptr:=range dest {
  switch v:=ptr.(type){
  case *string:*v="admin@example.invalid"
  case *bool:*v=true
  case *time.Time:*v=time.Date(2026,10,24,12,0,0,0,time.UTC)
  default:return errors.New("unexpected destination type")
  }
 }
 return nil
}
func (f *adminFakeRows) Err()error{return f.failure}

func TestAdminAuditRowIteratorFailureRejectsPartialResults(t *testing.T){
 dbDown:=errors.New("test database read interruption")
 rows:=&adminFakeRows{count:1,failure:dbDown}
 list,err:=readAdminAuditRows(rows)
 if !errors.Is(err,dbDown)||list!=nil{
  t.Fatalf("partial audit data must not be returned: records=%v, err=%v",list,err)
 }
}
func TestAdminAccountRowIteratorFailureRejectsPartialResults(t *testing.T){
 dbDown:=errors.New("test database read interruption")
 rows:=&adminFakeRows{count:1,failure:dbDown}
 list,err:=readAdminAccountRows(rows)
 if !errors.Is(err,dbDown)||list!=nil{
  t.Fatalf("partial accounts must not be returned: records=%v, err=%v",list,err)
 }
}
func TestAdminRowReadersReturnCompleteResults(t *testing.T){
 audits,err:=readAdminAuditRows(&adminFakeRows{count:2})
 if err!=nil||len(audits)!=2||audits[0].Type==""{
  t.Fatalf("audit scan failed: %v, %v",audits,err)
 }
 accounts,err:=readAdminAccountRows(&adminFakeRows{count:2})
 if err!=nil||len(accounts)!=2||!accounts[0].Active{
  t.Fatalf("accounts scan failed: %v, %v",accounts,err)
 }
}
