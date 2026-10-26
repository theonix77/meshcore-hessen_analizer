package main

import (
 "context"
 "errors"
 "crypto/sha256"
 "encoding/hex"
 "encoding/json"
 "os"
 "path/filepath"
 "runtime"
 "testing"
 "time"
)

func TestRestoreSnapshotRequiresPrivateManifestAndRejectsSwaps(t *testing.T){
 private:=privateBackupTestDir(t)
 t.Setenv("ANALYZER_BACKUP_DIR",private)
 t.Setenv("ANALYZER_PUBLIC_ROOT",t.TempDir())
 name:="synthetic_restore.sql"
 path:=filepath.Join(private,name)
 original:=[]byte("CREATE TABLE only_test_data(id INT);\n"+string(make([]byte,112)))
 if err:=os.WriteFile(path,original,0600);err!=nil{t.Fatal(err)}
 hash:=sha256.Sum256(original)
 meta:=backupManifest{Version:1,Filename:name,Size:int64(len(original)),
  CreatedAt:time.Now().UTC(),SchemaVersion:5,SHA256:hex.EncodeToString(hash[:])}
 document,err:=json.Marshal(meta);if err!=nil{t.Fatal(err)}
 sidecar:=path+".meta.json"
 if err=os.WriteFile(sidecar,document,0600);err!=nil{t.Fatal(err)}
 snapshot,cleanup,err:=verifiedRestoreSnapshot(path)
 if err!=nil{t.Fatal(err)}
 // Swapping the original after snapshot creation must not alter execution input.
 if err=os.WriteFile(path,[]byte("CORRUPTED"),0600);err!=nil{t.Fatal(err)}
 payload:=make([]byte,len(original))
 if _,err=snapshot.Read(payload);err!=nil{t.Fatal(err)}
 if string(payload)!=string(original){t.Fatal("source swap changed the verified SQL snapshot")}
 cleanup()
 if _,_,err=verifiedRestoreSnapshot(path);err==nil{t.Fatal("modified dump accepted")}
 if err=os.WriteFile(path,original,0600);err!=nil{t.Fatal(err)}
 if err=os.Remove(sidecar);err!=nil{t.Fatal(err)}
 if _,_,err=verifiedRestoreSnapshot(path);err==nil{t.Fatal("unmanifested SQL accepted")}
 if runtime.GOOS!="windows" {
  if err=os.Symlink(path,sidecar);err!=nil{t.Fatal(err)}
  if _,_,err=verifiedRestoreSnapshot(path);err==nil{t.Fatal("symlink sidecar accepted")}
 }
}

func TestRestoreSnapshotRespectsCancelledContext(t *testing.T){
 ctx,cancel:=context.WithCancel(context.Background())
 cancel()
 file,cleanup,err:=verifiedRestoreSnapshotContext(ctx,filepath.Join(t.TempDir(),"missing.sql"))
 if file!=nil || !errors.Is(err,context.Canceled){t.Fatalf("cancelled restore opened file: %v",err)}
 cleanup()
}
