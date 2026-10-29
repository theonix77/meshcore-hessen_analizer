import {expect,it} from "vitest";
import {parseMeshCorePacketLayout} from "./meshcorePacketLayout";
import {packet} from "./protocol";
import {packetSections} from "./litescopePacketSections";

it("benutzt ein gemeinsames offizielles Headerlayout für Paketmonitor und Decoder",()=>{
 const bytes=new Uint8Array([16,0x34,0x12,0,0,0x42,0xab,0xcd,0xef,0x12,1]);
 const layout=parseMeshCorePacketLayout(bytes);
 expect(layout).toMatchObject({
   routeType:0,payloadType:4,payloadVersion:1,
   transportBytes:4,hashSize:2,hashCount:2,pathBytes:4,
   pathOffset:6,payloadOffset:10,
 });
 expect(packet(bytes)).toMatchObject({route:"Transport-Flood",hashes:["abcd","ef12"],payloadBytes:1});
 expect(packetSections(bytes)).toEqual([
   {section:"header",offset:0,length:1},
   {section:"transport",offset:1,length:4},
   {section:"pathLen",offset:5,length:1},
   {section:"path",offset:6,length:4},
   {section:"payload",offset:10,length:1},
 ]);
});
it("verwirft reservierte Breiten, abgeschnittene Pfade und Paketüberschreitungen",()=>{
 expect(()=>parseMeshCorePacketLayout(new Uint8Array([1,0xc1,1]))).toThrow();
 expect(()=>parseMeshCorePacketLayout(new Uint8Array([1,0x42,1]))).toThrow();
 expect(()=>parseMeshCorePacketLayout(new Uint8Array(255))).toThrow();
 expect(()=>parseMeshCorePacketLayout(new Uint8Array([0]))).toThrow();
});
it("verwirft header-only Frames ohne Payload gemäß Firmware",()=>{
 for(const frame of [
  Uint8Array.from([0x11,0]),
  Uint8Array.from([0x51,0]),
  Uint8Array.from([0,0,0,0,0,0]),
 ]){
  expect(()=>parseMeshCorePacketLayout(frame)).toThrow();
 }
 expect(parseMeshCorePacketLayout(Uint8Array.from([0x11,0,0xaa])).payloadOffset).toBe(2);
});
it("unterscheidet alle vier Routingtypen des MeshCore-Headerformats",()=>{
 for(let route=0;route<4;route++){
  const b=route===0||route===3?new Uint8Array([route,0,0,0,0,0,0xaa]):new Uint8Array([route,0,0xaa]);
  expect(parseMeshCorePacketLayout(b).routeType).toBe(route);
  expect(parseMeshCorePacketLayout(b).transportBytes).toBe(route===0||route===3?4:0);
 }
});
