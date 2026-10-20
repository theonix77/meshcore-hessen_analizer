package main

import (
 "errors"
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
 for _,entry:=range entries {
  if len(result.Backups)>=50{break}
  if !backupName.MatchString(entry.Name())||entry.Type()&os.ModeSymlink!=0{continue}
  // Lstat, not Stat: a link planted under the private directory must never be followed.
  info,e:=os.Lstat(filepath.Join(root,entry.Name()))
  if e!=nil||!info.Mode().IsRegular(){continue}
  if runtime.GOOS!="windows" && info.Mode().Perm()&0077!=0 {continue}
  result.Backups=append(result.Backups,backupInfo{
   Name:entry.Name(),Bytes:info.Size(),Modified:info.ModTime().UTC(),
   Format:"SQL-Datei (Inhalt nicht validiert)",Integrity:"nicht_verifiziert",
  })
 }
 result.Status="verfügbar"
 return result,nil
}
func (s *server) registerBackupRoutes(mux *http.ServeMux){
 mux.HandleFunc("GET /api/admin/backups",s.protected(func(w http.ResponseWriter,r *http.Request,_ adminSession){
  status,e:=readBackupOverview()
  if e!=nil{http.Error(w,"Privater Backup-Speicher nicht sicher konfiguriert",503);return}
  writeJSON(w,status)
 },false))
}
