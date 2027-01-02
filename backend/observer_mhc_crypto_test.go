package main

import (
 "crypto/aes"
 "crypto/hmac"
 "crypto/sha256"
 "encoding/binary"
 "encoding/hex"
 "testing"
 "time"
)

// Synthetic authenticated GroupText encoded from the published v1 framing.
// No live channel, node, secret or real message is used in this fixture.
func makeMHCFrame(t *testing.T,secret []byte,marker string,now time.Time)[]byte{
 t.Helper()
 plaintext:=make([]byte,5)
 binary.LittleEndian.PutUint32(plaintext, uint32(now.Unix()))
 plaintext=append(plaintext,[]byte("Tester: "+marker)...)
 cipherBlock,err:=aes.NewCipher(secret[:16]);if err!=nil{t.Fatal(err)}
 padded:=make([]byte,((len(plaintext)+15)/16)*16)
 copy(padded,plaintext)
 for i:=0;i<len(padded);i+=16{cipherBlock.Encrypt(padded[i:i+16],padded[i:i+16])}
 encrypted:=padded
 key:=make([]byte,32);copy(key,secret)
 mac:=hmac.New(sha256.New,key);mac.Write(encrypted)
 digest:=mac.Sum(nil)
 hash:=sha256.Sum256(secret)
 return append([]byte{0x15,0x00,hash[0],digest[0],digest[1]},encrypted...)
}
func TestMHCAuthenticatedGroupTextMatchesOnlyOwnExplicitTestMarker(t *testing.T){
 now:=time.Date(2026,time.October,29,16,0,0,0,time.UTC)
 secret:=[]byte("0123456789ABCDEF0123456789ABCDEF")
 frame:=makeMHCFrame(t,secret,"MHC-123ABC",now)
 meta,ok:=packetHeaderMetadata(frame);if !ok{t.Fatal("synthetic GroupText rejected")}
 if !mhcGroupTextMatches(frame,meta,secret,"MHC-123ABC",now){t.Fatal("authenticated, correctly scoped own code not recognized")}
 for _,bad:=range []string{"MHC-123AB","MHC-123ABC0","MHC-ABC123","MHC-123abc"}{
  if mhcGroupTextMatches(frame,meta,secret,bad,now){t.Fatalf("wrong marker %q matched",bad)}
 }
 badMAC:=append([]byte(nil),frame...);badMAC[3]^=0x80
 if mhcGroupTextMatches(badMAC,meta,secret,"MHC-123ABC",now){t.Fatal("tampered MAC falsely accepted")}
 if mhcGroupTextMatches(frame,meta,[]byte("ZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZ"),"MHC-123ABC",now){t.Fatal("foreign channel secret matched")}
 if mhcGroupTextMatches(frame,meta,secret,"MHC-123ABC",now.Add(6*time.Minute)){t.Fatal("expired test timestamp accepted")}
 future:=append([]byte(nil),frame...);future[0]|=0x40
 futureMeta,ok:=packetHeaderMetadata(future)
 if !ok||mhcGroupTextMatches(future,futureMeta,secret,"MHC-123ABC",now){t.Fatal("unknown payload version accepted")}
}
func TestMHCSessionsExpireAndZeroizeChannelSecret(t *testing.T){
 now:=time.Now().UTC()
 secret:=[]byte("0123456789ABCDEF0123456789ABCDEF")
 m:=&mhcMatcher{}
 if err:=m.add(1,"MHC-ABCDEF",secret,now.Add(5*time.Minute),now);err!=nil{t.Fatal(err)}
 frame:=makeMHCFrame(t,secret,"MHC-ABCDEF",now)
 meta,ok:=packetHeaderMetadata(frame);if !ok{t.Fatal("bad frame")}
 if got:=m.matchingSessions(frame,meta,now);len(got)!=1||got[0]!=1{t.Fatalf("missing manual session: %v",got)}
 if err:=m.add(2,"MHC-ABCDEF",secret,now.Add(time.Minute),now);err==nil{t.Fatal("duplicate code accepted")}
 s:=m.active[1]
 if got:=m.matchingSessions(frame,meta,now.Add(6*time.Minute));len(got)!=0{t.Fatalf("expired secret continued matching: %v",got)}
 for _,b:=range s.secret{if b!=0{t.Fatal("expired channel secret not cleared")}}
 if m.activeCount(now.Add(6*time.Minute))!=0{t.Fatal("expired session retained")}
}

