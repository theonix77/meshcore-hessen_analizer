import { describe, it, expect } from "vitest";
import type { LocalEvent } from "./node";
import { compareRoutingBaselineBatch, compareRoutingBaseline, parseRoutingBaseline, type RoutingBaselineDraft } from "./routingBaseline";

const draft: RoutingBaselineDraft = { authorized: true, route: "Transport-Flood", scope: "4660", comparePath: true, width: "2", hashes: "AABB ccdd" };
const event: LocalEvent = {
  id: "local", at: "2026-12-28T10:00:00Z", type: "Empfang", source: "Lokaler Companion",
  provenance: "local", detail: "PRIVATE_TEXT",
  packet: { route: "Transport-Flood", type: 4, version: 1, width: 2, hashes: ["aabb", "ccdd"], scopes: [4660, 0], payloadBytes: 1 },
};
describe("ROUTE-05: separat erfasste Sollangaben", () => {
  it("verlangt ausdrückliche Berechtigung und validiert Scope, Breite, Pfadlänge und Hashes", () => {
    expect(() => parseRoutingBaseline({ ...draft, authorized: false })).toThrow();
    for (const scope of ["", "-1", "65536", "1.5", "0x12"]) expect(() => parseRoutingBaseline({ ...draft, scope })).toThrow();
    for (const input of [{ width: "4" }, { hashes: "ab" }, { hashes: "zzzz" }, { hashes: "abcd ".repeat(33) }])
      expect(() => parseRoutingBaseline({ ...draft, ...input })).toThrow();
    expect(parseRoutingBaseline({ ...draft, scope: "0" }).scopeCode).toBe(0);
    expect(parseRoutingBaseline({ ...draft, route: "Direct", comparePath: false })).toEqual({ route: "Direct" });
    expect(parseRoutingBaseline({ ...draft, hashes: "" }).path).toEqual({ width: 2, hashes: [] });
  });
  it("vergleicht exakt die ausgewählten Headerwerte, ohne Weiterleitung und private Inhalte zu behaupten", () => {
    const report = compareRoutingBaseline(parseRoutingBaseline(draft), event)!;
    expect(report.rows.map(row => row.status)).toEqual(["Gleich", "Gleich", "Gleich", "Gleich"]);
    expect(report.provenance).toBe("local");
    expect(report.observedAt).toBe("2026-12-28T10:00:00.000Z");
    expect(report.limitation).toContain("keine bestätigte Weiterleitung");
    expect(JSON.stringify(report)).not.toContain("PRIVATE_TEXT");
  });
  it("erkennt andere Scope-Codes und die Reihenfolge der Pfadhashes", () => {
    const changed = { ...event, packet: { ...event.packet!, scopes: [12, 0], hashes: ["ccdd", "aabb"] } };
    expect(compareRoutingBaseline(parseRoutingBaseline(draft), changed)?.rows.map(row => row.status)).toEqual(["Gleich", "Abweichend", "Gleich", "Abweichend"]);
  });
  it("vergleicht bei anderer Pfadsemantik oder Hashbreite keine Hashfolge; fehlender Scope bleibt offen", () => {
    const changed = { ...event, packet: { ...event.packet!, route: "Direct", width: 1, scopes: [], hashes: ["aa", "cc"] } };
    expect(compareRoutingBaseline(parseRoutingBaseline(draft), changed)?.rows.map(row => row.status)).toEqual(["Abweichend", "Nicht vergleichbar", "Abweichend", "Nicht vergleichbar"]);
  });
  it("kennzeichnet historische Daten und verwirft ungültige oder nicht verifizierte Header", () => {
    expect(compareRoutingBaseline(parseRoutingBaseline(draft), { ...event, type: "Import" })?.provenance).toBe("imported");
    for (const packet of [undefined, { ...event.packet!, version: 2 }, { ...event.packet!, hashes: ["aabbcc"] }])
      expect(compareRoutingBaseline(parseRoutingBaseline(draft), { ...event, packet })).toBeUndefined();
  });
});

it("aggregates selected baseline reports without counting invalid headers as conflicts", () => {
  const changed = { ...event, packet: { ...event.packet!, scopes: [12, 0] } };
  const report = compareRoutingBaselineBatch(parseRoutingBaseline(draft), [event, changed, {...event, packet: undefined}]);
  expect(report).toMatchObject({selected: 3, comparable: 2, excluded: 1, matching: 1, conflicting: 1, inconclusive: 0});
  expect(JSON.stringify(report)).not.toContain("PRIVATE_TEXT");
  expect(compareRoutingBaselineBatch(parseRoutingBaseline(draft), [])).toMatchObject({selected: 0, comparable: 0, matching: 0});
});
