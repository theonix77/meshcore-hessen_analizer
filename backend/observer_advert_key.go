package main

import (
 "bytes"

 "filippo.io/edwards25519"
)

// Ed25519 verification alone does not establish that a public key is a
// nonidentity point of the prime-order subgroup. Reject noncanonical,
// small-order and mixed-order public keys before accepting ADVERT identity.
var advertInverseCofactor = func() *edwards25519.Scalar {
 var raw [32]byte
 raw[0]=8
 s,err:=new(edwards25519.Scalar).SetCanonicalBytes(raw[:])
 if err!=nil {panic("invalid fixed Ed25519 cofactor")}
 return new(edwards25519.Scalar).Invert(s)
}()

func validAdvertPublicKey(raw []byte) bool {
 p,err:=new(edwards25519.Point).SetBytes(raw)
 if err!=nil || !bytes.Equal(p.Bytes(),raw) {return false}
 cofactored:=new(edwards25519.Point).MultByCofactor(p)
 if cofactored.Equal(edwards25519.NewIdentityPoint())==1 {return false}
 // Multiply by the inverse of 8 modulo the prime order. Equality holds
 // exactly for the prime subgroup; any torsion component has disappeared.
 recovered:=new(edwards25519.Point).ScalarMult(advertInverseCofactor,cofactored)
 return recovered.Equal(p)==1
}
