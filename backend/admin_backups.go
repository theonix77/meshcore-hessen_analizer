package main

import (
 "crypto/sha256"
 "database/sql"
 "encoding/hex"
 "errors"
 "fmt"
 "io"
 "net/http"
 "os"
 "path/filepath"
 "regexp"
 "runtime"
 "strings"
 "time"
)

// Only private operator-selected directories may be inspected. Never allow a
// filename, SQL command, upload path or restore target in HTTP parameters.
var backupName=regexp.MustCompile(`^[A-Za-z0-9][A-Za-z0-9_-]{0,99}\.sql$`)

type backupInfo struct {
 Name string `json:"name"`
 Bytes int64 `json:"bytes"`
 Modified time.Time `json:"modified"`
 Format string `json:"format"`
 Integrity string `json:"integrity"`
 CreatedAt *time.Time `json:"created_at,omitempty"`
 SchemaVersion *int `json:"schema_version,omitempty"`
}
type backupOverview struct {
 Status string `json:"status"`
 Backups []backupInfo `json:"backups"`
}

func privateBackupRoot() (string,error){
 raw:=os.Getenv("ANALYZER_BACKUP_DIR")
 public:=os.Getenv("ANALYZER_PUBLIC_ROOT")
 if raw==""||public=="" {return "",errors.New("private backup directory and public root must be explicitly configured")}
 if !filepath.IsAbs(raw)||!filepath.IsAbs(public) {return "",errors.New("backup and public roots must be absolute")}
 dir,e:=filepath.EvalSymlinks(raw);if e!=nil{return "",e}
 web,e:=filepath.EvalSymlinks(public);if e!=nil{return "",e}
 dirInfo,e:=os.Stat(dir);if e!=nil||!dirInfo.IsDir(){return "",errors.New("backup path is not a directory")}
 if runtime.GOOS!="windows" && !privateBackupDirModeAllowed(dirInfo.Mode()) {
  return "",fmt.Errorf("private backup directory permits untrusted users (mode %04o)",dirInfo.Mode().Perm())
 }
 webInfo,e:=os.Stat(web);if e!=nil||!webInfo.IsDir(){return "",errors.New("public path is not a directory")}
 rel,e:=filepath.Rel(web,dir);if e!=nil{return "",e}
 if runtime.GOOS=="windows"{rel=strings.ToLower(rel)}
 if rel=="." || (rel!=".."&&!strings.HasPrefix(rel,".."+string(filepath.Separator))) {
  return "",errors.New("backup directory may not be inside the public webroot")
 }
 return dir,nil
}

func readBackupOverview()(backupOverview,error){
 result:=backupOverview{Status:"nicht_konfiguriert",Backups:[]backupInfo{}}
 root,e:=privateBackupRoot()
 if e!=nil{
  if os.Getenv("ANALYZER_BACKUP_DIR")=="" || os.Getenv("ANALYZER_PUBLIC_ROOT")=="" {return result,nil}
  return result,e
 }
 entries,e:=os.ReadDir(root);if e!=nil{return result,e}
 scoped,e:=os.OpenRoot(root);if e!=nil{return result,e}
 defer scoped.Close()
 for _,entry:=range entries {
  if len(result.Backups)>=50{break}
  if !backupName.MatchString(entry.Name())||entry.Type()&os.ModeSymlink!=0{continue}
  // Lstat, not Stat: a link planted under the private directory must never be followed.
  info,e:=os.Lstat(filepath.Join(root,entry.Name()))
  if e!=nil||!info.Mode().IsRegular(){continue}
  if runtime.GOOS!="windows" && info.Mode().Perm()&0077!=0 {continue}
  item:=backupInfo{
   Name:entry.Name(),Bytes:info.Size(),Modified:info.ModTime().UTC(),
   Format:"SQL-Datei (Inhalt nicht validiert)",Integrity:"nicht_verifiziert",
  }
  if manifest,err:=parseBackupManifest(scoped,entry.Name(),info);err==nil{
   item.Format="SQL-Datei mit privatem Betreiber-Manifest"
   item.Integrity="Prüfsumme vorhanden (noch nicht nachgerechnet)"
   item.CreatedAt=&manifest.CreatedAt
   version:=manifest.SchemaVersion
   item.SchemaVersion=&version
  }
  result.Backups=append(result.Backups,item)
 }
 result.Status="verfügbar"
 return result,nil
}
func (s *server) registerBackupRoutes(mux *http.ServeMux){
 mux.HandleFunc("POST /api/admin/backups/verify",s.protected(s.verifyBackup,true))
 mux.HandleFunc("POST /api/admin/backups/download",s.protected(s.downloadBackup,true))
 mux.HandleFunc("GET /api/admin/backups",s.protected(func(w http.ResponseWriter,r *http.Request,_ adminSession){
  status,e:=readBackupOverview()
  if e!=nil{http.Error(w,"Privater Backup-Speicher nicht sicher konfiguriert",503);return}
  writeJSON(w,status)
 },false))
}

type backupDownloadInput struct{ Name string `json:"name"` }
const maxWebBackupBytes int64=64*1024*1024

