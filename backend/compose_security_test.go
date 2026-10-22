package main

import (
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
