import {describe,expect,it} from "vitest";
import {observerComparisonCsv,observerComparisonJson} from "./observerComparisonExport";

describe("Freigegebener Zwei-Observer-Vergleichsexport",()=>{
 const record={
  source:"admin_observer_metadata",mode:"content" as const,
  observer_a:'=HYPERLINK("https://example.invalid")',observer_b:"HE-B",
  window_hours:24,since:"2026-11-01T00:00:00Z",until:"2026-11-01T01:00:00Z",
  total_packets:10,only_a:3,both:5,only_b:2,shared_latest_observation_id:"9007199254740993",evidence:"Nur Inhaltskandidaten, kein Weiterleitungsnachweis",
  broker_password:"NEVER EXPORT",packet_payload:"PRIVATE"
 };
 it("schützt CSV-Felder und exportiert ausschließlich aggregierte Whitelistwerte",()=>{
  const csv=observerComparisonCsv(record);
  expect(csv).toContain("'=HYPERLINK");
  expect(csv).toContain("only_a");
  expect(csv).toContain("both");
  expect(csv).toContain("9007199254740993");
  expect(csv).toContain("content");
  expect(csv).not.toContain("broker_password");
  expect(csv).not.toContain("NEVER EXPORT");
  expect(csv).not.toContain("packet_payload");
  expect(csv).not.toContain("PRIVATE");
  expect(csv.split("\r\n")).toHaveLength(14);
 });
 it("nutzt für JSON exakt dieselbe Feldfreigabe",()=>{
  const json=observerComparisonJson(record);
  const obj=JSON.parse(json) as Record<string,unknown>;
  expect(obj.mode).toBe("content");
  expect(obj.both).toBe(5);
  expect(obj.observer_a).toBe(record.observer_a);
  expect(Object.keys(obj)).toHaveLength(13);
  expect(obj.shared_latest_observation_id).toBe("9007199254740993");
  expect(json).not.toContain("broker_password");
  expect(json).not.toContain("packet_payload");
 });
});
