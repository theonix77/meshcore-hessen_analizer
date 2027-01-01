import { expect, it } from "vitest";
import { packetSections, safePacketSections } from "./litescopePacketSections";
import { packet } from "./protocol";
import { publicPacketMetadata } from "./privacy";

it("liteScope: transport, 2-byte path hashes and public offsets",()=>{
 const raw=Uint8Array.from([16,0x34,0x12,0,0,0x42,0xab,0xcd,0xef,0x12,1]);
 const sections=packetSections(raw);
 expect(sections.map(v=>[v.section,v.offset,v.length])).toEqual([
   ["header",0,1],["transport",1,4],["pathLen",5,1],
   ["path",6,4],["payload",10,1],
 ]);
 expect(packet(raw).hashes).toEqual(["abcd","ef12"]);
 expect(safePacketSections(sections)).toEqual(sections);
});
it("liteScope: ADVERT with location and name exposes no private bytes",()=>{
 const raw=new Uint8Array(2+100+1+8+5);
 raw[0]=0x11;raw[1]=0;raw[102]=0x90;
 raw.set([65,66,67,0],111);
 const sections=packetSections(raw);
 expect(sections.map(v=>v.section)).toEqual([
  "header","pathLen","pubKey","timestamp","signature","flags",
  "latitude","longitude","name"
 ]);
 expect(sections.find(v=>v.section==="name")?.length).toBe(5);
 expect(JSON.stringify(sections)).not.toContain("ABC");
 expect(publicPacketMetadata(packet(raw))).not.toHaveProperty("sections");
});
it("liteScope: incomplete ADVERT extension remains opaque",()=>{
 const raw=new Uint8Array(107);
 raw[0]=0x11;raw[102]=0x10;
 expect(packetSections(raw).some(v=>v.section==="latitude")).toBe(false);
 expect(packetSections(raw).at(-1)).toMatchObject({section:"payload",length:4});
});
it("liteScope: invalid path lengths and oversized packets fail closed",()=>{
 for(const raw of [Uint8Array.of(1,0xc1,1),Uint8Array.of(0),
   new Uint8Array(254),Uint8Array.of(1,0x42,0xaa)]){
  expect(()=>packetSections(raw)).toThrow();
 }
});
it("liteScope: maximum legal 254-byte transport packet is accepted",()=>{
 const raw=new Uint8Array(254);
 raw[0]=0x00; // v1 REQ, transport flood
 raw[5]=0x60; // 32 path hashes x 2 bytes = MAX_PATH_SIZE 64
 const sections=packetSections(raw);
 expect(sections.map(v=>[v.section,v.offset,v.length])).toEqual([
  ["header",0,1],["transport",1,4],["pathLen",5,1],
  ["path",6,64],["payload",70,184],
 ]);
 expect(packet(raw)).toMatchObject({width:2,payloadBytes:184});
 expect(safePacketSections(sections)).toEqual(sections);
});
it("liteScope: untrusted imported section metadata cannot fabricate contents",()=>{
 const safe=packetSections(Uint8Array.from([1,0x01,0xaa,0x55]));
 expect(safePacketSections(safe)).toEqual(safe);
 expect(safePacketSections([{...safe[0],section:"private"},...safe.slice(1)])).toEqual([]);
 expect(safePacketSections([safe[0],{...safe[1],offset:100},...safe.slice(2)])).toEqual([]);
 expect(safePacketSections([{...safe[0],length:400},...safe.slice(1)])).toEqual([]);
 expect(JSON.stringify(safePacketSections(safe.map(x=>({...x,secret:"PRIVATE"}))))).not.toContain("PRIVATE");
});

it("liteScope: abgeschnittene Standortdaten mit gesetztem Name-Flag bleiben opak",()=>{
 const raw=new Uint8Array(107); // header/path + 100 ADVERT bytes + flags + 4 bytes
 raw[0]=0x11;raw[102]=0x90; // location and name, but only half of location
 raw.set([65,66,67,0],103);
 const sections=packetSections(raw);
 expect(sections.some(v=>["latitude","longitude","name"].includes(v.section))).toBe(false);
 expect(sections.at(-1)).toMatchObject({section:"payload",offset:103,length:4});
 expect(JSON.stringify(sections)).not.toContain("ABC");
});

it("offizielles ADVERT-Namensfeld umfasst den gesamten Rest nach optionalen Fähigkeitsfeldern",()=>{
 const raw=new Uint8Array(2+101+4+40);raw[0]=0x11;raw[102]=0xe2;raw.fill(65,107);raw[111]=0;
 const parts=packetSections(raw);
 expect(parts.slice(-3)).toEqual([{section:"capability1",offset:103,length:2},{section:"capability2",offset:105,length:2},{section:"name",offset:107,length:40}]);
 expect(parts.some(p=>p.section==="payload")).toBe(false);
});
