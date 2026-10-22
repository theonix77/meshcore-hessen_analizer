package main

import "strings"

// MariaDB SHOW GRANTS must not allow arbitrary schema-level powers such as
// ALL PRIVILEGES, EXECUTE, TRIGGER or event/routine administration. Restores
// only require the listed DML/DDL operations on the explicitly isolated target.
func restrictedRestoreGrant(grant,dbName string) (bool,bool) {
 norm:=strings.ToUpper(strings.TrimSpace(grant))
 if strings.Contains(norm,"WITH GRANT OPTION")||strings.Contains(norm,"WITH ADMIN OPTION"){
  return false,false
 }
 if strings.HasPrefix(norm,"GRANT USAGE ON *.* TO "){
  return true,false
 }
 if !strings.HasPrefix(norm,"GRANT "){return false,false}
 scope:=" ON `"+dbName+"`.* TO "
 pos:=strings.Index(grant,scope)
 if pos<6{return false,false}
 privileges:=strings.Split(strings.ToUpper(grant[6:pos]),",")
 approved:=map[string]bool{
  "SELECT":true,"INSERT":true,"UPDATE":true,"DELETE":true,
  "CREATE":true,"ALTER":true,"INDEX":true,"REFERENCES":true,
  "DROP":true,"LOCK TABLES":true,
 }
 if len(privileges)==0{return false,false}
 for _,item:=range privileges{
  normalized:=strings.Join(strings.Fields(item)," ")
  if !approved[normalized]{return false,false}
 }
 return true,true
}
