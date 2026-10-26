package main

import (
 "context"
 "database/sql"
)

// Refresh only if the role read for this request is still valid. A concurrent
// role change must not authorize protected routes using a stale admin role.
func refreshAdminSessionWithRole(ctx context.Context,db *sql.DB,tokenHash,expectedRole string)(bool,error) {
 result,err:=db.ExecContext(ctx,
  "UPDATE admin_sessions s JOIN admin_accounts a ON a.id=s.admin_id SET s.seen_at=UTC_TIMESTAMP(6) WHERE s.token_hash=? AND s.expires_at>UTC_TIMESTAMP(6) AND s.seen_at>DATE_SUB(UTC_TIMESTAMP(6),INTERVAL 30 MINUTE) AND a.active=TRUE AND a.role=?",
  tokenHash,expectedRole)
 if err!=nil{return false,err}
 affected,err:=result.RowsAffected()
 return err==nil && affected==1,err
}
