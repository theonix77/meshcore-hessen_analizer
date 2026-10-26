package main

import (
 "context"
 "database/sql"
 "errors"
 "testing"
)

type sessionRevocationFake struct{
 err error
 result sql.Result
 called bool
 token string
}
func (f *sessionRevocationFake)ExecContext(_ context.Context,query string,args ...any)(sql.Result,error){
 f.called=true
 if query!="DELETE FROM admin_sessions WHERE token_hash=?" {return nil,errors.New("unexpected query")}
 if len(args)!=1 {return nil,errors.New("wrong argument count")}
 if s,ok:=args[0].(string);ok{f.token=s}
 return f.result,f.err
}
type sessionRows struct{ n int64; err error }
func (r sessionRows)LastInsertId()(int64,error){return 0,nil}
func (r sessionRows)RowsAffected()(int64,error){return r.n,r.err}

func TestLogoutSessionRevokeMustSucceed(t *testing.T){
 for _,tc:=range []struct{name string;result sql.Result;err error;ok bool}{
  {"one-session",sessionRows{n:1},nil,true},
  {"already-revoked",sessionRows{n:0},nil,true},
  {"database-failure",nil,errors.New("database unavailable"),false},
  {"nil-result",nil,nil,false},
  {"rows-failure",sessionRows{err:errors.New("driver failure")},nil,false},
 }{
  t.Run(tc.name,func(t *testing.T){
   f:=&sessionRevocationFake{result:tc.result,err:tc.err}
   err:=revokeAdminSession(context.Background(),f,"synthetic-token-hash")
   if (err==nil)!=tc.ok{t.Fatalf("server reported logout=%v want=%v err=%v",err==nil,tc.ok,err)}
   if !f.called || f.token!="synthetic-token-hash"{t.Fatalf("session token not passed to DELETE: %+v",f)}
  })
 }
}
