import type { LocalEvent } from "./node";
import { publicPacketMetadata } from "./privacy";
import { eventProvenance } from "./provenance";

export const routingModes = ["Transport-Flood", "Flood", "Direct", "Transport-Direct"] as const;
type RoutingMode = typeof routingModes[number];
export interface RoutingBaseline {
  route: RoutingMode;
  scopeCode?: number;
  path?: { width: number; hashes: string[] };
}
export interface RoutingBaselineDraft {
  authorized: boolean;
  route: string;
  scope: string;
  comparePath: boolean;
  width: string;
  hashes: string;
}

/** ROUTE-05: separately supplied, authorized expectations; never infer settings from received packets. */
export function parseRoutingBaseline(draft: RoutingBaselineDraft): RoutingBaseline {
  if (!draft.authorized) throw Error("Bitte die Berechtigung für die separat erfassten Sollangaben bestätigen.");
  const route = routingModes.find(mode => mode === draft.route);
  if (!route) throw Error("Bitte die erwartete Routingart auswählen.");
  let scopeCode: number | undefined;
  if (route.startsWith("Transport-")) {
    if (!/^[0-9]{1,5}$/.test(draft.scope) || Number(draft.scope) > 65535)
      throw Error("Der erwartete Scope-Code muss eine Ganzzahl zwischen 0 und 65535 sein.");
    scopeCode = Number(draft.scope);
  }
  let path: RoutingBaseline["path"];
  if (draft.comparePath) {
    if (!/^[123]$/.test(draft.width) || draft.hashes.length > 200)
      throw Error("Nur 1-, 2- oder 3-Byte-Pfadhashes sind zulässig.");
    const width = Number(draft.width);
    const hashes = draft.hashes.trim() ? draft.hashes.trim().toLowerCase().split(/\s+/) : [];
    if (hashes.length > 63 || hashes.length * width > 64 ||
        hashes.some(hash => hash.length !== width * 2 || !/^[0-9a-f]+$/.test(hash)))
      throw Error("Pfadhashes müssen zur gewählten Breite passen; maximal 63 Hashes und 64 Pfadbytes.");
    path = { width, hashes };
  }
  return { route, ...(scopeCode !== undefined ? { scopeCode } : {}), ...(path ? { path } : {}) };
}

export const baselineLimit = "Verglichen werden ausschließlich Headerwerte, keine Repeater-Identitäten, keine bestätigte Weiterleitung und keine Fehlerursache. Ein Direct-Pfad bezeichnet den zu verwendenden Pfad; ein Flood-Pfad die Pfadaufzeichnung am Beobachtungspunkt. Die Sollangaben sind vom Nutzer bestätigt, nicht vom Gerät ausgelesen.";
type ComparisonRow = { field: string; expected: string; observed: string; status: "Gleich" | "Abweichend" | "Nicht vergleichbar" };
const pathText = (width: number, hashes: string[]) => `${width} Byte · ${hashes.join(" ") || "0 Hashes"}`;
const status = (equal: boolean): ComparisonRow["status"] => equal ? "Gleich" : "Abweichend";

/** A single explicitly selected packet, never automatically compared to unrelated network traffic. */
export function compareRoutingBaseline(baseline: RoutingBaseline, event: LocalEvent) {
  const packet = publicPacketMetadata(event.packet);
  const time = Date.parse(event.at);
  if (!packet || packet.version !== 1 || !Number.isFinite(time)) return undefined;
  const rows: ComparisonRow[] = [{
    field: "Routingart", expected: baseline.route, observed: packet.route, status: status(baseline.route === packet.route),
  }];
  if (baseline.scopeCode !== undefined) {
    rows.push({
      field: "Scope-Code (Transportcode 1)", expected: String(baseline.scopeCode),
      observed: packet.scopes.length ? String(packet.scopes[0]) : "Nicht vorhanden",
      status: packet.scopes.length === 2 ? status(packet.scopes[0] === baseline.scopeCode) : "Nicht vergleichbar",
    });
  }
  if (baseline.path) {
    const path = baseline.path;
    rows.push({
      field: "Pfad-Hashbreite", expected: String(path.width), observed: String(packet.width),
      status: status(path.width === packet.width),
    }, {
      field: "Pfad-Hashfolge", expected: pathText(path.width, path.hashes), observed: pathText(packet.width, packet.hashes),
      status: baseline.route !== packet.route || path.width !== packet.width ? "Nicht vergleichbar" :
        status(path.hashes.length === packet.hashes.length && path.hashes.every((hash, index) => hash === packet.hashes[index])),
    });
  }
  return {
    version: 1 as const,
    provenance: eventProvenance(event),
    observedAt: new Date(time).toISOString(),
    payloadVersion: packet.version,
    rows,
    limitation: baselineLimit,
  };
}

/** Explicitly selected observations only; never attribute packets to repeaters. */
export function compareRoutingBaselineBatch(baseline: RoutingBaseline, events: LocalEvent[]) {
  const reports = events.map(event => compareRoutingBaseline(baseline, event)).filter((report): report is NonNullable<typeof report> => report !== undefined);
  return {
    version: 1 as const,
    selected: events.length,
    comparable: reports.length,
    excluded: events.length - reports.length,
    matching: reports.filter(report => report.rows.every(row => row.status === "Gleich")).length,
    conflicting: reports.filter(report => report.rows.some(row => row.status === "Abweichend")).length,
    inconclusive: reports.filter(report => !report.rows.some(row => row.status === "Abweichend") && report.rows.some(row => row.status === "Nicht vergleichbar")).length,
    reports,
    limitation: baselineLimit,
  };
}
