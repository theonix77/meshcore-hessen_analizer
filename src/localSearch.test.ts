import {describe,expect,it} from "vitest";
import {localSearch} from "./localSearch";
import type {Station} from "./protocol";
import type {LocalEvent,Test} from "./node";
const at="2026-12-28T10:00:00Z";
const station:Station={key:"ab"+"1".repeat(62),name:"Fernwald Repeater",type:2,seen:0,source:"Lokaler Kontakt"};
const event:LocalEvent={id:"rx-1",at,type:"Empfang",source:"Lokaler Companion",provenance:"local",detail:"PRIVATE_CONTENT",
 packet:{type:9,version:1,width:1,hashes:[],traceTarget:{width:1,hashes:["ab"],forwardedSnrDb:[]},route:"Direct",scopes:[],payloadBytes:10}};
const test:Test={id:"history-1",at,status:"Zeitüberschreitung",source:"Lokaler Import (nicht live verifiziert)",provenance:"imported",firmware:"Unbekannt",route:[station.key],detail:"PRIVATE_CONTENT"};
describe("Modulübergreifende lokale Schnellsuche",()=>{
 it("findet Kontakte über Namen und Schlüssel, Route und öffentliche Paket-Hashes",()=>{
  const results=localSearch("ab","all",[station],[event],[test]);
  expect(results.total).toBe(3);
  expect(results.results.map(r=>r.target.kind)).toEqual(["station","event","test"]);
  expect(localSearch("Fernwald Repeater","station",[station],[event],[test]).results[0].target).toEqual({kind:"station",id:station.key});
  expect(localSearch("fernwald","test",[station],[event],[test]).results[0].target).toEqual({kind:"test",id:test.id,at});
  expect(localSearch("ab","event",[station],[event],[test]).results[0].target).toEqual({kind:"event",id:event.id,at});
 });
 it("sucht nicht in Freitext, Nachrichtenpayload, unerlaubten Paketdaten oder Schlüsseln anderer Felder",()=>{
  expect(localSearch("private_content","all",[station],[event],[test]).total).toBe(0);
  const invalid={...event,packet:{...event.packet!,width:4,hashes:["badc0ffe"]}};
  expect(localSearch("badc0ffe","event",[],[invalid],[]).total).toBe(0);
 });
 it("zeigt importierte Beobachtungen als nicht live verifiziert und begrenzt Treffer",()=>{
  const imported={...event,provenance:"imported" as const};
  const rows=localSearch("ab","event",[],Array.from({length:10},(_,i)=>({...imported,id:"rx-"+i})),[]);
  expect(rows.total).toBe(10);
  expect(rows.results).toHaveLength(8);
  expect(rows.results.every(row=>row.subtitle.includes("Importiert (nicht live verifiziert)"))).toBe(true);
  expect(localSearch("a","all",[station],[event],[test]).total).toBe(0);
 });
});
