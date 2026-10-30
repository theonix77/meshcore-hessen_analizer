import {describe,expect,it} from "vitest";
import {decodeLocalStatusResponse,encodeLocalStatusRequest} from "./localContactStatus";
import {officialMeshCoreConstants as Official} from "./officialMeshCoreConstants";

const key="001122334455"+"66".repeat(26);

describe("lokaler Kontaktstatus",()=>{
 it("kodiert die vollständige Zielkennung im offiziellen Anfrageformat",()=>{
  const frame=encodeLocalStatusRequest(key);
  expect(frame).toHaveLength(33);
  expect(frame[0]).toBe(Official.CommandCodes.SendStatusReq);
  expect([...frame.slice(1,7)]).toEqual([0,0x11,0x22,0x33,0x44,0x55]);
 });
 it("dekodiert belegte Repeaterzähler nur für den gewählten Kontakt",()=>{
  const frame=new Uint8Array(64);
  frame[0]=Official.PushCodes.StatusResponse;frame[1]=0;
  frame.set([0,0x11,0x22,0x33,0x44,0x55],2);
  const v=new DataView(frame.buffer);let o=8;
  const u16=(x:number)=>{v.setUint16(o,x,true);o+=2};
  const i16=(x:number)=>{v.setInt16(o,x,true);o+=2};
  const u32=(x:number)=>{v.setUint32(o,x,true);o+=4};
  u16(4100);u16(2);i16(-112);i16(-86);
  [10,4,30,3600,3,1,7,2].forEach(u32);
  u16(1);i16(-9);u16(2);u16(3);u32(25);u32(4);
  expect(decodeLocalStatusResponse(frame,key)).toEqual({
   batteryMilliVolts:4100,txQueueLength:2,noiseFloor:-112,lastRssi:-86,
   packetsReceived:10,packetsSent:4,txAirTimeSeconds:30,uptimeSeconds:3600,
   sentFlood:3,sentDirect:1,receivedFlood:7,receivedDirect:2,
   errorEvents:1,lastSnrRaw:-9,directDuplicates:2,floodDuplicates:3,
   rxAirTimeSeconds:25,receiveErrors:4,
  });
 });
 it("weist Antworten anderer Kontakte und kurze Rahmen zurück",()=>{
  const wrong=new Uint8Array(56);wrong[0]=Official.PushCodes.StatusResponse;
  expect(()=>decodeLocalStatusResponse(wrong,key)).toThrow(/ausgewählten Kontakt/);
  expect(()=>decodeLocalStatusResponse(new Uint8Array([Official.PushCodes.StatusResponse]),key)).toThrow(/unvollständig/);
 });
});
