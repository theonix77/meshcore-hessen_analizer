import {describe,expect,it}from"vitest";
import {localRxLastHashes,localRxLastHashesCsv,visibleLocalRxLastHashes}from"./localRxLastHashes";
import type {LocalEvent}from"./node";

const now=Date.parse("2026-10-29T12:00:00Z");
function rx(at="2026-10-29T11:55:00Z",extra:Partial<LocalEvent>={}):LocalEvent{
 return {id:"1",at,type:"Empfang",source:"Lokaler Companion",provenance:"local",
  timeBasis:"browser-receipt",detail:"",packet:{route:"Flood",type:9,version:1,
   hashes:["aa","b0"],width:1,scopes:[],payloadBytes:0},...extra};
}
const stations=[
 {key:"b0"+"1".repeat(62),name:"RPT-A"},
 {key:"b0"+"2".repeat(62),name:"RPT-B"},
];
describe("HopRadar-RX-Referenz: nur belegte lokale Pfad-Hashes",()=>{
 it("zählt lokale RX-Pakete und kennzeichnet Hashkollisionen",()=>{
  const result=localRxLastHashes([rx(),rx("2026-10-29T11:59:00Z")],stations,now);
  expect(result).toHaveLength(1);
  expect(result[0]).toMatchObject({hash:"b0",receptions:2,assignment:"ambiguous"});
  expect(result[0].candidates).toEqual(["RPT-A","RPT-B"]);
 });
 it("ignoriert Import, Demo, fehlende und veraltete RX-Rahmen",()=>{
  const result=localRxLastHashes([
   rx("2026-10-29T10:00:00Z"),rx(undefined,{provenance:"imported"}),
   rx(undefined,{source:"Demo"}),rx(undefined,{type:"Trace"}),
   rx(undefined,{packet:undefined}),rx(),
  ],stations,now);
  expect(result).toHaveLength(1);
  expect(result[0].receptions).toBe(1);
 });
 it("respektiert den ausdrücklich gewählten RX-Zeitraum",()=>{
  expect(localRxLastHashes([rx("2026-10-29T11:30:00Z")],stations,now,15*60_000)).toHaveLength(0);
  expect(localRxLastHashes([rx("2026-10-29T11:30:00Z")],stations,now,60*60_000)).toHaveLength(1);
 });
 it("exportiert nur aggregierte sichtbare Hashgruppen und schützt CSV",()=>{
  const rows=localRxLastHashes([rx()], [{key:"b0"+"1".repeat(62),name:"=FORMEL"}],now);
  const csv=localRxLastHashesCsv(rows);
  expect(csv).toContain("'=FORMEL");
  expect(csv).not.toContain("Lokaler Companion");
  expect(csv.split("\r\n")).toHaveLength(2);
 });
 it("begrenzt Anzeige und CSV-Grundlage auf exakt dieselben 50 Gruppen",()=>{
  const rows=Array.from({length:55},(_,i)=>({hash:i.toString(16).padStart(2,"0"),width:1,receptions:1,lastReceivedAt:"2026-10-29T11:59:00Z",candidates:[],assignment:"unknown" as const}));
  const visible=visibleLocalRxLastHashes(rows);
  expect(visible).toHaveLength(50);
  expect(localRxLastHashesCsv(visible).split("\r\n")).toHaveLength(51);
  expect(visibleLocalRxLastHashes(rows,0)).toEqual([]);
 });
 it("ordnet bei genau einem Präfix nur einen möglichen Kontakt zu",()=>{
  const result=localRxLastHashes([rx()],stations.slice(0,1),now);
  expect(result[0].assignment).toBe("local-prefix-candidate");
  expect(result[0].candidates).toEqual(["RPT-A"]);
 });
});