func (s *server) downloadBackup(w http.ResponseWriter,r *http.Request,sess adminSession){
 var input backupDownloadInput
 if readBody(r,&input)!=nil || !backupName.MatchString(input.Name){
  http.Error(w,"Ungültiger Backup-Dateiname",400);return
 }
 allowed,e:=s.limit(r.Context(),"backup-download:"+stringID(sess.id),3,true)
 if adminRateLimitRejected(w,e,allowed,"Downloadlimit erreicht"){return}
 rootDir,e:=privateBackupRoot()
 if e!=nil{http.Error(w,"Privater Backup-Speicher nicht sicher konfiguriert",503);return}
 // os.Root (Go >=1.24) prevents escape via relative paths or symlinks.
 root,e:=os.OpenRoot(rootDir)
 if e!=nil{http.Error(w,"Backup-Speicher nicht verfügbar",503);return}
 defer root.Close()
 before,e:=root.Lstat(input.Name)
 if e!=nil || !before.Mode().IsRegular(){http.Error(w,"Backup-Datei nicht verfügbar",404);return}
 if runtime.GOOS!="windows" && before.Mode().Perm()&0077!=0{
  http.Error(w,"Dateiberechtigung nicht ausreichend geschützt",403);return
 }
 file,e:=root.Open(input.Name)
 if e!=nil{http.Error(w,"Backup-Datei nicht verfügbar",404);return}
 defer file.Close()
 info,e:=file.Stat()
 if e!=nil||!info.Mode().IsRegular()||!os.SameFile(before,info){
  http.Error(w,"Backup-Datei wurde verändert oder ist unzulässig",409);return
 }
 if info.Size()==0 || info.Size()>maxWebBackupBytes{
  http.Error(w,"Datei leer oder zu groß für gesicherten Browserdownload; Betreiber-CLI nutzen",413);return
 }
 // Make a bounded immutable snapshot and match it with the private sidecar
 // BEFORE consuming step-up. Never offer unverified SQL as a trusted backup.
 manifest,e:=parseBackupManifest(root,input.Name,info)
 if e!=nil {http.Error(w,"Private Backup-Metadaten fehlen oder sind ungültig",422);return}
 payload,e:=io.ReadAll(io.LimitReader(file,maxWebBackupBytes+1))
 if e!=nil || int64(len(payload))!=info.Size() {
  http.Error(w,"Backup-Datei während des Lesens verändert oder nicht lesbar",422);return
 }
 fingerprint:=sha256.Sum256(payload)
 if hex.EncodeToString(fingerprint[:])!=manifest.SHA256 {
  s.audit(r.Context(),sess.id,"admin_backup_download_checksum_failed")
  http.Error(w,"Backup-Prüfsumme stimmt nicht mit dem privaten Manifest überein",422);return
 }
 cookie,e:=r.Cookie(adminCookie)
 if e!=nil{http.Error(w,"Nicht angemeldet",401);return}
 sessionHash:=digest(cookie.Value)
 tx,e:=s.adminDB().BeginTx(r.Context(),nil)
 if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 defer tx.Rollback()
 var expiry time.Time
 e=tx.QueryRowContext(r.Context(),"SELECT expires_at FROM admin_stepup_grants WHERE session_hash=? AND expires_at>UTC_TIMESTAMP(6) FOR UPDATE",sessionHash).Scan(&expiry)
 if errors.Is(e,sql.ErrNoRows){http.Error(w,"Erneute Passwort- und E-Mail-Bestätigung erforderlich",403);return}
 if e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),"DELETE FROM admin_stepup_grants WHERE session_hash=?",sessionHash);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if _,e=tx.ExecContext(r.Context(),"INSERT INTO security_audit(admin_id,event_type,at) VALUES (?,'admin_backup_download_started',UTC_TIMESTAMP(6))",sess.id);e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 if e=tx.Commit();e!=nil{http.Error(w,"Dienst nicht verfügbar",503);return}
 // No contents are exposed until after successful transaction commit.
 _=http.NewResponseController(w).SetWriteDeadline(time.Now().Add(5*time.Minute))
 w.Header().Set("Content-Type","application/octet-stream")
 w.Header().Set("Content-Disposition",`attachment; filename="`+input.Name+`"`)
 w.Header().Set("Content-Length",fmt.Sprintf("%d",info.Size()))
 w.Header().Set("Cache-Control","no-store")
 // A download is not a restore. Never accept SQL uploads or external target paths.
 // Send exactly the validated snapshot, not a live mutable file.
 _,_=w.Write(payload)
}

func (s *server) verifyBackup(w http.ResponseWriter,r *http.Request,sess adminSession){
 var input backupDownloadInput
 if readBody(r,&input)!=nil||!backupName.MatchString(input.Name){http.Error(w,"Ungültiger Backup-Dateiname",400);return}
 allowed,e:=s.limit(r.Context(),"backup-verify:"+stringID(sess.id),5,true)
 if adminRateLimitRejected(w,e,allowed,"Prüflimit erreicht"){return}
 rootDir,e:=privateBackupRoot()
 if e!=nil{http.Error(w,"Privater Backup-Speicher nicht sicher konfiguriert",503);return}
 root,e:=os.OpenRoot(rootDir)
 if e!=nil{http.Error(w,"Backup-Speicher nicht verfügbar",503);return}
 defer root.Close()
 manifest,matched,e:=verifyBackupChecksum(root,input.Name)
 if e!=nil{http.Error(w,"Manifest oder Sicherung nicht prüfbar (nur Dateien unter 128 MiB)",422);return}
 event:="admin_backup_checksum_failed"
 if matched{event="admin_backup_checksum_verified"}
 s.audit(r.Context(),sess.id,event)
 writeJSON(w,map[string]any{"verified":matched,"schema_version":manifest.SchemaVersion,
   "message":backupIntegritySummary(manifest,matched)})
}
