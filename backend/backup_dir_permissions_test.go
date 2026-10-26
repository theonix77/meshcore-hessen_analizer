package main

import (
 "os"
 "testing"
)

func TestPrivateBackupDirectoryPermissionMask(t *testing.T) {
 for _,tc:=range []struct{ mode os.FileMode; allow bool }{
  {0700,true}, {0600,true},
  {0740,false}, {0750,false}, {0755,false}, {0701,false},
  {0704,false}, {0770,false}, {0707,false},
 } {
  if got:=privateBackupDirModeAllowed(tc.mode);got!=tc.allow {
   t.Errorf("mode %04o permitted = %t, want %t",tc.mode,got,tc.allow)
  }
 }
}
