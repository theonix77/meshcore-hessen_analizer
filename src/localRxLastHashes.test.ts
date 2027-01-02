import {describe,expect,it}from"vitest";
import {localRxLastHashes,localRxLastHashesCsv,visibleLocalRxLastHashes,localRxHashReceipts,localRxHashKey,visibleRxHashReceipts,filterLocalRxHashes,defaultRxHashFilters,localRxLastHashesJson,localRxHashReceiptsCsv}from"./localRxLastHashes";
import type {LocalEvent}from"./node";

const now=Date.parse("2026-10-29T12:00:00Z");
function rx(at="2026-10-29T11:55:00Z",extra:Partial<LocalEvent>={}):LocalEvent{
 return {id:"1",at,type:"Empfang",source:"Lokaler Companion",provenance:"local",
  timeBasis:"browser-receipt",detail:"",packet:{route:"Flood",type:5,version:1,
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
 it("zählt weder alte TRACE-SNR-Bytes noch Zielhashes als letzten Funkpfad",()=>{
  const event=rx(undefined,{packet:{...rx().packet!,type:9,route:"Direct",hashes:["f8","0f"],traceTarget:{width:1,hashes:["aa","bb"],forwardedSnrDb:[-2,3.75]}}});
  expect(localRxHashReceipts([event],now)).toEqual([]);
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

describe("RX-Pfadradar: Signalstatistik, Filter und exakte Einzelbelege",()=>{
 it("berechnet Min/Max/Mittelwert pro Hash ausschließlich aus gültigen RX-Werten",()=>{
  const result=localRxLastHashes([
   rx(undefined,{snr:-4.25,rssi:-94}),
   rx("2026-10-29T11:58:00Z",{snr:2.75,rssi:-70}),
   rx(undefined,{snr:-4.1,rssi:-90.5}),
   rx(undefined,{snr:32,rssi:-129}),
   rx(undefined,{provenance:"imported",snr:30,rssi:0}),
   rx(undefined,{timeBasis:"recorded",snr:30,rssi:0}),
  ],stations,now);
  expect(result).toHaveLength(1);
  expect(result[0].receptions).toBe(4);
  expect(result[0].snr).toEqual({count:2,min:-4.25,max:2.75,mean:-0.75});
  expect(result[0].rssi).toEqual({count:2,min:-94,max:-70,mean:-82});
 });
 it("trennt Hashbreiten, ermöglicht kombinierte Filter und sortiert fehlende Werte zuletzt",()=>{
  const two={...rx().packet!,width:2,hashes:["b012"]};
  const rows=localRxLastHashes([rx(undefined,{snr:-10}),rx(undefined,{packet:two,snr:5}),
   rx(undefined,{packet:{...rx().packet!,hashes:["ff"]}})],stations,now);
  expect(rows).toHaveLength(3);
  const filtered=filterLocalRxHashes(rows,{...defaultRxHashFilters,query:"b0",width:1,assignment:"ambiguous"});
  expect(filtered.map(localRxHashKey)).toEqual(["1:b0"]);
  expect(filterLocalRxHashes(rows,{...defaultRxHashFilters,order:"snr"}).map(localRxHashKey)).toEqual(["2:b012","1:b0","1:ff"]);
  expect(filterLocalRxHashes(rows,{...defaultRxHashFilters,query:"rpt-a"}).map(localRxHashKey)).toEqual(["1:b0"]);
 });
 it("derselbe vollständige Schlüssel ist kein zweiter Kandidat",()=>{
  const rows=localRxLastHashes([rx()],[stations[0],{...stations[0],key:stations[0].key.toUpperCase()}],now);
  expect(rows[0].assignment).toBe("local-prefix-candidate");
  expect(rows[0].candidates).toEqual(["RPT-A"]);
 });
 it("zeigt und exportiert nur die neuesten 100 Belege der exakt ausgewählten Hashbreite ohne Freitexte",()=>{
  const receipts=localRxHashReceipts([
   ...Array.from({length:105},(_,i)=>rx(new Date(now-i*1000).toISOString(),{snr:1.25,rssi:-93,detail:"PRIVATE_PAYLOAD"})),
   rx(undefined,{packet:{...rx().packet!,width:2,hashes:["b012"]}}),
   rx(undefined,{provenance:"imported"}),rx(undefined,{timeBasis:"recorded"}),
  ],now);
  const visible=visibleRxHashReceipts(receipts,"1:b0");
  expect(visible).toHaveLength(100);
  expect(visible.every(row=>row.hash==="b0"&&row.width===1)).toBe(true);
  expect(visible[0].at).toBe(new Date(now).toISOString());
  expect(visible[99].at).toBe(new Date(now-99_000).toISOString());
  const csv=localRxHashReceiptsCsv(visible);
  expect(csv.split("\r\n")).toHaveLength(101);
  expect(csv).not.toContain("PRIVATE_PAYLOAD");
  expect(csv).not.toContain("b012");
  expect(csv).toContain(";1.25;-93");
 });
 it("erhält null statt erfundener Null-Messwerte und gibt nur ausgewählte Gruppen aus",()=>{
  const rows=localRxLastHashes([rx(),rx(undefined,{packet:{...rx().packet!,hashes:["ff"]},snr:0,rssi:0})],stations,now);
  const visible=filterLocalRxHashes(rows,{...defaultRxHashFilters,query:"b0"});
  const data=JSON.parse(localRxLastHashesJson(visible,60,new Date(now).toISOString()));
  expect(data.rows).toHaveLength(1);
  expect(data.rows[0]).toMatchObject({hash:"b0",snr:null,rssi:null});
  const zero=rows.find(row=>row.hash==="ff");
  expect(zero?.snr).toEqual({count:1,min:0,max:0,mean:0});
  expect(localRxLastHashesCsv(visible)).toContain("snr_samples;snr_min_db");
  expect(localRxLastHashesCsv(visible)).not.toContain('"ff"');
 });
});
