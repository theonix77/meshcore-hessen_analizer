package main

import "time"

// sql.Rows.Next may stop early when the database connection fails. Err must be
// checked before returning security-sensitive lists as complete results.
type adminRowReader interface {
 Next() bool
 Scan(...any) error
 Err() error
}
type adminAuditEntry struct {
 Type string `json:"type"`
 At time.Time `json:"at"`
}
type adminAccountEntry struct {
 Email string `json:"email"`
 Role string `json:"role"`
 Active bool `json:"active"`
}
func readAdminAuditRows(rows adminRowReader)([]adminAuditEntry,error){
 out:=[]adminAuditEntry{}
 for rows.Next() {
  var item adminAuditEntry
  if err:=rows.Scan(&item.Type,&item.At);err!=nil{return nil,err}
  out=append(out,item)
 }
 if err:=rows.Err();err!=nil{return nil,err}
 return out,nil
}
func readAdminAccountRows(rows adminRowReader)([]adminAccountEntry,error){
 out:=[]adminAccountEntry{}
 for rows.Next() {
  var item adminAccountEntry
  if err:=rows.Scan(&item.Email,&item.Role,&item.Active);err!=nil{return nil,err}
  out=append(out,item)
 }
 if err:=rows.Err();err!=nil{return nil,err}
 return out,nil
}
