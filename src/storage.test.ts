import { expect, it, vi } from "vitest";
import {csvField,exportTests,importTests,csv,diagnosticReport,saveHistory,loadHistory} from "./storage";
import {compareTraces} from "./traceComparison";

it("sichert Anführungszeichen und Semikolons ohne neue CSV-Zellen",()=>{
 expect(csvField('Station";=2+2')).toBe('"Station"";=2+2"');
 expect(csvField("Repeater;Nord")).toBe('"Repeater;Nord"');
});
it("kennzeichnet Formelanläufe auch nach Leerraum und Tab als Text",()=>{
 for(const v of ["=2+2","+SUM(1;2)","-1+2","@INDEX(A1)","\t=HYPERLINK(A1)"," \n@A1","＝SUM(1)","＋2+2","－1","＠A1"]){
  expect(csvField(v)).toBe('"' + "'" + v.replaceAll('"','""') + '"');
 }
 expect(csvField("Normaler Name")).toBe('"Normaler Name"');
});

it("markiert selbst lokal exportierte ältere Trace-Daten nach erneutem Import als nicht live verifiziert",()=>{
 const original=[{id:"99",at:"2026-10-20T11:00:00Z",route:["a".repeat(64)],
 status:"Antwort empfangen",firmware:"v1.0.0",detail:"synthetische Antwort",
 source:"Lokaler Companion",provenance:"local" as const}];
 const restored=importTests(JSON.stringify(exportTests(original)));
 expect(restored[0].provenance).toBe("imported");
 expect(restored[0].source).toContain("nicht live verifiziert");
 expect(restored[0].status).toBe("Antwort empfangen");
});

it("erhält DATA-03 Geräteversion, Zeitbasis und Unsicherheit bei lokalem Export/Import",()=>{
 const original=[{id:"meta",at:"2026-10-20T12:00:00Z",route:[],
  status:"Antwort empfangen",firmware:"v1.14.2",protocolVersion:3,
  replyAt:"2026-10-20T12:00:10Z",timeBasis:"browser-send" as const,
  uncertainty:"Uhrzeit aus Browser; Funkübertragung nicht unabhängig bestätigt.",
  detail:"Technischer Test",source:"Lokaler Companion",provenance:"local" as const}];
 const data=exportTests(original);
 expect(data.tests[0].protocolVersion).toBe(3);
 const restored=importTests(JSON.stringify(data));
 expect(restored[0]).toMatchObject({provenance:"imported",protocolVersion:3,
  firmware:"v1.14.2",replyAt:"2026-10-20T12:00:10.000Z",timeBasis:"browser-send"});
 expect(restored[0].uncertainty).toContain("Browser");
 const legacy=importTests(JSON.stringify({version:1,tests:[{
  id:"old",at:"2026-10-20T12:00:00Z",route:[],status:"Zeitüberschreitung",
  firmware:"Unbekannt",detail:"",source:"alt"}]}));
 expect(legacy[0].protocolVersion).toBeUndefined();
 expect(legacy[0].provenance).toBe("imported");
});
it("weist gefälschte Versions- und Zeitmetadaten beim Import zurück",()=>{
 const base={version:1,tests:[{id:"bad",at:"2026-10-20T12:00:00Z",route:[],
  status:"Abgebrochen",detail:"",firmware:"Unbekannt"}]};
 expect(()=>importTests(JSON.stringify({version:1,tests:[{...base.tests[0],protocolVersion:"v3"}]}))).toThrow();
 expect(()=>importTests(JSON.stringify({version:1,tests:[{...base.tests[0],replyAt:"invalid"}]}))).toThrow();
});


