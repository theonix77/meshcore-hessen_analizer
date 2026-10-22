package main

import (
 "crypto/ecdsa"
 "crypto/elliptic"
 "crypto/rand"
 "crypto/tls"
 "crypto/x509"
 "crypto/x509/pkix"
 "encoding/pem"
 "math/big"
 "net"
 "os"
 "path/filepath"
 "testing"
 "time"
)

func testTLSCert(t *testing.T) (string,tls.Certificate) {
 return testTLSCertWithExpiry(t,time.Now().Add(time.Hour))
}
func testTLSCertWithExpiry(t *testing.T,expiry time.Time) (string,tls.Certificate) {
 t.Helper()
 caKey,err:=ecdsa.GenerateKey(elliptic.P256(),rand.Reader);if err!=nil{t.Fatal(err)}
 now:=time.Now()
 caTpl:=&x509.Certificate{SerialNumber:big.NewInt(1),Subject:pkix.Name{CommonName:"MeshCore test CA"},NotBefore:now.Add(-time.Hour),NotAfter:now.Add(time.Hour),BasicConstraintsValid:true,IsCA:true,KeyUsage:x509.KeyUsageCertSign}
 caDER,err:=x509.CreateCertificate(rand.Reader,caTpl,caTpl,&caKey.PublicKey,caKey);if err!=nil{t.Fatal(err)}
 caCert,err:=x509.ParseCertificate(caDER);if err!=nil{t.Fatal(err)}
 serverKey,err:=ecdsa.GenerateKey(elliptic.P256(),rand.Reader);if err!=nil{t.Fatal(err)}
 serverTpl:=&x509.Certificate{SerialNumber:big.NewInt(2),Subject:pkix.Name{CommonName:"db"},NotBefore:now.Add(-time.Hour),NotAfter:expiry,KeyUsage:x509.KeyUsageDigitalSignature,ExtKeyUsage:[]x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth},DNSNames:[]string{"db"}}
 serverDER,err:=x509.CreateCertificate(rand.Reader,serverTpl,caCert,&serverKey.PublicKey,caKey);if err!=nil{t.Fatal(err)}
 keyDER,err:=x509.MarshalPKCS8PrivateKey(serverKey);if err!=nil{t.Fatal(err)}
 cert,err:=tls.X509KeyPair(pem.EncodeToMemory(&pem.Block{Type:"CERTIFICATE",Bytes:serverDER}),pem.EncodeToMemory(&pem.Block{Type:"PRIVATE KEY",Bytes:keyDER}));if err!=nil{t.Fatal(err)}
 caFile:=filepath.Join(t.TempDir(),"local-ca.crt")
 if err=os.WriteFile(caFile,pem.EncodeToMemory(&pem.Block{Type:"CERTIFICATE",Bytes:caDER}),0600);err!=nil{t.Fatal(err)}
 return caFile,cert
}
func attemptHandshake(t *testing.T,cert tls.Certificate,config *tls.Config)error{
 t.Helper()
 listener,err:=net.Listen("tcp","127.0.0.1:0");if err!=nil{t.Fatal(err)}
 tlsListener:=tls.NewListener(listener,&tls.Config{Certificates:[]tls.Certificate{cert},MinVersion:tls.VersionTLS12})
 done:=make(chan struct{})
 go func(){defer close(done);c,e:=tlsListener.Accept();if e!=nil{return};defer c.Close();if tc,ok:=c.(*tls.Conn);ok{_ = tc.Handshake()}}()
 conn,err:=tls.Dial("tcp",tlsListener.Addr().String(),config)
 if err==nil{_ = conn.Close()}
 _=tlsListener.Close()
 <-done
 return err
}
func TestVerifiedMariaDBTLS(t *testing.T){
 caFile,cert:=testTLSCert(t)
 cfg,err:=verifiedMariaDBTLS("db",caFile)
 if err!=nil{t.Fatal(err)}
 if cfg.InsecureSkipVerify||cfg.ServerName!="db"||cfg.MinVersion<tls.VersionTLS12{t.Fatal("TLS verification disabled")}
 if err=attemptHandshake(t,cert,cfg);err!=nil{t.Fatalf("valid CA-signed db cert rejected: %v",err)}
 wrongHost,err:=verifiedMariaDBTLS("other-db",caFile);if err!=nil{t.Fatal(err)}
 if err=attemptHandshake(t,cert,wrongHost);err==nil{t.Fatal("wrong service hostname accepted")}
 forgedCA,_:=testTLSCert(t)
 untrusted,err:=verifiedMariaDBTLS("db",forgedCA);if err!=nil{t.Fatal(err)}
 if err=attemptHandshake(t,cert,untrusted);err==nil{t.Fatal("untrusted CA accepted")}
 for _,p:=range []string{"relative-ca.crt",filepath.Join(t.TempDir(),"missing.crt")} {
  if _,err=verifiedMariaDBTLS("db",p);err==nil{t.Fatalf("invalid CA path accepted: %q",p)}
 }
 badFile:=filepath.Join(t.TempDir(),"bad.crt");if err=os.WriteFile(badFile,[]byte("not a certificate"),0600);err!=nil{t.Fatal(err)}
 if _,err=verifiedMariaDBTLS("db",badFile);err==nil{t.Fatal("invalid CA PEM accepted")}
}

func TestVerifiedMariaDBTLSRejectsExpiredServerCertificate(t *testing.T) {
 caFile,cert:=testTLSCertWithExpiry(t,time.Now().Add(-time.Minute))
 cfg,err:=verifiedMariaDBTLS("db",caFile)
 if err!=nil{t.Fatal(err)}
 if err=attemptHandshake(t,cert,cfg);err==nil {
  t.Fatal("expired DB certificate was trusted")
 }
}
