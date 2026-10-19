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
  expect(result.errors.some((x) => x.includes("nicht eindeutig"))).toBe(true);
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
  const result = planTrace(stations, stations.map((s) => s.key), 8, true);
  expect(result.bytes).toBe(248);
  expect(result.valid).toBe(false);
});
it("lässt keine doppelten, leeren, ungültigen oder Nicht-Repeater-Ziele zu", () => {
  expect(planTrace(others, [], 1, false).valid).toBe(false);
  expect(planTrace(others, [a,a], 1, false).valid).toBe(false);
  expect(planTrace([{key:a,type:1}], [a], 1, false).valid).toBe(false);
  expect(planTrace(others, ["unbekannt"], 1, false).valid).toBe(false);
});