it("RX-06: alle Testhistorien-Exportformate unterdrücken Freitext und unbekannte Antwortfelder",()=>{
 // Synthetic privacy-test marker, never a usable key.
  const privacyMarker="PRIVATE_MSG_KEY_99";
 const record={
  id:"9",at:"2026-10-21T08:00:00Z",route:["aa".repeat(32)],
  status:"Antwort empfangen",firmware:"v1.14.2",
  detail:privacyMarker,source:"Lokaler Companion",uncertainty:privacyMarker,
  provenance:"local" as const,timeBasis:"browser-send" as const,
  reply:{tag:9,auth:0,flags:0,hashes:["aa"],snrs:[-8],lastSnr:-4,
    privateKey:privacyMarker,payload:privacyMarker}
 };
 const archive=exportTests([record]);
 expect(archive.tests[0].id).toBe("9");
 expect(archive.tests[0].reply).toEqual({
   tag:9,auth:0,flags:0,hashes:["aa"],snrs:[-8],lastSnr:-4,
 });
 expect(archive.tests[0].uncertainty).toContain("Browser");
 for(const output of [JSON.stringify(archive),csv([record]),diagnosticReport([record])]){
   expect(output).not.toContain(privacyMarker);
   expect(output).not.toContain("privateKey");
   expect(output).not.toContain("payload");
 }
 const restored=importTests(JSON.stringify(archive));
 expect(restored[0]).toMatchObject({provenance:"imported",hashWidth:1});
 expect(restored[0].reply?.snrs).toEqual([-8]);
});
it("RX-06: ungültige bzw. zusätzliche Daten werden nicht als gültige Messung weitergegeben",()=>{
 const privateContent="PRIVATE_KEY_IN_METADATA";
 const record={
  id:"9",at:"2026-10-21T08:00:00Z",route:[],
  status:"Fehler",firmware:privateContent,detail:privateContent,
  source:privateContent,provenance:"unknown" as const,
  reply:{tag:9,auth:0,flags:0,hashes:["ab"],snrs:[],lastSnr:-4}
 };
 const exported=exportTests([record]);
 expect(exported.tests[0].reply).toBeUndefined();
 expect(exported.tests[0].firmware).toBe("Unbekannt");
 expect(exported.tests[0].source).toBe("Herkunft nicht verifiziert");
 expect(JSON.stringify(exported)).not.toContain(privateContent);
});


it("RX-06: untrusted status text cannot escape through any archive or report",()=>{
 const injected="PRIVATE_MESSAGE_IN_STATUS";
 const t={id:"7",at:"2026-10-21T08:00:00Z",route:[],
   status:injected,firmware:"Unbekannt",detail:"",source:"Lokaler Companion"};
 const archive=exportTests([t]);
 expect(archive.tests[0].status).toBe("Unbekannt");
 for(const out of [JSON.stringify(archive),csv([t]),diagnosticReport([t])])
   expect(out).not.toContain(injected);
 const restored=importTests(JSON.stringify(archive));
 expect(restored[0].status).toBe("Unbekannt");
 // Preserve every currently valid NodeClient lifecycle state.
 for(const status of ["Vorbereitet","An Gerät übergeben","Antwort empfangen",
   "Zeitüberschreitung","Fehler","Abgebrochen","Protokollfehler"]){
   expect(exportTests([{...t,status}]).tests[0].status).toBe(status);
 }
});

it("RX-06/HOP-07: only route- and tag-correlated replies can carry archived SNR",()=>{
 const key="ab".repeat(32);
 const valid={id:"7",at:"2026-10-21T09:00:00Z",route:[key],
  status:"Antwort empfangen",firmware:"v1.14.2",hashWidth:1,
  source:"Lokaler Companion",provenance:"local" as const,detail:"",
  reply:{tag:7,auth:0,flags:0,hashes:["ab"],snrs:[-8],lastSnr:-7}};
 expect(exportTests([valid]).tests[0].reply?.snrs).toEqual([-8]);
 for(const bad of [
  {...valid,status:"An Gerät übergeben"},
  {...valid,reply:{...valid.reply,tag:8}},
  {...valid,reply:{...valid.reply,auth:1}},
  {...valid,reply:{...valid.reply,flags:1}},
  {...valid,reply:{...valid.reply,hashes:["ff"]}},
  {...valid,reply:{...valid.reply,snrs:[]}},
  {...valid,route:[]},
 ]){
  expect(exportTests([bad]).tests[0].reply).toBeUndefined();
 }
 // Old records remain loadable but cannot promote a forged auth into auth=0.
 const forged=importTests(JSON.stringify({version:1,tests:[
  {...valid,source:"Lokaler Import (nicht live verifiziert)",
   provenance:"imported",reply:{...valid.reply,auth:1234}}
 ]}));
 expect(forged[0].provenance).toBe("imported");
 expect(forged[0].reply).toBeUndefined();
 const reimport=importTests(JSON.stringify(exportTests([valid])));
 expect(reimport[0].reply?.auth).toBe(0);
 expect(reimport[0].reply?.snrs).toEqual([-8]);
 expect(reimport[0].provenance).toBe("imported");
});