func TestMHCSessionExpiryWipesKeyWithoutPollOrPacket(t *testing.T){
 now:=time.Now()
 m:=&mhcMatcher{}
 secret:=[]byte("0123456789ABCDEF0123456789ABCDEF")
 if err:=m.add(7,"MHC-123456",secret,now.Add(150*time.Millisecond),now);err!=nil{t.Fatal(err)}
 m.mu.Lock()
 entry:=m.active[7]
 m.mu.Unlock()
 if entry==nil{t.Fatal("test session not created")}
 deadline:=time.Now().Add(3*time.Second)
 for time.Now().Before(deadline){
  m.mu.Lock()
  wiped:=true
  for _,b:=range entry.secret{if b!=0{wiped=false}}
  _,present:=m.active[7]
  m.mu.Unlock()
  if wiped&&!present{return}
  time.Sleep(5*time.Millisecond)
 }
 t.Fatal("expired channel secret remained resident with no observer or admin activity")
}

func TestMHCOfficialSixteenByteCompanionKeyDerivation(t *testing.T){
 // The official Companion protocol exposes 16-byte channel PSKs. Firmware
 // pads to 32 bytes for HMAC, but computes the routing hash over 16 bytes.
 now:=time.Date(2026,10,29,16,0,0,0,time.UTC)
 key:=[]byte("0123456789ABCDEF")
 raw,err:=hex.DecodeString("1500212c283ab6d7a1472019586849aedca24cfb14e77b27db1cf10a10d780c9ae6b516ad6")
 if err!=nil{t.Fatal(err)}
 meta,ok:=packetHeaderMetadata(raw)
 if !ok||!mhcGroupTextMatches(raw,meta,key,"MHC-A1B2C3",now){
  t.Fatal("real 128-bit Companion PSK incompatible with encrypted GroupText")
 }
 zeroExtended:=append(append([]byte(nil),key...),make([]byte,16)...)
 if !mhcGroupTextMatches(raw,meta,zeroExtended,"MHC-A1B2C3",now){
  t.Fatal("firmware-equivalent zero-padded 128-bit key was rejected")
 }
 publicPSK,_:=hex.DecodeString("8b3387e9c5cdea6ac9e5edbaa115cd72")
 if validMHCSecret(publicPSK)||validMHCSecret(append(append([]byte(nil),publicPSK...),make([]byte,16)...)){
  t.Fatal("globally known Public channel must not be monitored as private MHC test")
 }
  if validMHCSecret(make([]byte,16))||validMHCSecret(make([]byte,32)){
  t.Fatal("zero-secret private channel must be rejected")
 }
}
func TestMHCGroupTextAgainstIndependentNodeCryptoGoldenVector(t *testing.T){
 // Generated independently with Node.js crypto aes-128-ecb (no padding),
 // HMAC-SHA256 and uint32le UTC timestamp; NOT via makeMHCFrame.
 // Frame: public MeshCore v1 GRP_TXT, path_len 0, channel hash,
 // truncated MAC, 32-byte full AES ciphertext.
 frame,err:=hex.DecodeString("1500cda3b93ab6d7a1472019586849aedca24cfb14e77b27db1cf10a10d780c9ae6b516ad6")
 if err!=nil{t.Fatal(err)}
 now:=time.Date(2026,10,29,16,0,0,0,time.UTC)
 meta,ok:=packetHeaderMetadata(frame)
 if !ok||meta.PacketType!=5||meta.Version!=0{t.Fatalf("firmware-style GroupText vector invalid: %+v %v",meta,ok)}
 key:=[]byte("0123456789ABCDEF0123456789ABCDEF")
 if !mhcGroupTextMatches(frame,meta,key,"MHC-A1B2C3",now){
  t.Fatal("independent AES/HMAC GroupText golden frame did not correlate")
 }
 shortened:=frame[:len(frame)-1]
 if mhcGroupTextMatches(shortened,meta,key,"MHC-A1B2C3",now){
  t.Fatal("non-aligned truncated AES ciphertext accepted")
 }
}

func TestMHCRejectsExpiredWallClockSessionEvenWhenStaleClockClaimed(t *testing.T){
 now:=time.Now().UTC()
 key:=[]byte("0123456789ABCDEF")
 m:=&mhcMatcher{}
 if err:=m.add(11,"MHC-123456",key,now.Add(-time.Second),now.Add(-5*time.Minute));err==nil{
  t.Fatal("already expired session was activated by stale caller time")
 }
 if m.activeCount(now)!=0{t.Fatal("expired session stored key")}
}
