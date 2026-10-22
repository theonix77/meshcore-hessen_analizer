package main

import "testing"

func TestSameLoginCredentialsAfterRowLock(t *testing.T){
 for _,tc:=range []struct{
  name string
  origEmail,origHash,newEmail,newHash string
  active,allow bool
 }{
  {"unchanged","admin@example.invalid","argon2id:old","admin@example.invalid","argon2id:old",true,true},
  {"changed-password","admin@example.invalid","argon2id:old","admin@example.invalid","argon2id:new",true,false},
  {"changed-email","admin@example.invalid","argon2id:old","new@example.invalid","argon2id:old",true,false},
  {"disabled","admin@example.invalid","argon2id:old","admin@example.invalid","argon2id:old",false,false},
  {"missing-hash","admin@example.invalid","","admin@example.invalid","",true,false},
  {"missing-email","","argon2id:old","","argon2id:old",true,false},
 }{
  t.Run(tc.name,func(t *testing.T){
   got:=sameLoginCredentials(tc.origEmail,tc.origHash,tc.newEmail,tc.newHash,tc.active)
   if got!=tc.allow{t.Fatalf("login continued after stale account state: accepted=%v want=%v",got,tc.allow)}
  })
 }
}
