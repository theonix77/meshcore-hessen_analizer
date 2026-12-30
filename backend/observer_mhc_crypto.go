package main

import (
 "crypto/aes"
 "crypto/hmac"
 "crypto/sha256"
 "encoding/binary"
 "encoding/hex"
 "errors"
 "regexp"
 "strings"
 "sync"
 "time"
 "unicode/utf8"
)

// This implementation independently implements the documented MeshCore v1
// GroupText wire format. It does NOT import unlicensed mesh-health-check code.
// Secrets and plaintext exist in process memory ONLY for an expressly opted-in,
// single admin-created, short-lived test session. Neither is logged or persisted.
var mhcMarkerPattern=regexp.MustCompile(`^MHC-[0-9A-F]{6,16}$`)

type mhcActiveSession struct{
 id uint64
 marker string
 secret []byte
 expires time.Time
 publicScopes []mhcPublicScope
}
type mhcMatcher struct{
 mu sync.Mutex
 active map[uint64]*mhcActiveSession
 onComplete func(uint64)
}
const mhcMaxActive=4
const mhcSessionLifetime=10*time.Minute

func validMHCSecret(secret []byte)bool{
 if len(secret)!=16&&len(secret)!=32{return false}
 anyNonzero:=false
 for _,b:=range secret{if b!=0{anyNonzero=true}}
 if !anyNonzero{return false} // never use all-zero PSK
 // The default Public channel has a widely known 128-bit PSK. It is not
 // an owned private test channel and must never be decrypted by this tool.
 if hex.EncodeToString(mhcChannelHashKey(secret))=="8b3387e9c5cdea6ac9e5edbaa115cd72"{
  return false
 }
 return true
}
// MeshCore firmware stores either a 16-byte PSK (zero extended to 32 for
// HMAC) or a 32-byte PSK. Its routing hash uses the original 16-byte PSK
// when the high 16 bytes are all zero (BaseChatMesh::setChannel).
func mhcChannelHashKey(secret []byte)[]byte{
 if len(secret)==16{return secret}
 if len(secret)==32{
  onlyZero:=true
  for _,b:=range secret[16:]{if b!=0{onlyZero=false;break}}
  if onlyZero{return secret[:16]}
 }
 return secret
}
func (m *mhcMatcher) add(id uint64,code string,secret []byte,expires time.Time,now time.Time,publicNames ...string)error{
 if m==nil||id==0||!mhcMarkerPattern.MatchString(code)||!validMHCSecret(secret)||
  !expires.After(now)||expires.After(now.Add(mhcSessionLifetime+time.Second))||!expires.After(time.Now()){
  return errors.New("ungültige oder abgelaufene Testkanal-Sitzung")
 }
 scopes,err:=prepareMHCPublicScopes(publicNames)
 if err!=nil{return err}
 m.mu.Lock()
 defer m.mu.Unlock()
 m.clearExpiredLocked(now)
 if m.active==nil{m.active=make(map[uint64]*mhcActiveSession)}
 if len(m.active)>=mhcMaxActive{return errors.New("maximal vier aktive Testkanalsitzungen")}
 for _,s:=range m.active{if s.marker==code{return errors.New("Testkennung bereits aktiv")}}
 clone:=append([]byte(nil),secret...)
 m.active[id]=&mhcActiveSession{id:id,marker:code,secret:clone,expires:expires,publicScopes:scopes}
 // The expiry timer wipes the key even if no MQTT packet, admin poll or
 // subsequent request ever touches the matcher again. No extra service.
 time.AfterFunc(time.Until(expires),func(){
  m.mu.Lock()
  m.clearExpiredLocked(time.Now())
  m.mu.Unlock()
 })
 return nil
}
// Configuration reloads, shutdown and explicitly stopped listeners must not
// keep an old channel decryption key alive.
func (m *mhcMatcher) clear()[]uint64{
 if m==nil{return nil}
 m.mu.Lock()
 defer m.mu.Unlock()
 m.clearExpiredLocked(time.Now())
 ids:=make([]uint64,0,len(m.active))
 for id,s:=range m.active{
  ids=append(ids,id)
  for i:=range s.secret{s.secret[i]=0}
  delete(m.active,id)
 }
 return ids
}

func (m *mhcMatcher) remove(id uint64){
 if m==nil{return}
 m.mu.Lock();defer m.mu.Unlock()
 if s:=m.active[id];s!=nil{
  for i:=range s.secret{s.secret[i]=0}
  delete(m.active,id)
 }
}
func (m *mhcMatcher) clearExpiredLocked(now time.Time){
 for id,s:=range m.active{
  if !s.expires.After(now){
   for i:=range s.secret{s.secret[i]=0}
   delete(m.active,id)
   // A completed measurement MUST be durably recorded. If the database
   // cannot confirm completion, history reports interrupted, not failure.
   if m.onComplete!=nil{go m.onComplete(id)}
  }
 }
}
func (m *mhcMatcher) isListening(id uint64,now time.Time)bool{
 if m==nil{return false}
 m.mu.Lock();defer m.mu.Unlock()
 m.clearExpiredLocked(now)
 s:=m.active[id]
 return s!=nil&&s.expires.After(now)
}
func (m *mhcMatcher) activeCount(now time.Time)int{
 if m==nil{return 0}
 m.mu.Lock();defer m.mu.Unlock()
 m.clearExpiredLocked(now)
 return len(m.active)
}

