package main

import (
 "bytes"
 "crypto/sha256"
 "encoding/hex"
 "errors"
 "io"
 "testing"
)

type failingBackupReader struct{}
func (failingBackupReader)Read([]byte)(int,error){return 0,errors.New("disk read failure")}

func TestCopyVerifiedRestoreSnapshot(t *testing.T){
 source:=bytes.Repeat([]byte("INSERT INTO service_events VALUES (1);\n"),8)
 digest:=sha256.Sum256(source)
 hash:=hex.EncodeToString(digest[:])
 cases:=[]struct{name string;data []byte;length int64;digest string;valid bool}{
  {"valid",source,int64(len(source)),hash,true},
  {"modified-content",append([]byte{0x41},source[1:]...),int64(len(source)),hash,false},
  {"truncated",source[:len(source)-1],int64(len(source)),hash,false},
  {"added",append(append([]byte(nil),source...),0x21),int64(len(source)),hash,false},
  {"wrong-checksum",source,int64(len(source)),"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",false},
  {"too-small",source,10,hash,false},
 }
 for _,tc:=range cases{
  t.Run(tc.name,func(t *testing.T){
   var snapshot bytes.Buffer
   err:=copyVerifiedRestoreSnapshot(&snapshot,bytes.NewReader(tc.data),tc.length,tc.digest)
   if (err==nil)!=tc.valid{t.Fatalf("accepted=%v want=%v: %v",err==nil,tc.valid,err)}
   if tc.valid && !bytes.Equal(snapshot.Bytes(),source){t.Fatal("verified snapshot bytes were altered")}
  })
 }
 if err:=copyVerifiedRestoreSnapshot(io.Discard,failingBackupReader{},int64(len(source)),hash);err==nil{
  t.Fatal("failed source read was accepted")
 }
}
