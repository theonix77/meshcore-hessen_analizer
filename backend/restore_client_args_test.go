package main

import (
 "strings"
 "testing"
)

func TestRestoreMariaDBArgsDisableClientCommands(t *testing.T) {
 args:=restoreMariaDBArgs("/tmp/meshcore-test-options.cnf","analyzer_restore")
 if len(args)!=4{t.Fatalf("restore args changed unexpectedly: %#v",args)}
 if args[0]!="--defaults-file=/tmp/meshcore-test-options.cnf"{
  t.Fatalf("defaults file must be the first client option: %#v",args)
 }
 if args[1]!="--binary-mode"{
  t.Fatalf("restored dump must disable MariaDB client commands: %#v",args)
 }
 if args[2]!="--default-character-set=utf8mb4" || args[3]!="analyzer_restore"{
  t.Fatalf("restore database or charset changed: %#v",args)
 }
 for _,arg:=range args {
  if arg=="--force" || arg=="--skip-binary-mode" || strings.HasPrefix(arg,"--execute=") {
   t.Fatalf("restore client security option must not be overridden: %q",arg)
  }
 }
}
