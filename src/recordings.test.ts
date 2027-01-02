import {expect,it} from "vitest";
import {importRecording} from "./recordings";
import {publicEventMetadata} from "./privacy";

it("importiert zuvor gefilterte JSON-Metadaten als nicht live verifizierte Ereignisse",()=>{
 const text=JSON.stringify({version:1,source:"Lokaler Browserexport",events:[{
   id:"forged-live",at:"2026-10-20T11:00:00.000Z",type:"Empfang",
   source:"Lokaler Companion",detail:"möglicher Nachrichteninhalt darf nicht übernommen werden",
   snr:-9.25,rssi:-98,
   packet:{route:"Flood",hashes:["aabb"],scopes:[],type:2,version:1,width:2,payloadBytes:8}
 }]});
 const e=importRecording(text)[0];
 expect(e.type).toBe("Import");
 expect(e.source).toContain("nicht live verifiziert");
 expect(e.detail).not.toContain("Nachrichteninhalt");
 expect(e.packet?.hashes).toEqual(["aabb"]);
 expect(e.snr).toBe(-9.25);
 expect(e.id).not.toBe("forged-live");
});
it("weist unsichere fremde Paketmetadaten und Formfehler zurück",()=>{
 expect(()=>importRecording(JSON.stringify({version:1,events:[{
  at:"2026-10-20T11:00:00Z",type:"Empfang",packet:{route:"Flood",hashes:["<script>"],scopes:[],type:1,version:1,width:1,payloadBytes:0}
 }]}))).toThrow("Ungültige Paketmetadaten");
 expect(()=>importRecording(JSON.stringify({version:1,events:[{at:"kaputt",type:"Empfang"}]}))).toThrow();
 expect(()=>importRecording(JSON.stringify({version:1,events:Array(1001).fill({})}))).toThrow("1.000");
});

it("bewahrt nur validierte Versions-/Unsicherheitsmetadaten aus dem RX-Monitor-JSON auf",()=>{
 const file={version:1,events:[{at:"2026-10-20T12:00:00Z",type:"Empfang",
  source:"Lokaler Companion",firmware:"v1.14.2",protocolVersion:3,
  timeBasis:"browser-receipt",uncertainty:"Browserempfangszeit",
  snr:0,rssi:-100}]};
 const imported=importRecording(JSON.stringify(file))[0];
 expect(imported).toMatchObject({provenance:"imported",firmware:"v1.14.2",
  protocolVersion:3,timeBasis:"browser-receipt",snr:0,
  uncertainty:"Browserempfangszeit"});
 const legacy=importRecording(JSON.stringify({version:1,events:[{at:"2026-10-20T12:00:00Z",type:"Empfang"}]}))[0];
 expect(legacy.protocolVersion).toBeUndefined();
 expect(legacy.timeBasis).toBe("recorded");
 expect(legacy.uncertainty).toContain("nicht unabhängig verifiziert");
 expect(()=>importRecording(JSON.stringify({version:1,events:[{at:"2026-10-20T12:00:00Z",
   type:"Empfang",protocolVersion:"3"}]}))).toThrow("Companion-Protokoll");
});

it("RX-06: frei eingegebene Import-Ereignistypen werden nicht in Details gespiegelt",()=>{
  const events=importRecording(JSON.stringify({version:1,events:[{
    at:"2026-10-21T09:00:00Z",type:"PRIVATE_MESSAGE_CONTENT",source:"hidden",
    detail:"PRIVATE_TEXT"
  }]}));
  expect(JSON.stringify(events)).not.toContain("PRIVATE_MESSAGE_CONTENT");
  expect(JSON.stringify(events)).not.toContain("PRIVATE_TEXT");
});


it("RX-06: frei angegebene Routing-, Firmware- und Unsicherheitswerte werden nicht sichtbar",()=>{
 const injected="CONFIDENTIAL_IMPORT_TEXT";
 const record={at:"2026-10-21T10:00:00Z",type:"Empfang",
   firmware:injected,uncertainty:injected,
   packet:{route:injected,type:2,version:1,width:1,hashes:["aa"],scopes:[],payloadBytes:0}};
 expect(()=>importRecording(JSON.stringify({version:1,events:[record]}))).toThrow("Ungültige Paketmetadaten");
 const imported=importRecording(JSON.stringify({version:1,events:[{
   ...record,packet:{...record.packet,route:"Flood"}
 }]}))[0];
 expect(imported.firmware).toBeUndefined();
 expect(imported.uncertainty).toContain("nicht unabhängig verifiziert");
 expect(JSON.stringify(imported)).not.toContain(injected);
});

it("ROUTE-02: importierte Paketpfade und Transportscopes müssen zum Header passen",()=>{
 const base={route:"Flood",hashes:["aabb"],scopes:[],type:2,version:1,width:2,payloadBytes:0};
 const file=(packet:unknown)=>JSON.stringify({version:1,events:[{
  at:"2026-10-21T10:00:00Z",type:"Empfang",packet}]});
 expect(importRecording(file(base))[0].packet?.hashes).toEqual(["aabb"]);
 for(const invalid of [
  {...base,width:1},
  {...base,scopes:[123]},
  {...base,route:"Transport-Flood"},
 ]){
  expect(()=>importRecording(file(invalid))).toThrow("Ungültige Paketmetadaten");
 }
});

