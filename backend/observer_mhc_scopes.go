package main

import (
 "crypto/hmac"
 "crypto/sha256"
 "encoding/binary"
 "encoding/hex"
 "errors"
 "sort"
 "strings"
 "unicode"
 "unicode/utf8"
)

// Independent implementation of the wire algorithm in MeshCore firmware
// 0ec908371c9e3e6c9244edff323990cfcf794a88, TransportKeyStore.cpp and
// RegionMap.cpp. Only public, explicitly supplied names; never private keys.
const mhcMaxPublicScopes = 64
type mhcPublicScope struct {
 name string
 key [16]byte
}
type mhcScopeEvidence struct {
 State string `json:"state"`
 Names []string `json:"names"`
}
type mhcScopeMatch struct {
 ID uint64
 Evidence mhcScopeEvidence
}
func mhcPublicScopeName(name string) bool {
 if name=="" || len(name)>30 || !utf8.ValidString(name){return false}
 bare:=strings.TrimPrefix(name,"#")
 return mhcPublicScopeBareName(bare)
}
func mhcPublicScopeBareName(bare string)bool{
 if bare=="" || len(bare)>30 || !utf8.ValidString(bare){return false}
 if len(bare)>=16 {
  if _,err:=hex.DecodeString(bare);err==nil{return false}
 }
 for _,r:=range bare {
  if unicode.IsSpace(r)||unicode.Is(unicode.C,r)||r=='#'||r=='$'||r=='*'{return false}
 }
 for _,b:=range []byte(bare) {
  if !(b=='-'||b>='0'&&b<='9'||b>='A'){return false}
 }
 return true
}
func prepareMHCPublicScopes(names []string)([]mhcPublicScope,error){
 if len(names)>mhcMaxPublicScopes{return nil,errors.New("höchstens 64 öffentliche Regionsnamen")}
 out:=make([]mhcPublicScope,0,len(names))
 seen:=map[string]bool{}
 for _,raw:=range names{
  if !mhcPublicScopeName(raw){return nil,errors.New("ungültiger öffentlicher Regionsname")}
  name:="#"+strings.TrimPrefix(raw,"#")
  if seen[name]{return nil,errors.New("doppelter öffentlicher Regionsname")}
  seen[name]=true
  digest:=sha256.Sum256([]byte(name))
  item:=mhcPublicScope{name:name}
  copy(item.key[:],digest[:16])
  out=append(out,item)
 }
 sort.Slice(out,func(i,j int)bool{return out[i].name<out[j].name})
 return out,nil
}
func mhcTransportCode(key [16]byte,packetType uint8,payload []byte)uint16{
 mac:=hmac.New(sha256.New,key[:])
 mac.Write([]byte{packetType})
 mac.Write(payload)
 code:=binary.LittleEndian.Uint16(mac.Sum(nil))
 if code==0{return 1}
 if code==65535{return 65534}
 return code
}
// Invoked only after GroupText HMAC and exact session-marker authentication.
// The full original ciphertext payload is transiently hashed, never persisted.
// A 16-bit match is only a candidate, even if unique within the allowed roster.
func recognizeMHCPublicScope(raw []byte,meta packetMetadata,scopes []mhcPublicScope)mhcScopeEvidence{
 result:=mhcScopeEvidence{State:"unavailable",Names:[]string{}}
 if meta.Version!=0||meta.PacketType!=5{return result}
 if meta.RouteType==1||meta.RouteType==2{result.State="unscoped";return result}
 if (meta.RouteType!=0&&meta.RouteType!=3)||len(raw)<7||len(meta.TransportCode1)!=2{return result}
 code:=binary.LittleEndian.Uint16(meta.TransportCode1)
 if code==0{result.State="unscoped";return result}
 if len(scopes)==0{result.State="disabled";return result}
 width:=int(raw[5]>>6)+1
 pathBytes:=int(raw[5]&63)*width
 offset:=6+pathBytes
 if width>3||pathBytes>64||offset>=len(raw)||len(raw)-offset>184{return result}
 result.State="unknown"
 for _,scope:=range scopes{
  if mhcTransportCode(scope.key,meta.PacketType,raw[offset:])==code{
   result.Names=append(result.Names,scope.name)
  }
 }
 if len(result.Names)==1{result.State="candidate"}else if len(result.Names)>1{result.State="ambiguous"}
 return result
}
func decodeMHCScopeEvidence(raw []byte)(mhcScopeEvidence,error){
 if raw==nil{return mhcScopeEvidence{State:"not_present",Names:[]string{}},nil}
 var v mhcScopeEvidence
 if len(raw)>8192||strictEvidenceJSON(raw,&v)!=nil||v.Names==nil||len(v.Names)>mhcMaxPublicScopes{
  return v,errors.New("ungültige gespeicherte MHC-Scope-Evidenz")
 }
 switch v.State{
 case "candidate":
  if len(v.Names)!=1{return v,errors.New("ungültige MHC-Scope-Anzahl")}
 case "ambiguous":
  if len(v.Names)<2{return v,errors.New("ungültige MHC-Scope-Anzahl")}
 case "unknown","unscoped","disabled","unavailable":
  if len(v.Names)!=0{return v,errors.New("ungültige MHC-Scope-Namen")}
 default:return v,errors.New("unbekannter MHC-Scope-Status")
 }
 for i,name:=range v.Names{
  // An implicit # is added after firmware storage; normalized names may
  // therefore contain 31 UTF-8 bytes.
  if !strings.HasPrefix(name,"#")||!mhcPublicScopeBareName(name[1:])||(i>0&&v.Names[i-1]>=name){
   return v,errors.New("ungültiger gespeicherter öffentlicher Regionsname")
  }
 }
 return v,nil
}
