import { expect,it } from "vitest";
import type { LocalEvent } from "./node";
import { publicEventMetadata } from "./privacy";

it("RX-06: Whitelist verhindert Rohdaten, private Nachrichten und geheime Zusatzfelder im Export",()=>{
 const e = {
   at:"2026-10-20T10:00:00Z",type:"Empfang",source:"Lokaler Companion",
   id:"private-id",detail:"PRIVATER_NACHRICHTENTEXT",
   privateMessage:"GEHEIMNIS-NACHRICHT",deviceSecret:"GEHEIM-SCHLUESSEL",
   snr:-9,packet:{
     route:"Flood",type:2,version:1,width:1,hashes:["aa"],scopes:[],payloadBytes:42,
     payload:"GEHEIM-PAYLOAD",channelKey:"SUPERSECRET",tracePathSnrs:[-2]
   }
 } as unknown as LocalEvent;
 const result=publicEventMetadata(e);
 const txt=JSON.stringify(result);
 expect(result).toMatchObject({snr:-9,packet:{hashes:["aa"],payloadBytes:42}});
 for(const forbidden of ["PRIVATER_NACHRICHTENTEXT","GEHEIMNIS-NACHRICHT","GEHEIM-SCHLUESSEL",
  "GEHEIM-PAYLOAD","SUPERSECRET","channelKey","tracePathSnrs","private-id"]){
   expect(txt).not.toContain(forbidden);
 }
});
it("RX-06: ein fehlender SNR-Wert wird nie als 0 dB ausgegeben",()=>{
 const x=publicEventMetadata({at:"2026-10-20T10:00:00Z",type:"Advert",source:"Test",id:"a",detail:""} as LocalEvent);
 expect("snr" in x).toBe(false);
});

it("RX-06: ein Ereignistyp oder Quelle mit geheimem Freitext gelangt nicht in JSON-Export",()=>{
  const event = {at:"2026-10-21T10:00:00Z",id:"x",type:"PASSWORT_PRIVAT",
    source:"SECRET_API_KEY",firmware:"PRIVATE_TOKEN",detail:"PRIVATE_MESSAGE",uncertainty:"SECRET_FIELD",
    packet:{route:"Flood",type:2,version:1,width:1,hashes:["aa"],scopes:[],payloadBytes:0}
  } as unknown as LocalEvent;
  const exported=JSON.stringify(publicEventMetadata(event));
  for(const secret of ["PASSWORT_PRIVAT","SECRET_API_KEY","PRIVATE_TOKEN","PRIVATE_MESSAGE","SECRET_FIELD"])
    expect(exported).not.toContain(secret);
  expect(JSON.parse(exported).packet.hashes).toEqual(["aa"]);
});

it("RX-06: untrusted field values cannot leak from packet or origin metadata",()=>{
 const unsafe="CONFIDENTIAL_TEST_PAYLOAD";
 const e={at:"2026-10-21T09:00:00Z",id:"x",type:"Empfang",
  source:"Lokaler Companion",detail:unsafe,provenance:unsafe,timeBasis:unsafe,
  snr:unsafe,rssi:unsafe,protocolVersion:unsafe,
  packet:{route:unsafe,type:2,version:1,width:1,hashes:["aa"],scopes:[],payloadBytes:0}
 } as unknown as LocalEvent;
 const result=publicEventMetadata(e);
 expect(JSON.stringify(result)).not.toContain(unsafe);
 expect(result.packet).toBeUndefined();
 expect(result).toMatchObject({provenance:"unknown",timeBasis:"unknown"});
 expect(result).not.toHaveProperty("snr");
});
it("RX-06: valid transport paths survive, invalid widths or scopes do not",()=>{
 const e={at:"2026-10-21T09:00:00Z",id:"x",type:"Empfang",source:"Lokaler Companion",
  detail:"",packet:{route:"Transport-Flood",type:5,version:1,width:2,
   hashes:["abcd"],scopes:[0x1234,0],payloadBytes:5}} as LocalEvent;
 expect(publicEventMetadata(e).packet?.hashes).toEqual(["abcd"]);
 for(const packet of [
   {...e.packet!,hashes:["ab"]},
   {...e.packet!,scopes:[0x1234]},
   {...e.packet!,width:4},
   {...e.packet!,route:"Flood"},
   {...e.packet!,payloadBytes:NaN}
 ]){
  expect(publicEventMetadata({...e,packet}).packet).toBeUndefined();
 }
});

