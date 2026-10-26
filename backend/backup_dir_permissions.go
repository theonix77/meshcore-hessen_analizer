package main

import "os"

// Only owner-accessible directories may store private database backups.
// The former 0027 mask missed group-read (0040): mode 0740 leaked names.
func privateBackupDirModeAllowed(mode os.FileMode) bool {
 return mode.Perm()&0077==0
}
