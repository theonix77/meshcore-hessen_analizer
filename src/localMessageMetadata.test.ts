import {describe,expect,it} from "vitest";
import {decodeLocalMessageMetadata} from "./localMessageMetadata";
import {officialMeshCoreConstants as Official} from "./officialMeshCoreConstants";

describe("lokale Nachrichtenmetadaten",()=>{
 it("verwirft Inhalt und Kontaktkennung aus einem Legacy-Kontaktrahmen",()=>{
  const frame=new Uint8Array([
   Official.ResponseCodes.ContactMsgRecv,
   1,2,3,4,5,6,
   2,0,
   0x78,0x56,0x34,0x12,
   0x67,0x65,0x68,0x65,0x69,0x6d,
  ]);
  const result=decodeLocalMessageMetadata(frame);
  expect(result).toEqual({
   kind:"contact",format:"legacy",route:"flood",pathHops:2,
   textType:0,senderTimestamp:0x12345678,textBytes:6,
  });
  expect(JSON.stringify(result)).not.toContain("geheim");
  expect(JSON.stringify(result)).not.toContain("010203040506");
 });
 it("liest nur SNR und Routingmetadaten eines direkten V3-Kanalrahmens",()=>{
  const frame=new Uint8Array([
   Official.ResponseCodes.ChannelMsgRecvV3,
   0xf8,0,0,
   3,0xff,2,
   1,0,0,0,
   0x61,0x62,
  ]);
  expect(decodeLocalMessageMetadata(frame)).toEqual({
   kind:"channel",format:"v3",route:"direct",pathHops:null,
   textType:2,senderTimestamp:1,textBytes:2,snr:-2,channelIndex:3,
  });
 });
 it("weist unvollständige oder fremde Rahmen zurück",()=>{
  expect(()=>decodeLocalMessageMetadata(new Uint8Array([99]))).toThrow(/unterstützter/);
  expect(()=>decodeLocalMessageMetadata(new Uint8Array([Official.ResponseCodes.ContactMsgRecvV3,0]))).toThrow(/unvollständig/);
 });
});
