package main

import (
 "context"
 "crypto/sha256"
 "database/sql"
 "encoding/hex"
 "encoding/json"
 "errors"
 "fmt"
 "io"
 "os"
 "path/filepath"
 "regexp"
 "runtime"
 "strings"
 "time"
)

type backupManifest struct {
 Version int `json:"version"`
 Filename string `json:"filename"`
 CreatedAt time.Time `json:"created_at"`
 SchemaVersion int `json:"schema_version"`
 Size int64 `json:"size"`
 SHA256 string `json:"sha256"`
}

var sha256Pattern=regexp.MustCompile(`^[0-9a-f]{64}$`)

// A checksum detects accidental damage, but is not proof of authenticity:
// an attacker who can alter both SQL and manifest can also replace the hash.
func createBackupManifest(ctx context.Context,path string) error {
 name:=filepath.Base(path)
 if !backupName.MatchString(name){return errors.New("backup file name must be a simple .sql basename")}
 file,err:=os.Open(path);if err!=nil{return err}
 hash:=sha256.New()
 bytes,err:=io.Copy(hash,file)
 _=file.Close()
 if err!=nil{return err}
 if bytes<100 {return errors.New("backup is unexpectedly small")}
 cfg,err:=mysqlConfig();if err!=nil{return err}
 db,err:=sql.Open("mysql",cfg.FormatDSN());if err!=nil{return err}
 defer db.Close()
 var version int
 if err=db.QueryRowContext(ctx,"SELECT COALESCE(MAX(version),0) FROM schema_version").Scan(&version);err!=nil{return err}
 if version<1{return errors.New("invalid source schema version")}
 data,err:=json.Marshal(backupManifest{
  Version:1,Filename:name,CreatedAt:time.Now().UTC(),SchemaVersion:version,
  Size:bytes,SHA256:hex.EncodeToString(hash.Sum(nil)),
 });if err!=nil{return err}
 target:=path+".meta.json"
 out,err:=os.OpenFile(target,os.O_CREATE|os.O_EXCL|os.O_WRONLY,0600)
 if err!=nil{return err}
 if _,err=out.Write(append(data,'\n'));err!=nil{_ = out.Close();_ = os.Remove(target);return err}
 if err=out.Sync();err!=nil{_ = out.Close();_ = os.Remove(target);return err}
 return out.Close()
}

func parseBackupManifest(root *os.Root,name string,info os.FileInfo)(backupManifest,error){
 var meta backupManifest
 if !backupName.MatchString(name){return meta,errors.New("invalid backup basename")}
 filename:=name+".meta.json"
 // Reject symlinks before opening, and verify the opened descriptor still
 // identifies the same private regular file. os.Root prevents path escapes,
 // but an in-root symlink must not silently substitute the manifest.
 before,err:=root.Lstat(filename);if err!=nil{return meta,err}
 if !before.Mode().IsRegular() || before.Size()<=0 || before.Size()>4096 {
  return meta,errors.New("invalid backup manifest file")
 }
 if runtime.GOOS!="windows" && before.Mode().Perm()&0077!=0 {
  return meta,errors.New("backup manifest permissions are too broad")
 }
 source,err:=root.Open(filename);if err!=nil{return meta,err}
 defer source.Close()
 stat,err:=source.Stat();if err!=nil{return meta,err}
 if !stat.Mode().IsRegular() || !os.SameFile(before,stat) || stat.Size()<=0 || stat.Size()>4096{
  return meta,errors.New("backup manifest replaced while opening")
 }
 if err=json.NewDecoder(io.LimitReader(source,4096)).Decode(&meta);err!=nil{return meta,err}
 if meta.Version!=1 || meta.Filename!=name || meta.Size!=info.Size() ||
  meta.SchemaVersion<1 || !sha256Pattern.MatchString(meta.SHA256) ||
  meta.CreatedAt.IsZero() || meta.CreatedAt.After(time.Now().Add(time.Hour)) {
  return meta,errors.New("backup manifest does not match file metadata")
 }
 return meta,nil
}

func verifyBackupChecksum(root *os.Root,name string)(backupManifest,bool,error){
 var empty backupManifest
 if !backupName.MatchString(name){return empty,false,errors.New("invalid backup name")}
 before,err:=root.Lstat(name)
 if err!=nil{return empty,false,err}
 if !before.Mode().IsRegular(){return empty,false,errors.New("not a regular backup file")}
 if runtime.GOOS!="windows" && before.Mode().Perm()&0077!=0{return empty,false,errors.New("backup file permissions are too broad")}
 if before.Size()<=0||before.Size()>128*1024*1024{return empty,false,errors.New("file too large for browser checksum verification")}
 manifest,err:=parseBackupManifest(root,name,before)
 if err!=nil{return empty,false,err}
 file,err:=root.Open(name);if err!=nil{return empty,false,err}
 defer file.Close()
 info,err:=file.Stat()
 if err!=nil||!info.Mode().IsRegular()||!os.SameFile(before,info){return empty,false,errors.New("backup replaced while verifying")}
 hash:=sha256.New()
 bytes,err:=io.Copy(hash,io.LimitReader(file,manifest.Size+1))
 if err!=nil{return empty,false,err}
 actual:=hex.EncodeToString(hash.Sum(nil))
 return manifest,bytes==manifest.Size && strings.EqualFold(actual,manifest.SHA256),nil
}

func backupIntegritySummary(m backupManifest,matched bool) string {
 if !matched {return fmt.Sprintf("Abweichung von der Prüfsumme des %d-Byte-Backups",m.Size)}
 return "SHA256 stimmt mit dem privaten Betreiber-Manifest überein; SQL-Restore nicht geprüft"
}
