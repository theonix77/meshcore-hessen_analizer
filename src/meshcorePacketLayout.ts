/*
 * Adapted from meshcore-dev/meshcore.js src/packet.js Packet.fromBytes,
 * extractPathHashSize and extractPathHashCount.
 * Source: meshcore-dev/meshcore.js@26193c059fcd1d0524f1ad5b19fd88287ecc5c61
 * Copyright (c) 2025-2026 Liam Cottle. MIT License.
 * License copy: third_party/meshcore-js/LICENSE.md
 *
 * Only public header/path metadata is decoded; payload and private content
 * are never returned by this adapter.
 */
export interface MeshCorePacketLayout {
  routeType: number;
  payloadType: number;
  /** UI version 1 corresponds to upstream header version bits 0. */
  payloadVersion: number;
  transportBytes: number;
  hashSize: number;
  hashCount: number;
  pathBytes: number;
  pathOffset: number;
  payloadOffset: number;
}
/** Header, optional transport fields, then path-size/count byte. */
export function parseMeshCorePacketLayout(raw:Uint8Array):MeshCorePacketLayout {
  if(!(raw instanceof Uint8Array)||raw.length<2||raw.length>254)
    throw Error("Ungültige Paketlänge.");
  const header=raw[0];
  const routeType=header&0x03;
  const payloadType=(header>>2)&0x0f;
  const payloadVersion=((header>>6)&0x03)+1;
  const transportBytes=routeType===0||routeType===3?4:0;
  const pathHeaderOffset=1+transportBytes;
  if(raw.length<=pathHeaderOffset)throw Error("Pfadheader fehlt.");
  const pathLen=raw[pathHeaderOffset];
  const hashSize=(pathLen>>6)+1;
  const hashCount=pathLen&0x3f;
  const pathBytes=hashSize*hashCount;
  // The fourth hash-size encoding is reserved in the current wire format.
  if(hashSize===4||pathBytes>64)throw Error("Nicht unterstützte Pfadkodierung.");
  const pathOffset=pathHeaderOffset+1;
  const payloadOffset=pathOffset+pathBytes;
  // Firmware Packet::readFrom requires at least one payload byte.
  if(payloadOffset>=raw.length)throw Error("Unvollständiger Protokollrahmen ohne Nutzdaten.");
  if(raw.length-payloadOffset>184)throw Error("Paket zu groß.");
  return {routeType,payloadType,payloadVersion,transportBytes,
    hashSize,hashCount,pathBytes,pathOffset,payloadOffset};
}

/** Official TRACE v1 body: tag, auth code, flags, requested target hashes.
 * Direct wire path bytes are signed quarter-dB SNR measurements. Shared
 * validation for metadata decoding and structural offsets; no auth value is
 * returned. MeshCore src/Mesh.cpp, 0ec908371c9e3e6c9244edff323990cfcf794a88.
 */
export function parseMeshCoreTraceLayout(raw:Uint8Array,base:MeshCorePacketLayout){
 if(base.payloadVersion!==1||base.payloadType!==9)return undefined;
 const payloadLength=raw.length-base.payloadOffset;
 if(payloadLength<9)throw Error("Unvollständiger TRACE-Payload.");
 const width=1<<(raw[base.payloadOffset+8]&3),targetOffset=base.payloadOffset+9,targetBytes=payloadLength-9;
 if(width>4||targetBytes%width!==0||targetBytes/width>63)throw Error("Ungültiger TRACE-Zielpfad.");
 if(base.routeType===2&&(base.hashSize!==1||base.pathBytes>targetBytes/width))throw Error("Ungültiger TRACE-SNR-Fortschritt.");
 return {width,targetOffset,targetBytes,hasForwardedSnr:base.routeType===2};
}
