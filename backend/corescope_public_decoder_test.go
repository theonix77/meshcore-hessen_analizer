package main

import (
 "reflect"
 "testing"
)

func TestCoreScopeHeaderAllWireBytes(t *testing.T) {
 for i:=0;i<256;i++ {
  b:=byte(i)
  got:=corescopeDecodeHeader(b)
  if got.RouteType!=b&3 || got.PayloadType!=(b>>2)&15 || got.PayloadVersion!=b>>6 {t.Fatalf("header %02x: %#v",b,got)}
 }
}
func TestCoreScopePathStrictBounds(t *testing.T) {
 tests:=[]struct{name string; descriptor byte;data []byte;offset int;want []string;ok bool}{
  {"zero",0,[]byte{0xff},1,nil,true},
  {"one",2,[]byte{0xff,0xab,0xcd},1,[]string{"ab","cd"},true},
  {"two",0x42,[]byte{1,2,3,4},0,[]string{"0102","0304"},true},
  {"three",0x81,[]byte{0xab,0xcd,0xef},0,[]string{"abcdef"},true},
  {"truncated",0x82,[]byte{1,2,3,4},0,nil,false},
  {"invalid width",0xc1,[]byte{1,2,3,4},0,nil,false},
  {"oversized",0x7f,make([]byte,126),0,nil,false},
  {"negative offset",1,[]byte{1},-1,nil,false},
  {"offset beyond frame",0,nil,1,nil,false},
 }
 for _,tt:=range tests { t.Run(tt.name,func(t *testing.T){
  got,n,ok:=corescopeDecodePath(tt.descriptor,tt.data,tt.offset)
  if ok!=tt.ok {t.Fatalf("ok=%t, want %t",ok,tt.ok)}
  if ok&&(!reflect.DeepEqual(got.Hops,tt.want)||n!=int(got.HashSize)*int(got.HashCount)){t.Fatalf("path %#v len %d",got,n)}
 })}
}
func TestCoreScopeAdapterUsedInIngestMetadata(t *testing.T) {
 // FLOOD, group text, two one-byte hops, nonempty payload.
 got,ok:=packetHeaderMetadata([]byte{0x15,2,0xab,0xcd,0x01})
 if !ok||got.RouteType!=1||got.PacketType!=5||got.HashSize!=1||!reflect.DeepEqual(got.PathHashes,[]string{"ab","cd"}) {t.Fatalf("metadata %#v, ok %t",got,ok)}
}
