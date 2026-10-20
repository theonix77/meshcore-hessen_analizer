package main

import (
 "net/http/httptest"
 "os"
 "path/filepath"
 "runtime"
 "testing"
)

func TestPrivateBackupCatalogRejectsWebrootAndSymlinks(t *testing.T){
 web:=t.TempDir()
 private:=t.TempDir()
 t.Setenv("ANALYZER_BACKUP_DIR",private)
 t.Setenv("ANALYZER_PUBLIC_ROOT",web)
 safe:=filepath.Join(private,"meshcore-analyzer-backup_20261020.sql")
 if e:=os.WriteFile(safe,[]byte("SQL dump placeholder, only file metadata are listed"),0600);e!=nil{t.Fatal(e)}
 if e:=os.WriteFile(filepath.Join(private,"secret.sql"),[]byte("NOT PRIVATE"),0644);e!=nil{t.Fatal(e)}
 if e:=os.WriteFile(filepath.Join(private,"../../not-a-valid-backup.sql"),[]byte("SAMPLE"),0600);e==nil{t.Fatal("unexpected escape path in test fixture")}
 if e:=os.Symlink(safe,filepath.Join(private,"linked.sql"));e!=nil && runtime.GOOS!="windows"{t.Fatal(e)}
 catalog,e:=readBackupOverview()
 if e!=nil{t.Fatal(e)}
 if catalog.Status!="verfügbar" {t.Fatal(catalog.Status)}
 if len(catalog.Backups)!=1 || catalog.Backups[0].Name!="meshcore-analyzer-backup_20261020.sql"{
  t.Fatalf("private backup filter failed: %+v",catalog.Backups)
 }
 if catalog.Backups[0].Integrity=="verifiziert"{t.Fatal("file advertised as checked without verification")}
 t.Setenv("ANALYZER_BACKUP_DIR",web)
 if _,e:=readBackupOverview();e==nil{t.Fatal("webroot backup accepted")}
 nested:=filepath.Join(web,"backups")
 if e:=os.Mkdir(nested,0700);e!=nil{t.Fatal(e)}
 t.Setenv("ANALYZER_BACKUP_DIR",nested)
 if _,e:=readBackupOverview();e==nil{t.Fatal("nested webroot directory accepted")}
 t.Setenv("ANALYZER_BACKUP_DIR","")
 catalog,e=readBackupOverview()
 if e!=nil||catalog.Status!="nicht_konfiguriert"{t.Fatalf("absent backup config: %+v %v",catalog,e)}
}

func TestBackupEndpointDoesNotExposeFilesPublicly(t *testing.T){
 _,s:=fixture(t)
 req:=httptest.NewRequest("GET","/api/admin/backups",nil)
 res:=httptest.NewRecorder()
 s.handler().ServeHTTP(res,req)
 if res.Code!=401{t.Fatalf("unprotected backup list: %d",res.Code)}
}
