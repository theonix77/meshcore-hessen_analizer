package main

import (
 "encoding/json"
 "regexp"
 "os"
 "path/filepath"
 "strings"
 "testing"
)

// Static contract only. A real Docker+MariaDB test is additionally required.
func TestComposeSecurityWiring(t *testing.T) {
 project:=filepath.Join("..","compose.yaml")
 contents,err:=os.ReadFile(project)
 if err!=nil{t.Fatal(err)}
 compose:=string(contents)
 checks:=[]string{
  "DB_HOST: db",
  "DB_TLS_MODE: required",
  "DB_TLS_CA_FILE: /run/meshcore-db-tls/ca.crt",
  "--require-secure-transport=ON",
  "./deploy/compose/least-privilege.sql",
  "internal: true",
  "networks: [private, outbound]",
 }
 for _,line:=range checks{if !strings.Contains(compose,line){t.Errorf("missing Compose TLS/security wiring: %s",line)}}
 if strings.Contains(compose,"DB_TLS_MODE: disabled") {t.Fatal("Compose enables plaintext MySQL")}
 if strings.Contains(compose,"/run/meshcore-tls-source/ca.key"){t.Fatal("private CA signing key shared with Docker")}
 ignoreData,err:=os.ReadFile(filepath.Join("..",".dockerignore"))
 if err!=nil{t.Fatal("missing Docker build context exclusion:",err)}
 if !strings.Contains(string(ignoreData),".local-compose-tls/"){t.Fatal("private CA keys exposed to Docker build context")}
 if !strings.Contains(string(ignoreData),".git/"){t.Fatal("Git history included in Docker build context")}
 for _,p:=range []string{
  filepath.Join("..","deploy","compose","least-privilege.sql"),
  filepath.Join("..","deploy","compose","db-entrypoint.sh"),
  filepath.Join("..","deploy","compose","generate-tls.sh"),
 } {
  if _,err:=os.Stat(p);err!=nil{t.Errorf("Compose dependency missing %s: %v",p,err)}
 }
}

 
// A registered live test must not be silently skipped by Compose's -run filter.
// Both the MariaDB TLS/grants test and the transactional CRUD test are required.
func TestComposeTLSProfileSelectsAllLiveTests(t *testing.T) {
 data,err:=os.ReadFile(filepath.Join("..","compose.yaml"))
 if err!=nil {t.Fatal(err)}
 // Repository checkouts use CRLF on Windows; the YAML structure is identical.
 contents:=strings.ReplaceAll(string(data),"\r\n","\n")
 start:=strings.Index(contents,"\n  tls-test:\n")
 if start<0 {t.Fatal("Compose tls-test service missing")}
 for _,line:=range strings.Split(contents[start:],"\n") {
  field:=strings.TrimSpace(line)
  if !strings.HasPrefix(field,"command: [") {continue}
  var command []string
  if err=json.Unmarshal([]byte(strings.TrimPrefix(field,"command: ")),&command);err!=nil {t.Fatalf("invalid test command: %v",err)}
  if len(command)<4 || command[0]!="go" || command[1]!="test" || command[2]!="-run" {t.Fatalf("unexpected Compose test command: %v",command)}
  selected,err:=regexp.Compile(command[3])
  if err!=nil {t.Fatal(err)}
  for _,name:=range []string{"TestComposeDatabaseTLSLive","TestComposeApplicationCRUD"} {
   if !selected.MatchString(name) {t.Errorf("required live test %s is excluded by -run %q",name,command[3])}
  }
  if selected.MatchString("TestUnrelatedToCompose") {t.Errorf("Compose -run filter unexpectedly selects unrelated tests: %q",command[3])}
  return
 }
 t.Fatal("Compose tls-test go test command missing")
}
