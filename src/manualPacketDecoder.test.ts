import { describe, expect, it } from "vitest";
import { decodeManualPacket } from "./manualPacketDecoder";

import coreFixtures from "../fixtures/corescope-public-original.json";

describe("manueller Paketdecoder",()=>{
  it("verwendet den bestehenden Parser und gibt nur öffentliche Angaben aus",()=>{
    const result=decodeManualPacket("14 34 12 00 00 42 AB CD EF 12 DE AD BE EF");
    expect(result).toMatchObject({source:"manual_unverified",frameBytes:14,packet:{
      type:5,version:1,route:"Transport-Flood",scopes:[0x1234,0],width:2,hashes:["abcd","ef12"],payloadBytes:4
    }});
    expect(result.sections).toContainEqual({section:"payload",offset:10,length:4});
    expect(JSON.stringify(result)).not.toMatch(/deadbeef|tracePathSnrs|advert|raw/i);
  });
  it("trennt TRACE-Zielhashes von vorzeichenbehafteten SNR-Bytes",()=>{
    const result=decodeManualPacket("2602f80f785634120000000000aabb");
    expect(result.packet.hashes).toEqual([]);
    expect(result.packet.traceTarget).toEqual({width:1,hashes:["aa","bb"],forwardedSnrDb:[-2,3.75]});
    expect(()=>decodeManualPacket("2602f80f785634120000000000aa")).toThrow();
  });
  it("bezeichnet unbekannte Versionen nicht als dokumentierte Typen",()=>{
    const result=decodeManualPacket("55 00 01");
    expect(result.packet.version).toBe(2);
    expect(result.documentedType).toBe(false);
  });
  it.each(["","0","0x150001","15 00","15 C0 01","15 02 AA","15 00 GG","15 00 "+"01".repeat(185)," ".repeat(2049)])("verwirft fehlerhafte Eingaben ohne Teilergebnis",input=>{
    expect(()=>decodeManualPacket(input)).toThrow();
  });
});

describe("historische MIT-CoreScope-Originalvektoren",()=>{
 it.each(coreFixtures)("$name",f=>{
  if(!f.valid){expect(()=>decodeManualPacket(f.hex)).toThrow();return;}
  const routes=["Transport-Flood","Flood","Direct","Transport-Direct"];
  const decoded=decodeManualPacket(f.hex);
  expect(decoded.packet).toMatchObject({route:routes[f.route],type:f.type,version:1,width:f.width,hashes:f.trace?[]:f.hashes,scopes:f.scopes});
  if(f.trace)expect(decoded.packet.traceTarget).toEqual({width:f.width,hashes:f.hashes,forwardedSnrDb:f.forwardedSnrDb});
  if(f.advertFlags)expect(decoded.advertFlags).toMatchObject({...f.advertFlags,signatureStatus:"nicht geprüft"});
  if(f.sections)expect(decoded.sections.map(x=>[x.section,x.offset,x.length])).toEqual(f.sections);
 });
});

it("manueller ADVERT-Decoder exportiert nur nicht-identifizierende Flags, keine signierte Identität oder Nutzdaten",()=>{
 const raw="12 00 "+"AA".repeat(32)+"78563412"+"BB".repeat(64)+"82"+"4E6F6465";
 const result=decodeManualPacket(raw);
 expect(result.advertFlags).toMatchObject({role:"Repeater",nameFlag:true,signatureStatus:"nicht geprüft"});
 expect(JSON.stringify(result)).not.toMatch(/aaaaaa|bbbbbb|4E6F6465|Node"/i);
});
