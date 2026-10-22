package main

import (
 "context"
 "errors"
 "fmt"
 "io"
 "os"
 "path/filepath"
 "runtime"
)

// verifiedRestoreSnapshot refuses mutable, unmanifested or outside-root SQL.
// The resulting file is a snapshot in a fresh 0700 directory; the CLI reads
// this snapshot instead of a potentially concurrently modified source file.
func verifiedRestoreSnapshot(path string) (*os.File,func(),error) {
 return verifiedRestoreSnapshotContext(context.Background(),path)
}
func verifiedRestoreSnapshotContext(ctx context.Context,path string) (*os.File,func(),error) {
 noCleanup:=func(){}
 if err:=ctx.Err();err!=nil{return nil,noCleanup,err}
 if err:=validatedBackupDestination(path);err!=nil{return nil,noCleanup,err}
 rootPath,err:=privateBackupRoot()
 if err!=nil{return nil,noCleanup,err}
 root,err:=os.OpenRoot(rootPath)
 if err!=nil{return nil,noCleanup,err}
 defer root.Close()
 name:=filepath.Base(path)
 before,err:=root.Lstat(name)
 if err!=nil{return nil,noCleanup,err}
 if !before.Mode().IsRegular() || before.Size()<100 {
  return nil,noCleanup,errors.New("Restore erwartet eine reguläre, vollständige SQL-Datei")
 }
 if runtime.GOOS!="windows" && before.Mode().Perm()&0077!=0 {
  return nil,noCleanup,errors.New("SQL-Backup ist nicht privat geschützt")
 }
 manifest,err:=parseBackupManifest(root,name,before)
 if err!=nil{return nil,noCleanup,fmt.Errorf("Restore erfordert ein gültiges privates Manifest: %w",err)}
 source,err:=root.Open(name)
 if err!=nil{return nil,noCleanup,err}
 defer source.Close()
 actual,err:=source.Stat()
 if err!=nil{return nil,noCleanup,err}
 if !actual.Mode().IsRegular() || !os.SameFile(before,actual) {
  return nil,noCleanup,errors.New("SQL-Backup wurde vor dem Lesen ausgetauscht")
 }
 dir,err:=os.MkdirTemp("","meshcore-r1-restore-")
 if err!=nil{return nil,noCleanup,err}
 cleanupDir:=func(){_ = os.RemoveAll(dir)}
 copy,err:=os.CreateTemp(dir,"snapshot-*.sql")
 if err!=nil{cleanupDir();return nil,noCleanup,err}
 failure:=func(e error)(*os.File,func(),error){
  _=copy.Close()
  cleanupDir()
  return nil,noCleanup,e
 }
 if err=copyVerifiedRestoreSnapshotContext(ctx,copy,source,manifest.Size,manifest.SHA256);err!=nil{return failure(err)}
 if err=copy.Sync();err!=nil{return failure(err)}
 if _,err=copy.Seek(0,io.SeekStart);err!=nil{return failure(err)}
 return copy,func(){_ = copy.Close();cleanupDir()},nil
}
