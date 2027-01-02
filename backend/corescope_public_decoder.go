package main

// Adapted from Kpa-clawbot/CoreScope cmd/ingestor/decoder.go,
// 592061ec7e1ccb33d660ef0cadfd691ec5a304cf, historical MIT version.
// Copyright (c) 2026 CoreScope Contributors.
// License: third_party/corescope/LICENSE.md.
// Only public header/path metadata is decoded; payload content and channel keys
// never enter this adapter. Strict firmware bounds are enforced before slicing.

import "encoding/hex"

type corescopePublicHeader struct {
 RouteType, PayloadType, PayloadVersion uint8
}

func corescopeDecodeHeader(b byte) corescopePublicHeader {
 rt := b & 0x03
 pt := (b >> 2) & 0x0F
 pv := (b >> 6) & 0x03
 return corescopePublicHeader{RouteType:rt, PayloadType:pt, PayloadVersion:pv}
}

type corescopePublicPath struct {
 HashSize, HashCount uint8
 Hops []string
}

// The historical decoder returned partial hops on truncation. For the live
// ingest path, reject the complete packet instead, retain lowercase storage
// format and enforce the official supported hash width and byte limits.
func corescopeDecodePath(pathByte byte, buf []byte, offset int) (corescopePublicPath,int,bool) {
 hashSize := int(pathByte>>6)+1
 hashCount := int(pathByte&0x3F)
 totalBytes := hashSize*hashCount
 if hashSize>3 || totalBytes>64 || offset<0 || offset>len(buf) || totalBytes>len(buf)-offset {
  return corescopePublicPath{},0,false
 }
 var hops []string
 if hashCount>0 { hops=make([]string,0,hashCount) }
 for i:=0;i<hashCount;i++ {
  start:=offset+i*hashSize
  end:=start+hashSize
  hops=append(hops,hex.EncodeToString(buf[start:end]))
 }
 return corescopePublicPath{HashSize:uint8(hashSize),HashCount:uint8(hashCount),Hops:hops},totalBytes,true
}
