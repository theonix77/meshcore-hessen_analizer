package main

import (
 "context"
 "crypto/x509"
 "database/sql"
 "os"
 "strings"
 "testing"
 "time"

 mysql "github.com/go-sql-driver/mysql"
)

// Run only inside the intentionally isolated Compose TLS test service.
// Requires a real TLS session; rejects wrong names and unknown CAs.
func TestComposeDatabaseTLSLive(t *testing.T) {
 if os.Getenv("ANALYZER_COMPOSE_TLS_TEST")!="1" { t.Skip("requires isolated Compose MariaDB 11.4") }
 cfg,err:=mysqlConfig();if err!=nil{t.Fatal(err)}
 if cfg.TLS==nil || cfg.TLS.InsecureSkipVerify || cfg.TLS.ServerName!="db" {t.Fatal("verified Docker TLS config required")}
 connect:=func(c *mysql.Config) error {
  connector,e:=mysql.NewConnector(c);if e!=nil{return e}
  db:=sql.OpenDB(connector);defer db.Close()
  ctx,cancel:=context.WithTimeout(context.Background(),10*time.Second);defer cancel()
  if e=db.PingContext(ctx);e!=nil{return e}
  var field,cipher string
  if e=db.QueryRowContext(ctx,"SHOW SESSION STATUS LIKE 'Ssl_cipher'").Scan(&field,&cipher);e!=nil{return e}
  if cipher=="" {t.Error("MariaDB session cipher is empty")}
  return nil
 }
 if err=connect(cfg);err!=nil{t.Fatalf("valid certificate cannot connect: %v",err)}
 plaintext:=cfg.Clone()
 plaintext.TLS=nil
 plaintext.TLSConfig="false"
 if err=connect(plaintext);err==nil{
  t.Fatal("MariaDB accepted plaintext even with require_secure_transport=ON")
 }
 // The official image initially grants ALL on analyzer.*. The initialization
 // SQL must reduce effective privileges; persistent old volumes do not rerun it.
 connector,e:=mysql.NewConnector(cfg);if e!=nil{t.Fatal(e)}
 checkedDB:=sql.OpenDB(connector)
 defer checkedDB.Close()
 ctx,cancel:=context.WithTimeout(context.Background(),10*time.Second)
 defer cancel()
 var setting,value string
 if e=checkedDB.QueryRowContext(ctx,"SHOW GLOBAL VARIABLES LIKE 'require_secure_transport'").Scan(&setting,&value);e!=nil{
  t.Fatalf("cannot read MariaDB transport requirement: %v",e)
 }
 if !strings.EqualFold(value,"ON"){t.Fatalf("MariaDB require_secure_transport not enabled: %q",value)}
 var schemaVersion int
 if e=checkedDB.QueryRowContext(ctx,"SELECT COALESCE(MAX(version),0) FROM schema_version").Scan(&schemaVersion);e!=nil || schemaVersion!=5{
  t.Fatalf("restricted DB user has not completed migrations 001..005: version %d, err %v",schemaVersion,e)
 }
 rows,e:=checkedDB.QueryContext(ctx,"SHOW GRANTS")
 if e!=nil{t.Fatalf("cannot verify MariaDB least-privilege grants: %v",e)}
 seenSchema:=false
 for rows.Next(){
  var grant string
  if e=rows.Scan(&grant);e!=nil{break}
  g:=strings.ToUpper(grant)
  if strings.HasPrefix(g,"GRANT USAGE ON *.*"){continue}
  if strings.Contains(g," ALL PRIVILEGES ")||strings.Contains(g," GRANT OPTION")||
   strings.Contains(g," DROP")||strings.Contains(g," FILE")||
   !strings.Contains(grant,"ON `analyzer`.*") {
   t.Error("database account grants exceed the intended analyzer schema and privileges")
  }
  seenSchema=true
 }
 if e==nil{e=rows.Err()}
 rows.Close()
 if e!=nil{t.Fatalf("reading MariaDB grants failed: %v",e)}
 if !seenSchema{t.Fatal("no analyzer-scoped grants found")}
 badHost:=cfg.Clone();badHost.TLS.ServerName="forged-db.invalid"
 if err=connect(badHost);err==nil{t.Fatal("wrong DB TLS hostname accepted")}
 untrusted:=cfg.Clone();untrusted.TLS.RootCAs=x509.NewCertPool()
 if err=connect(untrusted);err==nil{t.Fatal("untrusted MariaDB certificate accepted")}
}