// An exact marker token is required. A substring of a different marker or
// a name like "MHC-ABCDEF1" may never count as a match for MHC-ABCDEF.
func mhcMarkerInPlaintext(plaintext []byte,marker string,now time.Time)bool{
 if len(plaintext)<6||!mhcMarkerPattern.MatchString(marker){return false}
 ts:=time.Unix(int64(binary.LittleEndian.Uint32(plaintext[:4])),0)
 if ts.Before(now.Add(-5*time.Minute))||ts.After(now.Add(2*time.Minute)){return false}
 body:=plaintext[5:]
 if !utf8.Valid(body){return false}
 msg:=strings.TrimSpace(strings.TrimRight(string(body),"\x00"))
 if len(msg)==0||len(msg)>180{return false}
 pos:=0
 for {
  off:=strings.Index(msg[pos:],marker)
  if off<0{return false}
  index:=pos+off
  end:=index+len(marker)
  beforeOK:=index==0||!isMHCWordByte(msg[index-1])
  afterOK:=end==len(msg)||!isMHCWordByte(msg[end])
  if beforeOK&&afterOK{return true}
  pos=index+1
 }
}
func isMHCWordByte(b byte)bool{
 return b>='A'&&b<='Z'||b>='a'&&b<='z'||b>='0'&&b<='9'||b=='-'||b=='_'
}

// GroupText payload: [channel_hash:1][truncated_hmac:2][ciphertext:N].
// AES-128-ECB decrypts zero-padded final 16-byte ciphertext block as in the
// MeshCore wire protocol, then removes the padding from the result. The HMAC
// check MUST succeed first; weak plaintext heuristics are never evidence.
func mhcGroupTextMatches(raw []byte,meta packetMetadata,secret []byte,marker string,now time.Time)bool{
 if !validMHCSecret(secret)||!mhcMarkerPattern.MatchString(marker)||
  meta.Version!=0||meta.PacketType!=5||len(raw)<7{return false}
 offset:=1
 if meta.RouteType==0||meta.RouteType==3{offset+=4}
 if offset>=len(raw){return false}
 pathLen:=raw[offset]
 hashSize:=int(pathLen>>6)+1
 pathBytes:=int(pathLen&63)*hashSize
 payloadOffset:=offset+1+pathBytes
 if hashSize>3||pathBytes>64||payloadOffset>len(raw)||len(raw)-payloadOffset<4{return false}
 payload:=raw[payloadOffset:]
 ch:=sha256.Sum256(mhcChannelHashKey(secret))
 if payload[0]!=ch[0]{return false}
 hmacKey:=make([]byte,32)
 copy(hmacKey,secret)
 // Clear temporary key material also on invalid-MAC and early-return paths.
 defer func(){for i:=range hmacKey{hmacKey[i]=0}}()
 mac:=hmac.New(sha256.New,hmacKey)
 mac.Write(payload[3:])
 digest:=mac.Sum(nil)
 if !hmac.Equal(payload[1:3],digest[:2]){return false}
 encrypted:=payload[3:]
 if len(encrypted)==0||len(encrypted)>184||len(encrypted)%aes.BlockSize!=0{return false}
 cipherBlock,err:=aes.NewCipher(secret[:16])
 if err!=nil{return false}
 plain:=make([]byte,len(encrypted))
 copy(plain,encrypted)
 for i:=0;i<len(plain);i+=16{
  cipherBlock.Decrypt(plain[i:i+16],plain[i:i+16])
 }
 ok:=mhcMarkerInPlaintext(plain,marker,now)
 for i:=range plain{plain[i]=0}
 return ok
}
func (m *mhcMatcher) matchingSessionScopes(raw []byte,meta packetMetadata,now time.Time)[]mhcScopeMatch{
 if m==nil||meta.Version!=0||meta.PacketType!=5{return nil}
 m.mu.Lock()
 defer m.mu.Unlock()
 m.clearExpiredLocked(now)
 matches:=[]mhcScopeMatch{}
 for id,s:=range m.active{
  if mhcGroupTextMatches(raw,meta,s.secret,s.marker,now){
   matches=append(matches,mhcScopeMatch{ID:id,Evidence:recognizeMHCPublicScope(raw,meta,s.publicScopes)})
  }
 }
 return matches
}
func (m *mhcMatcher) matchingSessions(raw []byte,meta packetMetadata,now time.Time)[]uint64{
 matches:=m.matchingSessionScopes(raw,meta,now)
 ids:=make([]uint64,0,len(matches))
 for _,match:=range matches{ids=append(ids,match.ID)}
 return ids
}
