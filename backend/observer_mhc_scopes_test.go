package main

import (
 "encoding/binary"
 "encoding/hex"
 "fmt"
 "strings"
 "testing"
)
func TestMHCPublicScopeFirmwareReservedCodes(t *testing.T){
 names,err:=prepareMHCPublicScopes([]string{"Fictional-Reserved"})
 if err!=nil{t.Fatal(err)}
 // Public protocol vectors independently reproduced in the MHC upstream
 // test/region-scopes.test.js at 8ac330b8: reserved 0/ffff remap to 1/fffe.
 for _,tc:=range []struct{payload string;want uint16}{{"347d0000",1},{"fa320000",65534}}{
  payload,_:=hex.DecodeString(tc.payload)
  if actual:=mhcTransportCode(names[0].key,5,payload);actual!=tc.want{t.Fatalf("reserved mapping: %04x want %04x",actual,tc.want)}
 }
}
func TestMHCPublicScopeCandidatesPreserveCaseAndCollisions(t *testing.T){
 names,err:=prepareMHCPublicScopes([]string{"Fictional-Cloud","#fictional-cloud"})
 if err!=nil{t.Fatal(err)}
 payload,_:=hex.DecodeString("0102030405060708090a0b0c0d0e0f10111213")
 frame:=append([]byte{0x14,0,0,0,0,0},payload...)
 result:=func(code,other uint16,list []mhcPublicScope)mhcScopeEvidence{
  binary.LittleEndian.PutUint16(frame[1:3],code)
  binary.LittleEndian.PutUint16(frame[3:5],other)
  meta,ok:=packetHeaderMetadata(frame);if !ok{t.Fatal("synthetic transport frame rejected")}
  return recognizeMHCPublicScope(frame,meta,list)
 }
 code:=mhcTransportCode(names[0].key,5,payload)
 if got:=result(code,0,names);got.State!="candidate"||len(got.Names)!=1||got.Names[0]!="#Fictional-Cloud"{t.Fatalf("case-sensitive candidate %#v",got)}
 if got:=result(0,code,names);got.State!="unscoped"{t.Fatalf("second code treated as scope %#v",got)}
 if got:=result(code,0,nil);got.State!="disabled"{t.Fatalf("empty config %#v",got)}
 unknown:=uint16(1)
 for unknown==code||unknown==mhcTransportCode(names[1].key,5,payload){unknown++}
 if got:=result(unknown,code,names);got.State!="unknown"{t.Fatalf("second code matched %#v",got)}
 // Find a genuine 16-bit collision, not a duplicated configured name.
 seen:=map[uint16]mhcPublicScope{}
 for i:=0;i<4096;i++{
  candidates,e:=prepareMHCPublicScopes([]string{fmt.Sprintf("Synthetic-%d",i)})
  if e!=nil{t.Fatal(e)}
  candidate:=candidates[0];c:=mhcTransportCode(candidate.key,5,payload)
  if first,ok:=seen[c];ok{
   combined,e:=prepareMHCPublicScopes([]string{first.name,candidate.name})
   if e!=nil{t.Fatal(e)}
   got:=result(c,0,combined)
   if got.State!="ambiguous"||len(got.Names)!=2{t.Fatalf("collision lost %#v",got)}
   return
  }
  seen[c]=candidate
 }
 t.Fatal("no synthetic 16-bit collision found")
}
func TestMHCPublicScopeNameBoundsAndHistoricalEvidence(t *testing.T){
 for _,bad:=range [][]string{{"$secret"},{"#"},{"*"},{"a/b"},{"a b"},{"HE","#HE"},{strings.Repeat("x",31)},{"#"+strings.Repeat("x",30)},{strings.Repeat("ab",16)},{"a\u200b"}}{
  if _,e:=prepareMHCPublicScopes(bad);e==nil{t.Fatalf("invalid names accepted %q",bad)}
 }
 names,e:=prepareMHCPublicScopes([]string{strings.Repeat("é",15),"#HE","#he"})
 if e!=nil||len(names)!=3{t.Fatalf("valid UTF-8 names rejected: %#v %v",names,e)}
 if old,e:=decodeMHCScopeEvidence(nil);e!=nil||old.State!="not_present"{t.Fatalf("legacy data misclassified %#v %v",old,e)}
 for _,bad:=range []string{`{"state":"candidate","names":["$secret"]}`,`{"state":"ambiguous","names":["#HE"]}`,`{"state":"candidate","names":["#HE"],"raw":"ff"}`,`{"state":"unknown","names":["#HE"]}`}{
  if _,e:=decodeMHCScopeEvidence([]byte(bad));e==nil{t.Fatalf("invalid persisted evidence accepted %s",bad)}
 }
}
