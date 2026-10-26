package main

import (
 "context"
 "net/http"
 "net/http/httptest"
 "strings"
 "os"
 "path/filepath"
 "runtime"
 "testing"
)

// Go test temporary directories can be 0755 under CI runners. Real private
// backups require 0700; fixtures must explicitly honor that requirement.
func privateBackupTestDir(t *testing.T) string {
 t.Helper()
 dir:=t.TempDir()
 if runtime.GOOS!="windows" {
  if err:=os.Chmod(dir,0700);err!=nil{t.Fatal(err)}
  info,err:=os.Stat(dir)
  if err!=nil{t.Fatal(err)}
  if info.Mode().Perm()!=0700{t.Fatalf("private test directory mode = %04o, want 0700",info.Mode().Perm())}
 }
 return dir
}

func TestPrivateBackupCatalogRejectsWebrootAndSymlinks(t *testing.T){
 web:=t.TempDir()
 private:=privateBackupTestDir(t)
 t.Setenv("ANALYZER_BACKUP_DIR",private)
 t.Setenv("ANALYZER_PUBLIC_ROOT",web)
 safe:=filepath.Join(private,"meshcore-analyzer-backup_20261020.sql")
 if e:=os.WriteFile(safe,[]byte("SQL dump placeholder, only file metadata are listed"),0600);e!=nil{t.Fatal(e)}
 // Windows does not expose POSIX 0644 through os.FileMode. The equivalent
 // permission rejection remains covered on Unix, which is the live target.
 if runtime.GOOS!="windows" {
  if e:=os.WriteFile(filepath.Join(private,"secret.sql"),[]byte("NOT PRIVATE"),0644);e!=nil{t.Fatal(e)}
 }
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
 if runtime.GOOS!="windows" {
  t.Setenv("ANALYZER_BACKUP_DIR",private)
  // Group-read alone leaks directory entry names, even without traverse.
  if e:=os.Chmod(private,0740);e!=nil{t.Fatal(e)}
  if _,e:=readBackupOverview();e==nil{t.Fatal("group-readable backup directory accepted")}
  if e:=os.Chmod(private,0750);e!=nil{t.Fatal(e)}
  if _,e:=readBackupOverview();e==nil{t.Fatal("group-traversable backup directory accepted")}
  if e:=os.Chmod(private,0755);e!=nil{t.Fatal(e)}
  if _,e:=readBackupOverview();e==nil{t.Fatal("world-accessible backup directory accepted")}
  if e:=os.Chmod(private,0700);e!=nil{t.Fatal(e)}
 }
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

func TestPrivateBackupDownloadNeedsAdminStepUp(t *testing.T){
 t.Setenv("ADMIN_OTP_SECRET",strings.Repeat("b",40))
 db,s:=fixture(t)
 public:=t.TempDir()
 private:=privateBackupTestDir(t)
 t.Setenv("ANALYZER_BACKUP_DIR",private)
 t.Setenv("ANALYZER_PUBLIC_ROOT",public)
 filename:="analyzer-secure-export.sql"
 contents:=[]byte(strings.Repeat("-- MariaDB dump; no real secrets in test\n",4)+"CREATE TABLE demo (id INT);\n")
 path:=filepath.Join(private,filename)
 if e:=os.WriteFile(path,contents,0600);e!=nil{t.Fatal(e)}
 if e:=createBackupManifest(context.Background(),path);e!=nil{t.Fatal(e)}
 suffix,_:=randomHex(8)
 owner:="owner-backup-"+suffix+"@example.invalid"
 if e:=bootstrapAdmin(db.db,owner,"a long secure operator password");e!=nil{t.Fatal(e)}
 var ownerID uint64
 if e:=db.db.QueryRow("SELECT id FROM admin_accounts WHERE email=?",owner).Scan(&ownerID);e!=nil{t.Fatal(e)}
 token,_:=randomHex(32);csrf,_:=randomHex(32)
 if _,e:=db.db.Exec("INSERT INTO admin_sessions(token_hash,admin_id,csrf_hash,created_at,seen_at,expires_at) VALUES (?,?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 HOUR))",digest(token),ownerID,digest(csrf));e!=nil{t.Fatal(e)}
 cookie:=&http.Cookie{Name:adminCookie,Value:token}
 data:=backupDownloadInput{Name:filename}
 if res:=authCall(s,"POST","/api/admin/backups/download",data,nil,"");res.Code!=401{t.Fatal("anonymous backup download",res.Code)}
 if res:=authCall(s,"POST","/api/admin/backups/download",backupDownloadInput{Name:"../../secret.sql"},cookie,csrf);res.Code!=400{t.Fatal("path traversal not rejected",res.Code)}
 if res:=authCall(s,"POST","/api/admin/backups/download",data,cookie,"wrong");res.Code!=403{t.Fatal("download without CSRF",res.Code)}
 if res:=authCall(s,"POST","/api/admin/backups/download",data,cookie,csrf);res.Code!=403{t.Fatal("download without reauthentication",res.Code)}
 if _,e:=db.db.Exec("INSERT INTO admin_stepup_grants(session_hash,expires_at) VALUES (?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 5 MINUTE))",digest(token));e!=nil{t.Fatal(e)}
 ok:=authCall(s,"POST","/api/admin/backups/download",data,cookie,csrf)
 if ok.Code!=200||ok.Body.String()!=string(contents){t.Fatalf("private backup download invalid: %d %q",ok.Code,ok.Body.String())}
 if ok.Header().Get("Cache-Control")!="no-store"||ok.Header().Get("Content-Disposition")==""{t.Fatal("unsafe backup download headers")}
 var audit int
 if e:=db.db.QueryRow("SELECT COUNT(*) FROM security_audit WHERE admin_id=? AND event_type='admin_backup_download_started'",ownerID).Scan(&audit);e!=nil||audit!=1{t.Fatal("backup audit not recorded",e,audit)}
 // Corrupted SQL must never download, even with a fresh Step-up grant.
 if _,e:=db.db.Exec("INSERT INTO admin_stepup_grants(session_hash,expires_at) VALUES (?,DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 5 MINUTE))",digest(token));e!=nil{t.Fatal(e)}
 corrupt:=append([]byte(nil),contents...)
 corrupt[0]='!'
 if e:=os.WriteFile(path,corrupt,0600);e!=nil{t.Fatal(e)}
 denied:=authCall(s,"POST","/api/admin/backups/download",data,cookie,csrf)
 if denied.Code!=422{t.Fatalf("corrupt backup download not denied: %d %s",denied.Code,denied.Body.String())}
 var grants int
 if e:=db.db.QueryRow("SELECT COUNT(*) FROM admin_stepup_grants WHERE session_hash=?",digest(token)).Scan(&grants);e!=nil||grants!=1{t.Fatal("failed checksum consumed valid Step-up grant",e,grants)}
 if _,e:=db.db.Exec("DELETE FROM admin_stepup_grants WHERE session_hash=?",digest(token));e!=nil{t.Fatal(e)}
}

func TestAuditorCannotReadVerifyOrDownloadPrivateBackups(t *testing.T) {
 db,s:=fixture(t)
 id,_:=randomHex(7)
 email:="auditor-backups-"+id+"@example.invalid"
 if e:=bootstrapAdmin(db.db,email,"valid separate auditor test password");e!=nil{t.Fatal(e)}
 var account uint64
 if e:=db.db.QueryRow("SELECT id FROM admin_accounts WHERE email=?",email).Scan(&account);e!=nil{t.Fatal(e)}
 if _,e:=db.db.Exec("UPDATE admin_accounts SET role='auditor' WHERE id=?",account);e!=nil{t.Fatal(e)}
 token,_:=randomHex(32)
 csrf,_:=randomHex(32)
 if _,e:=db.db.Exec("INSERT INTO admin_sessions(token_hash,admin_id,csrf_hash,created_at,seen_at,expires_at) VALUES (?,?,?,UTC_TIMESTAMP(6),UTC_TIMESTAMP(6),DATE_ADD(UTC_TIMESTAMP(6),INTERVAL 1 HOUR))",digest(token),account,digest(csrf));e!=nil{t.Fatal(e)}
 cookie:=&http.Cookie{Name:adminCookie,Value:token}
 for _,tc:=range []struct{method,path string;data backupDownloadInput}{
  {"GET","/api/admin/backups",backupDownloadInput{}},
  {"POST","/api/admin/backups/verify",backupDownloadInput{Name:"private.sql"}},
  {"POST","/api/admin/backups/download",backupDownloadInput{Name:"private.sql"}},
 }{
  res:=authCall(s,tc.method,tc.path,tc.data,cookie,csrf)
  if res.Code!=403{t.Fatalf("auditor unexpectedly accessed %s %s: %d",tc.method,tc.path,res.Code)}
 }
}
