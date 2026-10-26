package main

import (
 "os"
 "path/filepath"
 "runtime"
 "strings"
 "testing"
)

func TestBackupSafetyChecks(t *testing.T){
 t.Setenv("DB_HOST","127.0.0.1")
 t.Setenv("DB_TLS_MODE","disabled")
 t.Setenv("DB_NAME","analyzer")
 t.Setenv("DB_USER","analyzer")
 t.Setenv("DB_PASSWORD","dummy-for-test")
 if err:=databaseTool("restore",filepath.Join(t.TempDir(),"backup.sql"),true);err==nil || !strings.Contains(err.Error(),"restricted") {t.Fatalf("production restore allowed: %v",err)}
 if err:=databaseTool("restore",filepath.Join(t.TempDir(),"backup.sql"),false);err==nil{t.Fatal("restore allowed without confirmation")}
 if err:=databaseTool("backup","relative.sql",false);err==nil{t.Fatal("relative backup path allowed")}
 t.Setenv("DB_NAME","mysql;DROP DATABASE mysql")
 if err:=databaseTool("backup",filepath.Join(t.TempDir(),"unsafe.sql"),false);err==nil{t.Fatal("unsafe DB name accepted")}
}
func TestBackupPathRestrictedToPrivateDirectory(t *testing.T) {
 private:=privateBackupTestDir(t)
 public:=t.TempDir()
 t.Setenv("ANALYZER_BACKUP_DIR",private)
 t.Setenv("ANALYZER_PUBLIC_ROOT",public)
 valid:=filepath.Join(private,"analyzer_20261020.sql")
 if e:=validatedBackupDestination(valid);e!=nil{t.Fatalf("valid private backup target rejected: %v",e)}
 for _,bad:=range []string{
  filepath.Join(public,"exposed.sql"),
  filepath.Join(t.TempDir(),"elsewhere.sql"),
  filepath.Join(private,"nested","escape.sql"),
  filepath.Join(private,"..","escape.sql"),
  filepath.Join(private,"../../../invalid.sql"),
  filepath.Join(private,"backup.sql.meta.json"),
 } {
  if e:=validatedBackupDestination(bad);e==nil{t.Fatalf("unsafe backup destination accepted: %q",bad)}
 }
 if runtime.GOOS!="windows" {
  if e:=os.Chmod(private,0755);e!=nil{t.Fatal(e)}
  if e:=validatedBackupDestination(valid);e==nil{t.Fatal("world-readable backup directory accepted")}
 }
}
func TestBackupCredentialFile(t *testing.T){
 t.Setenv("DB_HOST","127.0.0.1")
 t.Setenv("DB_TLS_MODE","disabled")
 t.Setenv("DB_USER","analyzer")
 t.Setenv("DB_PASSWORD","test-quote\"secret")
 path,clean,err:=temporaryDBOptions()
 if err!=nil{t.Fatal(err)}
 defer clean()
 info,err:=os.Stat(path)
 if err!=nil{t.Fatal(err)}
 // Windows ACLs are not represented by POSIX FileMode permission bits.
 if runtime.GOOS!="windows" && info.Mode().Perm()!=0600{t.Fatalf("insecure permission %v",info.Mode().Perm())}
 data,err:=os.ReadFile(path)
 if err!=nil{t.Fatal(err)}
 if !strings.Contains(string(data),"test-quote\\\"secret"){t.Fatal("credential not safely escaped")}
 if strings.Contains(string(data),"--password="){t.Fatal("password accidentally embedded in shell arg syntax")}
 t.Setenv("DB_HOST","malicious.example")
 if _,_,err:=temporaryDBOptions();err==nil{t.Fatal("remote plaintext DB permitted")}
}