it("RX-06/DATA-03: Trace reception relation is validated, not free-form metadata",()=>{
 const e={id:"x",at:"2026-10-21T10:00:00Z",type:"Trace",
  source:"Lokaler Companion",detail:"",snr:-7,
  traceMatch:"unsupported-width"} as LocalEvent;
 expect(publicEventMetadata(e)).toMatchObject({
  type:"Trace",traceMatch:"unsupported-width",snr:-7});
 expect(publicEventMetadata({...e,traceMatch:"MY_PRIVATE_TOKEN"} as unknown as LocalEvent))
  .not.toHaveProperty("traceMatch");
 expect(publicEventMetadata({...e,type:"Import"})).not.toHaveProperty("traceMatch");
});

it("ROUTE-02/RX-06: Packet-Export begrenzt Hashanzahl und Pfadbytes wie der Rohdecoder",()=> {
 const packet=(width:number,count:number)=>({route:"Flood",type:2,version:1,width,
   hashes:Array(count).fill("ab".repeat(width)),scopes:[],payloadBytes:0});
 const e={id:"packet-bounds",at:"2026-10-21T10:00:00Z",type:"Empfang",
   source:"Lokaler Companion",detail:""} as LocalEvent;
 expect(publicEventMetadata({...e,packet:packet(3,21)}).packet?.hashes).toHaveLength(21);
 expect(publicEventMetadata({...e,packet:packet(1,63)}).packet?.hashes).toHaveLength(63);
 for(const [width,count] of [[1,64],[3,22],[3,64]]){
   expect(publicEventMetadata({...e,packet:packet(width,count)}).packet).toBeUndefined();
 }
});

it("RX-06: SNR metadata must be representable as a signed quarter-dB Companion byte",()=>{
 const event={id:"quarter",at:"2026-10-21T14:00:00Z",type:"Empfang",
  source:"Lokaler Companion",detail:"",snr:-9.1} as LocalEvent;
 // The official Companion logRxRaw writes int8_t(snr * 4).
 expect(publicEventMetadata(event)).not.toHaveProperty("snr");
 expect(publicEventMetadata({...event,snr:0}).snr).toBe(0);
 expect(publicEventMetadata({...event,snr:-9.25}).snr).toBe(-9.25);
 expect(publicEventMetadata({...event,snr:-32}).snr).toBe(-32);
 expect(publicEventMetadata({...event,snr:31.75}).snr).toBe(31.75);
 expect(publicEventMetadata({...event,snr:31.8})).not.toHaveProperty("snr");
});

it("RX-06: RSSI must be an integral signed-byte Companion reading",()=>{
 const e={id:"rssi",at:"2026-10-21T14:00:00Z",type:"Empfang",
  source:"Lokaler Companion",detail:"",rssi:-90.5} as LocalEvent;
 expect(publicEventMetadata(e)).not.toHaveProperty("rssi");
 for(const valid of [-128,-90,0,127])
  expect(publicEventMetadata({...e,rssi:valid}).rssi).toBe(valid);
 expect(publicEventMetadata({...e,rssi:127.5})).not.toHaveProperty("rssi");
});

it("TRACE: exportiert nur validierte Zielhashes und Fortschrittsmesswerte getrennt",()=>{
 const e={id:"trace",at:"2026-10-21T14:00:00Z",type:"Empfang",source:"Lokaler Companion",detail:"",packet:{route:"Direct",type:9,version:1,width:1,hashes:["f8","0f"],scopes:[],payloadBytes:11,traceTarget:{width:1,hashes:["aa","bb"],forwardedSnrDb:[-2,3.75]}}} as LocalEvent;
 expect(publicEventMetadata(e).packet).toMatchObject({hashes:[],traceTarget:{width:1,hashes:["aa","bb"],forwardedSnrDb:[-2,3.75]}});
 expect(publicEventMetadata({...e,packet:{...e.packet!,traceTarget:{width:1,hashes:["aa"],forwardedSnrDb:[-2,3.75]}}}).packet?.traceTarget).toEqual({width:1,hashes:["aa"]});
});