it("RX-06/ROUTE-02: valider Replay-Import bleibt markiert und nur technische Werte werden erneut exportiert",()=>{
 const privateText="SENSITIVE_REPLAY_DETAIL";
 const file={version:1,events:[{
  at:"2026-10-21T10:00:00Z",type:"Empfang",source:"Lokaler Companion",
  provenance:"local",detail:privateText,uncertainty:privateText,
  firmware:"v1.14.2",snr:-9.25,rssi:-98,
  packet:{route:"Flood",type:2,version:1,width:2,
   hashes:["aabb"],scopes:[],payloadBytes:8}
 }]};
 const event=importRecording(JSON.stringify(file))[0];
 expect(event.provenance).toBe("imported");
 expect(event.source).toContain("nicht live verifiziert");
 const safe=publicEventMetadata(event);
 expect(safe).toMatchObject({
  provenance:"imported",snr:-9.25,rssi:-98,
  packet:{route:"Flood",width:2,hashes:["aabb"],scopes:[]}
 });
 expect(JSON.stringify(safe)).not.toContain(privateText);
 expect(JSON.stringify(event)).not.toContain(privateText);
});

it("RX-06: imported signal values must fit the actual Companion RX_LOG byte range",()=>{
 const base={version:1,events:[{
  at:"2026-10-21T10:00:00Z",type:"Empfang",snr:-32,rssi:-128,
 }]};
 const file=(snr:number,rssi:number)=>JSON.stringify({
  ...base,events:[{...base.events[0],snr,rssi}]
 });
 expect(importRecording(file(-32,-128))[0]).toMatchObject({snr:-32,rssi:-128});
 expect(importRecording(file(31.75,127))[0]).toMatchObject({snr:31.75,rssi:127});
 for(const [snr,rssi] of [[32,-80],[-32.25,-80],[-8,128],[-8,-129],[99999,99999]]){
  expect(()=>importRecording(file(snr,rssi))).toThrow("Ungültige Empfangswerte");
 }
});

it("ROUTE-02/RX-06: importierte Hashpfade halten die echten Headergrenzen ein",()=> {
 const file=(width:number,count:number)=>JSON.stringify({version:1,events:[{
   at:"2026-10-21T10:00:00Z",type:"Empfang",
   packet:{route:"Flood",type:2,version:1,width,
     hashes:Array(count).fill("ab".repeat(width)),scopes:[],payloadBytes:0}
 }]});
 expect(importRecording(file(3,21))[0].packet?.hashes).toHaveLength(21);
 expect(importRecording(file(1,63))[0].packet?.hashes).toHaveLength(63);
 for(const [width,count] of [[1,64],[3,22],[3,64]]){
   expect(()=>importRecording(file(width,count))).toThrow("Ungültige Paketmetadaten");
 }
});

it("RX-06: imported Companion RX SNR rejects in-range values not encoded in quarter-dB",()=>{
 const file=(snr:number)=>JSON.stringify({version:1,events:[{
  at:"2026-10-21T14:00:00Z",type:"Empfang",snr,rssi:-90
 }]});
 for(const valid of [-32,-9.25,0,31.75])
  expect(importRecording(file(valid))[0].snr).toBe(valid);
 for(const forged of [-9.1,0.1,30.8])
  expect(()=>importRecording(file(forged))).toThrow("Ungültige Empfangswerte");
});

it("RX-06: imported RSSI cannot contain decimals absent from signed-byte Companion RX log",()=>{
 const data=(rssi:number)=>JSON.stringify({version:1,events:[{
  at:"2026-10-21T14:00:00Z",type:"Empfang",snr:-9.25,rssi
 }]});
 for(const rssi of [-128,-90,0,127])
  expect(importRecording(data(rssi))[0].rssi).toBe(rssi);
 for(const forged of [-90.5,-0.25,127.5])
  expect(()=>importRecording(data(forged))).toThrow("Ungültige Empfangswerte");
});

it("TRACE: Import bewahrt separat validierte Zielmetadaten, verwirft mehrdeutige Altpfade",()=>{
 const p={route:"Direct",type:9,version:1,width:1,hashes:[],scopes:[],payloadBytes:11,traceTarget:{width:1,hashes:["aa","bb"],forwardedSnrDb:[-2,3.75]}};
 const file=(packet:unknown)=>JSON.stringify({version:1,events:[{at:"2026-10-21T14:00:00Z",type:"Empfang",packet}]});
 const imported=importRecording(file(p))[0];
 expect(imported.provenance).toBe("imported");
 expect(publicEventMetadata(imported).packet).toMatchObject({hashes:[],traceTarget:p.traceTarget});
 const older=importRecording(file({...p,traceTarget:undefined,hashes:["f8","0f"]}))[0];
 expect(older.packet?.hashes).toEqual([]);expect(older.packet?.traceTarget).toBeUndefined();
 expect(()=>importRecording(file({...p,traceTarget:{...p.traceTarget,forwardedSnrDb:[-2,3.7]}}))).toThrow("Ungültige TRACE-Zielmetadaten");
 expect(()=>importRecording(file({...p,payloadBytes:10}))).toThrow("Ungültige TRACE-Zielmetadaten");
});
