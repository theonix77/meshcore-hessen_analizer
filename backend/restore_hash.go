package main

import (
 "crypto/sha256"
 "encoding/hex"
 "errors"
 "io"
 "strings"
)

// copyVerifiedRestoreSnapshot builds an immutable private SQL snapshot while
// comparing the exact copied bytes to the operator-created manifest.
// A hash is an integrity check, NOT an authenticity signature.
func copyVerifiedRestoreSnapshot(dst io.Writer,src io.Reader,expectedBytes int64,expectedHash string) error {
 if expectedBytes<100 || expectedHash=="" {
  return errors.New("Backup-Manifest hat unzulässige Größe oder Prüfsumme")
 }
 hash:=sha256.New()
 copied,err:=io.Copy(io.MultiWriter(dst,hash),io.LimitReader(src,expectedBytes+1))
 if err!=nil{return err}
 if copied!=expectedBytes || !strings.EqualFold(hex.EncodeToString(hash.Sum(nil)),expectedHash) {
  return errors.New("SQL-Backup stimmt nicht mit dem privaten SHA256-Manifest überein")
 }
 return nil
}
