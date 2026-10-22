package main

import "testing"

func TestRestoreGrantIsRestrictedToRequiredPrivileges(t *testing.T) {
 for _,tc:=range []struct{name,grant string;valid,scoped bool}{
  {"usage", "GRANT USAGE ON *.* TO 'restore_ci'@'%' REQUIRE SSL",true,false},
  {"schema", "GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES, DROP, LOCK TABLES ON `analyzer_restore`.* TO 'restore_ci'@'%'",true,true},
  {"single", "GRANT SELECT ON `analyzer_restore`.* TO 'restore_ci'@'%'",true,true},
  {"excessive-all", "GRANT ALL PRIVILEGES ON `analyzer_restore`.* TO 'restore_ci'@'%'",false,false},
  {"excessive-execute", "GRANT EXECUTE ON `analyzer_restore`.* TO 'restore_ci'@'%'",false,false},
  {"excessive-trigger", "GRANT SELECT, TRIGGER ON `analyzer_restore`.* TO 'restore_ci'@'%'",false,false},
  {"excessive-file", "GRANT FILE ON `analyzer_restore`.* TO 'restore_ci'@'%'",false,false},
  {"grant-option", "GRANT SELECT ON `analyzer_restore`.* TO 'restore_ci'@'%' WITH GRANT OPTION",false,false},
  {"wrong-database", "GRANT SELECT ON `production`.* TO 'restore_ci'@'%'",false,false},
  {"global", "GRANT SELECT ON *.* TO 'restore_ci'@'%'",false,false},
  {"role", "GRANT 'otherrole'@'%' TO 'restore_ci'@'%'",false,false},
  {"empty", "",false,false},
 } {
  t.Run(tc.name,func(t *testing.T){
   valid,scoped:=restrictedRestoreGrant(tc.grant,"analyzer_restore")
   if valid!=tc.valid||scoped!=tc.scoped{
    t.Fatalf("grant=%q accepted=%v scoped=%v, expected %v/%v",tc.grant,valid,scoped,tc.valid,tc.scoped)
   }
  })
 }
}
