package main

import (
 "bytes"
 "crypto/sha256"
 "testing"
)

func TestOfficialPacketContentIdentityIgnoresMutableRoutingPath(t *testing.T) {
 // MeshCore firmware Packet::calculatePacketHash hashes type + payload,
 // not the routing header/path. Synthetic v1 group text, opaque payload.
 payload:=[]byte{0x55,0xaa,0xff,0x11,0x22,0x33,0x44,0x99}
 short:=append([]byte{0x15,0x01,0x7f},payload...)
 long:=append([]byte{0x16,0x02,0x01,0x02},payload...)
 for _,frame:=range [][]byte{short,long}{
  meta,ok:=packetHeaderMetadata(frame)
  if !ok {t.Fatal("valid MeshCore synthetic frame rejected")}
  got,valid:=packetContentIdentity(frame,meta)
  expected:=sha256.Sum256(append([]byte{0x05},payload...))
  if !valid||!bytes.Equal(got,expected[:]){
   t.Fatalf("content identity depends on mutable route/path: %x, valid=%v",got,valid)
  }
 }
 rawA:=sha256.Sum256(short)
 rawB:=sha256.Sum256(long)
 if rawA==rawB{t.Fatal("two distinct raw frames should differ")}
}

func TestOfficialPacketContentIdentityPreservesPayloadAndTraceDescriptor(t *testing.T){
 base:=[]byte{0x15,0x00,0xaa,0xbb,0xcc}
 changed:=[]byte{0x15,0x00,0xaa,0xbb,0xcd}
 a,ok:=packetHeaderMetadata(base);if !ok{t.Fatal("frame rejected")}
 b,ok:=packetHeaderMetadata(changed);if !ok{t.Fatal("frame rejected")}
 x,_:=packetContentIdentity(base,a)
 y,_:=packetContentIdentity(changed,b)
 if bytes.Equal(x,y){t.Fatal("different payload collapsed")}
 // TRACE descriptor must differentiate a mutable number of return-path hops.
 t1:=[]byte{0x25,0x00,0x01,0x02,0x03,0x04,0x05,0x06,0x07,0x08,0x00}
 t2:=[]byte{0x25,0x01,0xfe,0x01,0x02,0x03,0x04,0x05,0x06,0x07,0x08,0x00}
 m1,ok1:=packetHeaderMetadata(t1);m2,ok2:=packetHeaderMetadata(t2)
 if !ok1 || !ok2 {t.Fatal("trace samples rejected")}
 c1,yes1:=packetContentIdentity(t1,m1)
 c2,yes2:=packetContentIdentity(t2,m2)
 if !yes1 || !yes2 || bytes.Equal(c1,c2){t.Fatal("trace descriptor was ignored")}
}

func TestContentIdentityFailsClosedForUnknownVersionAndMalformedPath(t *testing.T){
 for _,raw:=range [][]byte{
  {0x55,0x00,0xab}, // v2: future/unknown identity rules
  {0x15,0xc0,0xab}, // reserved four-byte hash width
  {0x15,0x3f,0xab}, // excessive hop count
  {0x15,0x00}, // no payload
 }{
  meta,_:=packetHeaderMetadata(raw)
  if digest,ok:=packetContentIdentity(raw,meta);ok||digest!=nil{
   t.Fatalf("unsafe identity accepted for %x",raw)
  }
 }
}

func TestObserverContentIdentityMigrationIsInstalled(t *testing.T) {
 db,_:=fixture(t)
 var n int
 if err:=db.db.QueryRow("SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='observer_observations' AND column_name='packet_content_hash'").Scan(&n);err!=nil||n!=1{
  t.Fatalf("migration 018 column missing: %v count=%d",err,n)
 }
 if err:=db.db.QueryRow("SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='observer_observations' AND index_name='idx_observer_observations_content_time'").Scan(&n);err!=nil||n!=2{
  t.Fatalf("migration 018 two-part index missing: %v count=%d",err,n)
 }
 var version int
 if err:=db.db.QueryRow("SELECT MAX(version) FROM schema_version").Scan(&version);err!=nil||version<18{
  t.Fatalf("migration 018 was not recorded: %v version=%d",err,version)
 }
}