it("RX-06: untrusted historical free-text fields are never promoted into the history UI",()=>{
 const secret="SENSITIVE_PRIVATE_MESSAGE_IN_IMPORT";
 const file={version:1,tests:[{id:secret,at:"2026-10-21T10:00:00Z",
  route:["ab".repeat(32)],status:secret,firmware:secret,detail:secret,
  uncertainty:secret,source:secret,provenance:"local",hashWidth:1,
  reply:{tag:77,auth:0,flags:0,hashes:["ab"],snrs:[-9],lastSnr:-8}
 }]};
 const imported=importTests(JSON.stringify(file));
 expect(imported).toHaveLength(1);
 expect(imported[0]).toMatchObject({
  provenance:"imported",status:"Unbekannt",firmware:"Unbekannt",
  id:"import-1",source:"Lokaler Import (nicht live verifiziert)",
 });
 expect(imported[0].reply).toBeUndefined();
 expect(JSON.stringify(imported)).not.toContain(secret);
 expect(JSON.stringify(exportTests(imported))).not.toContain(secret);
 // An older accepted test still keeps route, time and known lifecycle status.
 const old=importTests(JSON.stringify({version:1,tests:[{
  id:"old-1",at:"2026-10-20T10:00:00Z",route:[],
  status:"Zeitüberschreitung",firmware:"Unbekannt",detail:"Older diagnostic",
 }]}));
 expect(old[0].route).toEqual([]);
 expect(old[0].status).toBe("Zeitüberschreitung");
 expect(old[0].detail).toContain("ohne Freitext");
});

it("RX-06/HOP-07: import -> sanitize -> persist -> restore -> export -> SNR comparison",()=>{
 const memory=new Map<string,string>();
 vi.stubGlobal("localStorage",{
  getItem:(k:string)=>memory.get(k)??null,
  setItem:(k:string,v:string)=>{memory.set(k,v);},
 });
 try{
  const secret="CONFIDENTIAL_IMPORT_DESCRIPTION";
  const base={id:"historical-1",at:"2026-10-21T10:00:00Z",
   route:["ab".repeat(32)],status:"Antwort empfangen",hashWidth:1,
   source:"Lokaler Companion",provenance:"local",firmware:"v1.14.2",
   detail:secret,uncertainty:secret,
   reply:{tag:100,auth:0,flags:0,hashes:["ab"],snrs:[-8],lastSnr:-7}};
  const imported=importTests(JSON.stringify({version:1,tests:[base]}));
  expect(imported[0].provenance).toBe("imported");
  expect(JSON.stringify(imported)).not.toContain(secret);
  saveHistory(imported);
  const persisted=[...memory.values()][0];
  expect(persisted).not.toContain(secret);
  const loaded=loadHistory();
  expect(loaded).toHaveLength(1);
  expect(loaded[0].reply?.snrs).toEqual([-8]);
  expect(loaded[0].provenance).toBe("imported");
  const comparison=compareTraces(imported[0],loaded[0]);
  expect(comparison).toMatchObject({comparable:true,sourceWarning:true});
  for(const out of [JSON.stringify(exportTests(loaded)),csv(loaded),diagnosticReport(loaded)])
   expect(out).not.toContain(secret);
  const ack=importTests(JSON.stringify({version:1,tests:[
   {...base,status:"An Gerät übergeben"}
  ]}));
  expect(ack[0].reply).toBeUndefined();
  expect(compareTraces(loaded[0],ack[0]).comparable).toBe(false);
 } finally {vi.unstubAllGlobals();}
});

it("NODE-05/HOP-07: historische 8-Byte-Antwort ist lesbar, jedoch keine bestätigte SNR-Reihe",()=>{
 const key="ab".repeat(32);
 const historic={
  id:"7",at:"2026-10-21T08:00:00Z",route:[key],
  status:"Antwort empfangen",source:"Lokaler Import (nicht live verifiziert)",
  firmware:"v1.14.2",detail:"synthetisch",hashWidth:8,
  reply:{tag:7,auth:0,flags:3,hashes:[key.slice(0,16)],snrs:[-8],lastSnr:-7}
 };
 const data=exportTests([historic]);
 expect(data.tests[0].hashWidth).toBe(8); // Compatible historic metadata
 expect(data.tests[0].reply).toBeUndefined(); // Never promote to confirmed signal
 const restored=importTests(JSON.stringify(data));
 expect(restored[0]).toMatchObject({provenance:"imported",hashWidth:8});
 expect(restored[0].reply).toBeUndefined();
 expect(compareTraces(restored[0],restored[0]).comparable).toBe(false);
});

