package main

import (
 "os"
 "path/filepath"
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
 if info.Mode().Perm()!=0600{t.Fatalf("insecure permission %v",info.Mode().Perm())}
 data,err:=os.ReadFile(path)
 if err!=nil{t.Fatal(err)}
 if !strings.Contains(string(data),"test-quote\\\"secret"){t.Fatal("credential not safely escaped")}
 if strings.Contains(string(data),"--password="){t.Fatal("password accidentally embedded in shell arg syntax")}
 t.Setenv("DB_HOST","malicious.example")
 if _,_,err:=temporaryDBOptions();err==nil{t.Fatal("remote plaintext DB permitted")}
}
