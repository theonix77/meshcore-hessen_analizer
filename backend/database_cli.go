package main

import (
 "context"
 "database/sql"
 "errors"
 "fmt"
 "os"
 "os/exec"
 "path/filepath"
 "regexp"
 "runtime"
 "strings"
 "time"
)

// Backup/restore is strictly an offline operator CLI workflow. The public API
// never receives a database dump or destructive restore command.
var dbIdentifier=regexp.MustCompile("^[A-Za-z0-9_]{1,64}$")

func optionFileValue(s string)(string,error){
 if strings.ContainsAny(s,"\r\n\x00") {return "",errors.New("invalid database option")}
 return "\""+strings.ReplaceAll(strings.ReplaceAll(s,"\\","\\\\"),"\"","\\\"")+"\"",nil
}
func temporaryDBOptions() (string,func(),error){
 host:=os.Getenv("DB_HOST");if host==""{host="127.0.0.1"}
 if host!="127.0.0.1" && host!="localhost" && host!="::1" {
  return "",nil,errors.New("database CLI tool permits local database host only")
 }
 if os.Getenv("DB_TLS_MODE")!="disabled" {
  return "",nil,errors.New("CLI tool requires explicitly local DB_TLS_MODE=disabled; other modes need separately validated deployment")
 }
 port:=os.Getenv("DB_PORT");if port==""{port="3306"}
 user:=os.Getenv("DB_USER");password:=os.Getenv("DB_PASSWORD")
 if user=="" || password=="" {return "",nil,errors.New("DB_USER and DB_PASSWORD required")}
 fields:=map[string]string{"host":host,"port":port,"user":user,"password":password,"protocol":"tcp"}
 lines:=[]string{"[client]"}
 for _,key:=range []string{"host","port","user","password","protocol"} {
  v,e:=optionFileValue(fields[key]);if e!=nil{return "",nil,e}
  lines=append(lines,key+"="+v)
 }
 dir,e:=os.MkdirTemp("","meshcore-analyzer-cli-")
 if e!=nil{return "",nil,e}
 clean:=func(){_ = os.RemoveAll(dir)}
 file:=filepath.Join(dir,"my.cnf")
 if e=os.WriteFile(file,[]byte(strings.Join(lines,"\n")+"\n"),0600);e!=nil {clean();return "",nil,e}
 return file,clean,nil
}
// Verify that a dump/restore concerns an initialized Analyzer schema.
// Exit codes from external database clients alone do not prove correct data placement.
func verifyAnalyzerSchema(ctx context.Context) error {
 cfg,err:=mysqlConfig()
 if err!=nil{return err}
 db,err:=sql.Open("mysql",cfg.FormatDSN())
 if err!=nil{return err}
 defer db.Close()
 if err=db.PingContext(ctx);err!=nil{return err}
 var version int
 if err=db.QueryRowContext(ctx,"SELECT version FROM schema_version WHERE version=1").Scan(&version);err!=nil {
  return fmt.Errorf("Analyzer schema verification failed: %w",err)
 }
 var tables int
 err=db.QueryRowContext(ctx,"SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE() AND table_name IN ('admin_accounts','service_events','schema_version')").Scan(&tables)
 if err!=nil{return err}
 if tables!=3{return fmt.Errorf("Analyzer schema verification: expected three core tables, got %d",tables)}
 return nil
}
// A restore file is executable SQL. A suffix in DB_NAME does NOT sandbox SQL.
// Refuse to run it unless the connected account has only target-schema grants.
// This is defense in depth; use a dedicated disposable database and user.
func verifyRestorePrivileges(ctx context.Context,name string) error {
 cfg,err:=mysqlConfig()
 if err!=nil{return err}
 db,err:=sql.Open("mysql",cfg.FormatDSN())
 if err!=nil{return err}
 defer db.Close()
 rows,err:=db.QueryContext(ctx,"SHOW GRANTS")
 if err!=nil{return fmt.Errorf("restore privileges cannot be verified: %w",err)}
 defer rows.Close()
 hasSchemaGrant:=false
 allowedScope:=" ON `"+name+"`."
 for rows.Next(){
  var grant string
  if err=rows.Scan(&grant);err!=nil{return err}
  normalized:=strings.ToUpper(grant)
  if strings.Contains(normalized,"WITH GRANT OPTION"){
   return errors.New("restore user must not have GRANT OPTION")
  }
  if strings.HasPrefix(normalized,"GRANT USAGE ON *.* TO "){continue}
  if !strings.HasPrefix(normalized,"GRANT ") || !strings.Contains(grant,allowedScope){
   return errors.New("restore refused: database user has privileges outside the isolated target schema or unverified roles")
  }
  hasSchemaGrant=true
 }
 if err=rows.Err();err!=nil{return err}
 if !hasSchemaGrant{return errors.New("restore refused: no target-schema grants")}
 return nil
}
// Never let the offline backup command write into an arbitrary absolute path.
// Only an explicitly configured private directory outside the public webroot
// is valid. Restore remains operator-only and restricted to disposable DBs.
func validatedBackupDestination(path string) error {
 root,err:=privateBackupRoot()
 if err!=nil{return fmt.Errorf("unsafe backup directory: %w",err)}
 parent:=filepath.Clean(filepath.Dir(path))
 if runtime.GOOS=="windows" {
  if !strings.EqualFold(parent,root){return errors.New("backup target outside configured private directory")}
 } else if parent!=root {
  return errors.New("backup target outside configured private directory")
 }
 if !backupName.MatchString(filepath.Base(path)) {
  return errors.New("backup filename must be a simple .sql basename")
 }
 return nil
}
func databaseTool(action,path string,confirm bool) error {
 name:=os.Getenv("DB_NAME")
 if !dbIdentifier.MatchString(name){return errors.New("Invalid DB_NAME; only explicit application database identifiers allowed")}
 if !filepath.IsAbs(path) {return errors.New("backup/restore filename must be an absolute path")}
 if action=="backup" {if err:=validatedBackupDestination(path);err!=nil{return err}}
 if action=="restore" && (!confirm || !(strings.HasSuffix(name,"_restore")||strings.HasSuffix(name,"_test"))) {
  return errors.New("restore is restricted to separately provisioned *_test or *_restore databases with explicit confirmation")
 }
 if action!="backup" && action!="restore"{return errors.New("unknown database action")}
 defaults,cleanup,err:=temporaryDBOptions()
 if err!=nil{return err}
 defer cleanup()
 ctx,cancel:=context.WithTimeout(context.Background(),5*time.Minute)
 defer cancel()
 if action=="backup" {if err=verifyAnalyzerSchema(ctx);err!=nil{return fmt.Errorf("refusing backup without verified source schema: %w",err)}}
 if action=="restore" {if err=verifyRestorePrivileges(ctx,name);err!=nil{return err}}
 if action=="backup" {
  output,err:=os.OpenFile(path,os.O_CREATE|os.O_EXCL|os.O_WRONLY,0600)
  if err!=nil{return err}
  defer output.Close()
  command:=exec.CommandContext(ctx,"mariadb-dump",
   "--defaults-file="+defaults,"--single-transaction","--quick","--skip-lock-tables",
   "--default-character-set=utf8mb4",name)
  command.Stdout=output
  command.Stderr=nil // avoid disclosing credentials in public logs
  if err=command.Run();err!=nil{
   _=output.Close();_ = os.Remove(path)
   return fmt.Errorf("database backup failed: %w",err)
  }
  if err=output.Sync();err!=nil {_=output.Close();_ = os.Remove(path);return err}
  if err=output.Close();err!=nil{return err}
  if err=createBackupManifest(ctx,path);err!=nil{
   return fmt.Errorf("backup saved but checksum manifest could not be created: %w",err)
  }
  return nil
 }
 input,err:=os.Open(path);if err!=nil{return err}
 defer input.Close()
 stat,err:=input.Stat();if err!=nil{return err}
 if !stat.Mode().IsRegular() || stat.Size()<100 {return errors.New("restore requires an existing nonempty regular SQL dump file")}
 command:=exec.CommandContext(ctx,"mariadb","--defaults-file="+defaults,"--default-character-set=utf8mb4",name)
 command.Stdin=input
 command.Stdout=nil
 command.Stderr=nil
 if err=command.Run();err!=nil{return fmt.Errorf("test database restore failed: %w",err)}
 if err=verifyAnalyzerSchema(ctx);err!=nil{return fmt.Errorf("restore command completed but target schema is invalid: %w",err)}
 return nil
}
