package main

import (
 "crypto/tls"
 "crypto/x509"
 "errors"
 "fmt"
 "os"
 "path/filepath"
)

// Use only a verified certificate chain for the configured DB_HOST.
func verifiedMariaDBTLS(serverName, caFile string) (*tls.Config,error) {
 if serverName==""||caFile==""||!filepath.IsAbs(caFile) {
  return nil,errors.New("DB_TLS_CA_FILE muss eine absolute CA-Datei für den Datenbankhost benennen")
 }
 data,err:=os.ReadFile(caFile)
 if err!=nil{return nil,fmt.Errorf("Datenbank-CA nicht lesbar: %w",err)}
 roots:=x509.NewCertPool()
 if !roots.AppendCertsFromPEM(data) {
  return nil,errors.New("DB_TLS_CA_FILE enthält kein gültiges PEM-Zertifikat")
 }
 return &tls.Config{MinVersion:tls.VersionTLS12,RootCAs:roots,ServerName:serverName},nil
}
