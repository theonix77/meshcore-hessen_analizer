package main

import (
 "context"
 "crypto/x509"
 "database/sql"
 "os"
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
 badHost:=cfg.Clone();badHost.TLS.ServerName="forged-db.invalid"
 if err=connect(badHost);err==nil{t.Fatal("wrong DB TLS hostname accepted")}
 untrusted:=cfg.Clone();untrusted.TLS.RootCAs=x509.NewCertPool()
 if err=connect(untrusted);err==nil{t.Fatal("untrusted MariaDB certificate accepted")}
}
