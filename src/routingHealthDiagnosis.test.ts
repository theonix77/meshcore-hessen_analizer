import {describe,expect,it} from "vitest";
import type {HealthCheck} from "./ObserverHealthChecks";
import type {Test} from "./node";
import {diagnoseRoutingHealth,localRoutingTraceCandidates,routingHealthDiagnosisText} from "./routingHealthDiagnosis";
const at="2026-12-28T10:01:00Z";
const check:HealthCheck={id:"private-id",label:"PRIVATE_LABEL",trace_tag:12,starts_at:"2026-12-28T10:00:00Z",ends_at:"2026-12-28T10:02:00Z",status:"beobachtet",created_at:at,
 expected_observers:["HE-PRIVATE-A","HE-PRIVATE-B","HE-PRIVATE-C"],
 observers:[{observer_id:"HE-PRIVATE-A",receipts:1,status:"beobachtet"},{observer_id:"HE-PRIVATE-B",receipts:0,status:"nicht beobachtet"},{observer_id:"OTHER_PRIVATE",status:"beobachtet",receipts:2}],
 paths:[{path:["ab","cd"],receipts:1,observers:1}],routing_evidence:"PRIVATE_RAW"};
const trace:Test={id:"12",at,route:["ab"+"1".repeat(62)],status:"Antwort empfangen",source:"Lokaler Companion",provenance:"local",timeBasis:"browser-send",firmware:"v1.14.1",
 detail:"PRIVATE_TRACE",hashWidth:1,reply:{tag:12,auth:0,flags:0,hashes:["ab"],snrs:[3],lastSnr:-4.25}};
describe("ROUTE-07: gezielte, datensparsame Routingdiagnose",()=>{
 it("trennt Zielgruppe, fehlende beobachtete Daten und nicht ausgewählte Observer",()=>{
  const report=diagnoseRoutingHealth(check,[trace]);
  expect(report.targets).toEqual({total:3,observed:1,notObserved:1,undetermined:1});
  expect(report.otherObserved).toBe(1);
  expect(report.paths).toEqual({available:1,multiHash:1,bounded:true});
  expect(report.trace.state).toBe("not-selected");
  expect(report.findings.join(" ")).toContain("keine Aussage darüber");
 });
 it("erlaubt lokale Gegenüberstellung nur nach expliziter Wahl eines tatsächlichen Tag-/Zeitkandidaten",()=>{
  const imported={...trace,provenance:"imported" as const};
  const old={...trace,at:"2026-12-27T10:01:00Z"};
  expect(localRoutingTraceCandidates(check,[trace,imported,old])).toEqual([trace]);
  expect(diagnoseRoutingHealth(check,[trace,imported,old],imported).trace.state).toBe("not-selected");
  expect(diagnoseRoutingHealth(check,[trace],trace).trace).toEqual({state:"confirmed",hops:1,receiveSnr:-4.25});
  expect(diagnoseRoutingHealth({...check,match_mode:"content"},[trace],trace).trace.state).toBe("not-selected");
  expect(diagnoseRoutingHealth(check,[trace],{...trace}).trace.state).toBe("not-selected");
 });
 it("unbestätigte Antworten und widersprüchliche Empfänge werden nicht als bestätigt ausgegeben",()=>{
  const broken={...trace,reply:{...trace.reply!,tag:13}};
  const conflicting={...check,observers:[...check.observers,{observer_id:"HE-PRIVATE-A",status:"nicht beobachtet" as const,receipts:0}]};
  const report=diagnoseRoutingHealth(conflicting,[broken],broken);
  expect(report.trace.state).toBe("unconfirmed");
  expect(report.targets).toEqual({total:3,observed:0,notObserved:1,undetermined:2});
 });
 it("exportiert aggregiert ohne Testtag, Observer-IDs, Labels, Pfad-Hashes oder Kontaktschlüssel",()=>{
  const report=diagnoseRoutingHealth(check,[trace],trace);
  const output=JSON.stringify(report)+routingHealthDiagnosisText(report);
  expect(output).not.toContain("PRIVATE");
  expect(output).not.toContain("trace_tag");
  expect(output).not.toContain(trace.route[0]);
  expect(output).not.toContain('["ab","cd"]');
  expect(output).toContain("Empfangs-SNR am eigenen Node");
 });
});
