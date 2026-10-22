package main

import (
 "context"
 "database/sql"
 "errors"
)

// A logout is only confirmed after the server-side session DELETE succeeds.
// Clearing a browser cookie is not sufficient to revoke a stolen token.
type sessionRevokeExecutor interface {
 ExecContext(context.Context,string,...any)(sql.Result,error)
}
func revokeAdminSession(ctx context.Context,db sessionRevokeExecutor,tokenHash string)error{
 result,err:=db.ExecContext(ctx,"DELETE FROM admin_sessions WHERE token_hash=?",tokenHash)
 if err!=nil{return err}
 if result==nil{return errors.New("session revocation returned no result")}
 _,err=result.RowsAffected()
 return err
}
