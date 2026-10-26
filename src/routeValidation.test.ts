import { expect, it } from "vitest";
import { planTrace } from "./routeValidation";

const a = "aa" + "00".repeat(31);
const b = "aa" + "11".repeat(31);
const others = [
  { key: a, type: 2 },
  { key: b, type: 2 },
];

it("verhindert bekannte 1-Byte-Hashmehrdeutigkeit", () => {
  const result = planTrace(others, [a], 1, false);
  expect(result.valid).toBe(false);
  expect(result.errors.some((x) => x.includes("mehrdeutig"))).toBe(true);
});
it("erzeugt symmetrische Trace-Umlaufpfade bei gültigen breiteren Hashes", () => {
  const result = planTrace(others, [a, b], 2, true);
  expect(result.valid).toBe(true);
  expect(result.path).toEqual(["aa00", "aa11", "aa00"]);
  expect(result.bytes).toBe(6);
  expect(result.hops).toBe(3);
});
it("begrenzt Pfadlänge und verhindert Mehrbyte ohne bestätigte Firmware", () => {
  expect(planTrace(others, [a], 2, false).valid).toBe(false);
  const stations = Array.from({ length: 16 }, (_, i) => ({
    key: i.toString(16).padStart(2, "0") + "aa".repeat(31),
    type: 2,
  }));
  const result = planTrace(stations, stations.map((s) => s.key), 4, true);
  expect(result.bytes).toBe(124);
  expect(result.valid).toBe(true);
  // A 17th hop and a repeated station both exceed the actual route rules.
  expect(planTrace(stations, [...stations.map((s)=>s.key), stations[0].key], 4, true).valid).toBe(false);
});
it("lässt keine doppelten, leeren, ungültigen oder Nicht-Repeater-Ziele zu", () => {
  expect(planTrace(others, [], 1, false).valid).toBe(false);
  expect(planTrace(others, [a,a], 1, false).valid).toBe(false);
  expect(planTrace([{key:a,type:1}], [a], 1, false).valid).toBe(false);
  expect(planTrace(others, ["unbekannt"], 1, false).valid).toBe(false);
});

it("NODE-05/HOP-07: 8-byte trace hashes are not documented or confirmed",()=>{
 const station={key:"ab".repeat(32),type:2};
 const denied=planTrace([station],[station.key],8,true);
 expect(denied.valid).toBe(false);
 expect(denied.errors.join(" ")).toContain("Nicht unterstützte Trace-Hashbreite");
 expect(denied.path).toEqual([]);
 for(const width of [1,2,4]){
  expect(planTrace([station],[station.key],width,width!==1).valid).toBe(true);
 }
});
