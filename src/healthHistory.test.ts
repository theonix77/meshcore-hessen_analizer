import {describe,expect,it} from "vitest";
import {healthHistoryCsv,scoreHealthHistory,type HealthHistoryItem} from "./healthHistory";

const make=(overrides:Partial<HealthHistoryItem>={}):HealthHistoryItem=>({
 id:"id-1",label:"Probe",starts_at:"2026-10-29T09:00:00Z",ends_at:"2026-10-29T09:05:00Z",
 status:"beobachtet",expected_observers:["A","B"],
 observers:[
  {observer_id:"A",status:"beobachtet",receipts:5},
  {observer_id:"B",status:"nicht beobachtet",receipts:0},
 ],...overrides,
});
describe("MHC-kompatible Zielgruppenabdeckung statt ungleicher Empfangszahlen",()=>{
 it("berechnet die Quoten aus einzigartigen Testzielen und NICHT MQTT-Wiederholungen",()=>{
  const scored=scoreHealthHistory([
   make(),
   make({id:"id-2",expected_observers:["A","B","C","D"],observers:[{observer_id:"A",status:"beobachtet",receipts:99},{observer_id:"B",status:"beobachtet",receipts:1}]}),
  ]);
  expect(scored[0]).toMatchObject({targets:2,observed:1,percent:50,receipts:5});
  expect(scored[1]).toMatchObject({targets:4,observed:2,percent:50,receipts:100});
 });
 it("unterscheidet laufende und nicht definierte Zielgruppen",()=>{
  const scored=scoreHealthHistory([
   make({id:"pending",observers:[{observer_id:"A",status:"beobachtet",receipts:1},{observer_id:"B",status:"nicht bestimmbar",receipts:0}]}),
   make({id:"empty",expected_observers:[],observers:[{observer_id:"any",status:"beobachtet",receipts:1}]}),
  ]);
  expect(scored[0]).toMatchObject({percent:null,pending:1});
  expect(scored[1]).toMatchObject({percent:null,targets:0,scope:"no-targets"});
 });
 it("kennzeichnet Inhaltskandidaten im exportierten Health-Check-Vergleich",()=>{
  const item=make({match_mode:"content"});
  const scored=scoreHealthHistory([item]);
  expect(scored[0].matchMode).toBe("content");
  expect(healthHistoryCsv([item])).toContain(';"explicit-targets";"content"');
 });
 it("schützt alle freitextlichen CSV-Zellen und exportiert nur aggregierte Metadaten",()=>{
  const result=healthHistoryCsv([make({label:'=HYPERLINK("https://invalid")'})]);
  expect(result).toContain('"\'=HYPERLINK(""https://invalid"")"');
  expect(result.split("\r\n")).toHaveLength(2);
  expect(result).toContain(';"50";"5";"explicit-targets";"frame"');
  expect(result).not.toContain("packet_fingerprint");
 });
});
