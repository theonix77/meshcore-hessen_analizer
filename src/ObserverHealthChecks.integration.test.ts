import {describe,expect,it} from "vitest";
import {healthCsv,localDateTimeValue,type HealthCheck} from "./ObserverHealthChecks";

describe("Health-Check-Integration",()=>{
 it("erhält den Trace-Zeitpunkt beim datetime-local-Rundweg",()=>{
  const instant="2026-10-29T12:34:00.000Z";
  expect(new Date(localDateTimeValue(instant)).toISOString()).toBe(instant);
 });
 it("schützt CSV-Zellen vor Formeln und trennt Felder korrekt",()=>{
  const item:HealthCheck={id:"x",label:"x",starts_at:"2026-10-29T00:00:00Z",ends_at:"2026-10-29T00:01:00Z",status:"beobachtet",expected_observers:[],created_at:"2026-10-29T00:00:00Z",paths:[],routing_evidence:"",observers:[{observer_id:"=HYPERLINK(\"https://invalid\")",status:"beobachtet",receipts:1,average_rssi:-90,average_snr:4}]};
  const csv=healthCsv(item);
  expect(csv).toContain("\"'=HYPERLINK(\"\"https://invalid\"\")\"");
  expect(csv.split("\r\n")).toHaveLength(2);
  expect(csv).toContain('"\'-90";"4"');
 });
});