it("RX-06/HOP-07: numeric import IDs cannot conceal a wrong trace reply tag",()=>{
 const key="ab".repeat(32);
 const historic={id:"17",at:"2026-10-21T10:00:00Z",
  route:[key],hashWidth:1,status:"Antwort empfangen",
  source:"Lokaler Companion",provenance:"local",firmware:"v1.14.2",
  detail:"Test",reply:{tag:18,auth:0,flags:0,hashes:["ab"],
   snrs:[-8],lastSnr:-7}};
 const imported=importTests(JSON.stringify({version:1,tests:[historic]}));
 expect(imported[0].provenance).toBe("imported");
 expect(imported[0].status).toBe("Antwort empfangen");
 expect(imported[0].reply).toBeUndefined();
 expect(exportTests(imported).tests[0].reply).toBeUndefined();
 expect(compareTraces(imported[0],imported[0]).comparable).toBe(false);
 const correct=importTests(JSON.stringify({version:1,tests:[
  {...historic,reply:{...historic.reply,tag:17}}
 ]}));
 expect(correct[0].reply?.snrs).toEqual([-8]);
 expect(compareTraces(correct[0],correct[0])).toMatchObject({
  comparable:true,sourceWarning:true
 });
});

it("TRACE: Export und Import verwerfen frei erfundene Zehntel-dB-Messwerte",()=>{
 const valid={
  id:"17",at:"2026-10-23T08:00:00Z",route:["ab".repeat(32)],
  status:"Antwort empfangen",detail:"simuliert",firmware:"v1.12.0",
  source:"Lokaler Companion",hashWidth:1,
  reply:{tag:17,auth:0,flags:0,hashes:["ab"],snrs:[-9.25],lastSnr:-7.25}
 };
 expect(exportTests([valid]).tests[0].reply?.snrs).toEqual([-9.25]);
 for(const reply of [
  {...valid.reply,snrs:[-9.1]},
  {...valid.reply,lastSnr:-7.1}
 ]){
  expect(exportTests([{...valid,reply}]).tests[0].reply).toBeUndefined();
  expect(()=>importTests(JSON.stringify({version:1,tests:[{...valid,reply}]})))
    .toThrow("Ungültige Trace-Messwerte");
 }
});

it("HOP-07/RX-06: doppelte Repeater erzeugen keine SNR-Werte in Export, Import und Historie",()=>{
 const a="ab".repeat(32);
 const invalid={
  id:"117",at:"2026-10-24T12:00:00Z",route:[a,a],
  status:"Antwort empfangen",firmware:"v1.14.2",
  source:"Lokaler Companion",provenance:"local" as const,detail:"",
  hashWidth:1,reply:{tag:117,auth:0,flags:0,hashes:["ab","ab","ab"],snrs:[-8,-9,-7],lastSnr:-6}
 };
 const archived=exportTests([invalid]);
 expect(archived.tests[0].reply).toBeUndefined();
 expect(csv([invalid]).split("\r\n")[1]).not.toContain("-8, -9, -7");
 const memory=new Map<string,string>();
 vi.stubGlobal("localStorage",{
  getItem:(key:string)=>memory.get(key)??null,
  setItem:(key:string,value:string)=>{memory.set(key,value);}
 });
 try{
  saveHistory([invalid]);
  const loaded=loadHistory();
  expect(loaded[0].reply).toBeUndefined();
  expect(compareTraces(loaded[0],loaded[0]).comparable).toBe(false);
  const imported=importTests(JSON.stringify({version:1,tests:[invalid]}));
  expect(imported[0].reply).toBeUndefined();
  expect(imported[0].provenance).toBe("imported");
 }finally{vi.unstubAllGlobals();}
 const valid={...invalid,route:[a],reply:{...invalid.reply,hashes:["ab"],snrs:[-8]}};
 expect(exportTests([valid]).tests[0].reply?.snrs).toEqual([-8]);
});
