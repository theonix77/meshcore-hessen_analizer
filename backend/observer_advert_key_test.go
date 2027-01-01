package main

import (
 "crypto/ed25519"
 "crypto/rand"
 "testing"

 "filippo.io/edwards25519"
)

func TestAdvertPublicKeyRequiresCanonicalPrimeSubgroup(t *testing.T) {
 pub,_,err:=ed25519.GenerateKey(rand.Reader);if err!=nil{t.Fatal(err)}
 if !validAdvertPublicKey(pub){t.Fatal("valid generated Ed25519 key rejected")}
 zero:=make([]byte,32)
 identity:=make([]byte,32);identity[0]=1
 torsion,err:=new(edwards25519.Point).SetBytes(zero);if err!=nil{t.Fatal(err)}
 p,err:=new(edwards25519.Point).SetBytes(pub);if err!=nil{t.Fatal(err)}
 mixed:=new(edwards25519.Point).Add(p,torsion).Bytes()
 for name,key:=range map[string][]byte{"zero":zero,"identity":identity,"mixed order":mixed,"short":pub[:31]} {
  if validAdvertPublicKey(key){t.Fatalf("invalid public key accepted: %s",name)}
 }
}
