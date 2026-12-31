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
 if e=checkedDB.QueryRowContext(ctx,"SELECT COALESCE(MAX(version),0) FROM schema_version").Scan(&schemaVersion);e!=nil || schemaVersion!=27{
  t.Fatalf("restricted DB user has not completed migrations 001..026: version %d, err %v",schemaVersion,e)
 }
 rows,e:=checkedDB.QueryContext(ctx,"SHOW GRANTS")
 if e!=nil{t.Fatalf("cannot verify MariaDB least-privilege grants: %v",e)}
 var grants []string
 for rows.Next(){
  var grant string
  if e=rows.Scan(&grant);e!=nil{break}
  grants=append(grants,grant)
 }
 if e==nil{e=rows.Err()}
 rows.Close()
 if e!=nil{t.Fatalf("reading MariaDB grants failed: %v",e)}
 if e=validateApplicationGrants(grants);e!=nil{
  t.Fatalf("MariaDB app privileges differ from the required least-privilege policy: %v",e)
 }
 badHost:=cfg.Clone();badHost.TLS.ServerName="forged-db.invalid"
 if err=connect(badHost);err==nil{t.Fatal("wrong DB TLS hostname accepted")}
 untrusted:=cfg.Clone();untrusted.TLS.RootCAs=x509.NewCertPool()
 if err=connect(untrusted);err==nil{t.Fatal("untrusted MariaDB certificate accepted")}
}

 
// Uses ONLY the isolated Compose database. All changes are made inside one
// transaction, which is always rolled back. This tests the real DB user,
// rather than inferring DML capabilities from SHOW GRANTS alone.
func TestComposeApplicationCRUD(t *testing.T) {
 if os.Getenv("ANALYZER_COMPOSE_TLS_TEST")!="1" {
  t.Skip("requires isolated Compose MariaDB 11.4")
 }
 cfg,err:=mysqlConfig()
 if err!=nil{t.Fatal(err)}
 if cfg.TLS==nil || cfg.TLS.InsecureSkipVerify{t.Fatal("authenticated MariaDB TLS required")}
 connector,err:=mysql.NewConnector(cfg)
 if err!=nil{t.Fatal(err)}
 db:=sql.OpenDB(connector)
 defer db.Close()
 ctx,cancel:=context.WithTimeout(context.Background(),15*time.Second)
 defer cancel()
 tx,err:=db.BeginTx(ctx,nil)
 if err!=nil{t.Fatal(err)}
 defer tx.Rollback()
 result,err:=tx.ExecContext(ctx,"INSERT INTO service_events(occurred_at,kind) VALUES (UTC_TIMESTAMP(6),?)","r1_crud_test")
 if err!=nil{t.Fatalf("INSERT denied for application user: %v",err)}
 id,err:=result.LastInsertId()
 if err!=nil || id<1{t.Fatalf("INSERT id invalid: %d %v",id,err)}
 var kind string
 if err=tx.QueryRowContext(ctx,"SELECT kind FROM service_events WHERE id=?",id).Scan(&kind);err!=nil || kind!="r1_crud_test"{
  t.Fatalf("SELECT denied or incorrect: %q %v",kind,err)
 }
 result,err=tx.ExecContext(ctx,"UPDATE service_events SET kind=? WHERE id=?","r1_crud_updated",id)
 if err!=nil{t.Fatalf("UPDATE denied for application user: %v",err)}
 changed,err:=result.RowsAffected()
 if err!=nil || changed!=1{t.Fatalf("UPDATE did not affect one test row: %d %v",changed,err)}
 result,err=tx.ExecContext(ctx,"DELETE FROM service_events WHERE id=?",id)
 if err!=nil{t.Fatalf("DELETE denied for application user: %v",err)}
 changed,err=result.RowsAffected()
 if err!=nil || changed!=1{t.Fatalf("DELETE did not affect one test row: %d %v",changed,err)}
 // Do not COMMIT: even a successful isolated test leaves no test row.
}
