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
