import {describe,expect,it} from "vitest";
import {decodeLocalChannelDatagram} from "./localChannelDatagram";
import {publicDatagramMetadata,publicEventMetadata} from "./privacy";
import {importRecording} from "./recordings";
import type {LocalEvent} from "./node";

describe("Companion 0x1B channel datagram (official metadata only)",()=>{
 it("reads LE type, signed quarter-dB SNR and direct receive semantics",()=>{
  const raw=Uint8Array.from([0x1b,0xd8,0x56,0x78,2,0xff,0x34,0x12,3,0xde,0xad,0xbe]);
  const result=decodeLocalChannelDatagram(raw);
  expect(result).toEqual({channelIndex:2,dataType:0x1234,
    payloadBytes:3,route:"direct",snr:-10});
  expect(JSON.stringify(result)).not.toContain("deadbe");
  expect(JSON.stringify(result)).not.toContain("5678");
 });
 it("decodes flood descriptor without fabricating forwarded hashes",()=>{
  const result=decodeLocalChannelDatagram(Uint8Array.from([
   0x1b,0xf8,0,0,1,0x42,0xff,0xff,0,
  ]));
  expect(result).toEqual({channelIndex:1,dataType:65535,
   payloadBytes:0,route:"flood",pathHashBytes:2,pathHops:2,snr:-2});
  expect("pathHashes" in result).toBe(false);
 });
 it("rejects truncated, inconsistent and radio-oversized frames",()=>{
  for(const bad of [
   Uint8Array.from([0x1b,0,0]),
   Uint8Array.from([0x1a,0,0,0,0,0xff,0,0,0]),
   Uint8Array.from([0x1b,0,0,0,0,0xff,0,0,2,1]),
   Uint8Array.from([0x1b,0,0,0,0,0xc0,0,0,0]),
   Uint8Array.from([0x1b,0,0,0,0,0x7f,0,0,0]),
   Uint8Array.from([0x1b,0,0,0,0,0xff,0,0,166,...Array(166).fill(0)]),
  ])expect(()=>decodeLocalChannelDatagram(bad)).toThrow();
 });
 it("passes only bounded structured metadata to exports and reimports",()=>{
  const original=decodeLocalChannelDatagram(
   Uint8Array.from([0x1b,0xe8,0,0,3,0xff,0x12,0x34,3,0x61,0x62,0x63]));
  const {snr, ...d}=original;
  const unsafe={...d,privatePayload:"secret",channelKey:"never"} as unknown;
  const event:LocalEvent={
    id:"datagram-test",type:"Kanal-Datagramm",source:"Lokaler Companion",
    provenance:"local",at:"2026-10-30T10:00:00Z",
    timeBasis:"browser-receipt",snr,datagram:unsafe as LocalEvent["datagram"],
    detail:"metadata only",
  };
  const exported=publicEventMetadata(event);
  expect(exported.datagram).toEqual(d);
  expect(JSON.stringify(exported)).not.toContain("secret");
  expect(JSON.stringify(exported)).not.toContain("never");
  const imported=importRecording(JSON.stringify({version:1,events:[exported]}));
  expect(imported[0].type).toBe("Import");
  expect(imported[0].datagram).toEqual(d);
  expect(imported[0].snr).toBe(-6);
 });
 it("refuses forged datagram sizes, route and unexpected path fields",()=>{
  expect(publicDatagramMetadata({channelIndex:2,dataType:1,payloadBytes:200,route:"direct"})).toBeUndefined();
  expect(publicDatagramMetadata({channelIndex:2,dataType:1,payloadBytes:4,route:"direct",pathHops:5})).toBeUndefined();
  expect(publicDatagramMetadata({channelIndex:2,dataType:1,payloadBytes:4,route:"flood",pathHops:63,pathHashBytes:3})).toBeUndefined();
  expect(publicDatagramMetadata({channelIndex:2,dataType:1,payloadBytes:4,route:"flood",pathHops:2,pathHashBytes:1})).toEqual({
   channelIndex:2,dataType:1,payloadBytes:4,route:"flood",pathHops:2,pathHashBytes:1,
  });
 });
});
