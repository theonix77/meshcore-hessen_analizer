package main

import (
 "strings"
 "testing"
)

func TestBackupManifestSingleJSONDocument(t *testing.T) {
 cases:=[]struct{name,input string;valid bool}{
  {"valid", "{\"version\":1,\"filename\":\"backup.sql\"}",true},
  {"whitespace"," \n {\"version\":1,\"filename\":\"backup.sql\"}\n \t",true},
  {"second-document","{\"version\":1,\"filename\":\"backup.sql\"}\n{\"version\":2}",false},
  {"trailing-garbage","{\"version\":1,\"filename\":\"backup.sql\"} # injected",false},
  {"trailing-array","{\"version\":1,\"filename\":\"backup.sql\"} []",false},
  {"missing-document","",false},
  {"malformed","{\"version\":1",false},
 }
 for _,test:=range cases{
  t.Run(test.name,func(t *testing.T){
   var val struct{
    Version int `json:"version"`
    Filename string `json:"filename"`
   }
   err:=decodeSingleJSON(strings.NewReader(test.input),&val)
   if (err==nil)!=test.valid{t.Fatalf("accepted=%v want=%v err=%v",err==nil,test.valid,err)}
   if test.valid && (val.Version!=1||val.Filename!="backup.sql"){t.Fatalf("decoded wrong manifest %+v",val)}
  })
 }
}
