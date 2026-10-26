import { it, expect } from "vitest";
import { analyzeHashes, packetTypeCounts } from "./routeAnalysis";
import type { LocalEvent } from "./node";
const frame=(route:string,hashes:string[])=>({packet:{route,hashes,scopes:[],payloadBytes:0,width:1,version:1,type:1}}) as Pick<LocalEvent,"packet">;
it("identifiziert lokale eindeutige, unbekannte und kollidierende Repeater-Hashkandidaten ohne Routingnachweis", () => {
  const a="ab"+"00".repeat(31),b="ab"+"11".repeat(31),c="cd"+"22".repeat(31);
  const insights=analyzeHashes([frame("Flood",["ab","cd","ef"]),frame("Direct",["ab"])],[{key:a,name:"A"},{key:b,name:"B"},{key:c,name:"C"}]);
  expect(insights[0]).toMatchObject({hash:"ab",packets:2,confidence:"mehrdeutig"});
  expect(insights.find(x=>x.hash==="cd")).toMatchObject({confidence:"lokaler-kennungsabgleich"});
  expect(insights.find(x=>x.hash==="ef")).toMatchObject({confidence:"unbekannt"});
});
it("zählt ausschließlich tatsächlich verfügbare Pakete",()=>{
 expect(packetTypeCounts([frame("Flood",[]),frame("Direct",[]),frame("Flood",[]),{packet:undefined}])).toEqual([
  {route:"Flood",count:2,local:0,imported:0,unknown:2},
  {route:"Direct",count:1,local:0,imported:0,unknown:1}
 ]);
 expect(analyzeHashes([],[])).toEqual([]);
});


import { summarizePacketTypes, summarizeTransportScopes } from "./routeAnalysis";

it("ROUTE-01: zählt dokumentierte, reservierte und zukünftige Pakettypen getrennt nach Herkunft", () => {
  const event = (type:number, version:number, provenance:"local"|"imported"|"unknown") => ({
    type:provenance==="imported"?"Import":"Empfang",
    source:provenance==="local"?"Lokaler Companion":provenance==="imported"?"Lokale Aufzeichnung (nicht live verifiziert)":"Unbekannt",
    provenance,
    packet:{route:"Flood",type,version,hashes:[],width:1,scopes:[],payloadBytes:7},
  });
  const result = summarizePacketTypes([
    event(9,1,"local"),event(9,1,"imported"),event(12,1,"local"),
    event(9,2,"local"),event(9,1,"unknown"),
  ]);
  expect(result.find(p=>p.type===9 && p.version===1)).toMatchObject({
    documented:true,total:3,local:1,imported:1,unknown:1,label:"Trace (TRACE)",
  });
  expect(result.find(p=>p.type===12)).toMatchObject({documented:false,label:"Reservierter Typ 0x0C"});
  expect(result.find(p=>p.type===9 && p.version===2)).toMatchObject({documented:false});
  expect(result.find(p=>p.type===9 && p.version===2)?.note).toContain("nicht verifiziert");
  expect(JSON.stringify(result)).not.toContain("payloadBytes");
});

it("ROUTE-02: erster Transportcode ist Scope-Code, zweiter bleibt reserviert", () => {
  const event=(route:string,scopes:number[],provenance:"local"|"imported"|"unknown")=>({
    type:provenance==="imported"?"Import":"Empfang",
    source:provenance==="local"?"Lokaler Companion":provenance==="imported"?"Lokale Aufzeichnung (nicht live verifiziert)":"Unbekannt",
    provenance,
    packet:{route,type:4,version:1,hashes:[],width:1,scopes,payloadBytes:0},
  });
  const result=summarizeTransportScopes([
    event("Transport-Flood",[0x1234,0],"local"),
    event("Transport-Direct",[0x1234,0],"imported"),
    event("Transport-Flood",[0x1234,0],"unknown"),
    event("Flood",[0x1234,0],"local"),
    event("Transport-Flood",[0x1234],"local"),
    event("Transport-Direct",[0x1234,0x8],"local"),
    event("Transport-Direct",[70000,0],"local"),
  ]);
  expect(result).toEqual([
    {scopeCode:4660,reservedCode:0,total:3,local:1,imported:1,unknown:1},
    {scopeCode:4660,reservedCode:8,total:1,local:1,imported:0,unknown:0},
  ]);
});

it("ROUTE-01/02: manipulierte Header erscheinen weder als Pfad noch als Statistik",()=>{
 const valid=frame("Flood",["ab"]);
 const forged=[
   {...valid,packet:{...valid.packet!,hashes:["abb"]}},
   {...valid,packet:{...valid.packet!,route:"not-a-route"}},
   {...valid,packet:{...valid.packet!,width:2}},
   {...valid,packet:{...valid.packet!,scopes:[17]}},
   {...valid,packet:{...valid.packet!,type:16}},
 ];
 expect(analyzeHashes(forged,[])).toEqual([]);
 expect(packetTypeCounts(forged)).toEqual([]);
 expect(summarizePacketTypes(forged)).toEqual([]);
 expect(summarizeTransportScopes(forged)).toEqual([]);
});
it("ROUTE-01: ein Hash zweimal im selben Paket zählt als eine Paketbeobachtung",()=>{
 const input=[frame("Direct",["ab","ab"]),frame("Flood",["ab"])];
 expect(analyzeHashes(input,[])).toMatchObject([{hash:"ab",packets:2}]);
});
it("ROUTE-01: Paket- und Hashstatistiken trennen Lokal, Import und unbekannt",()=>{
 const event=(provenance:"local"|"imported"|"unknown")=>({
  ...frame("Flood",["ab"]),
  type:provenance==="imported"?"Import":"Empfang",
  source:provenance==="local"?"Lokaler Companion":
    provenance==="imported"?"Lokale Aufzeichnung (nicht live verifiziert)":"unbekannt",
  provenance
 });
 const data=[event("local"),event("imported"),event("unknown")];
 expect(analyzeHashes(data,[])[0]).toMatchObject({
  packets:3,local:1,imported:1,unknown:1
 });
 expect(packetTypeCounts(data)[0]).toMatchObject({
  route:"Flood",count:3,local:1,imported:1,unknown:1
 });
});
