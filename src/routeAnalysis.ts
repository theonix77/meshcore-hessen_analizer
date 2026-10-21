import type { LocalEvent } from "./node";
import type { Station } from "./protocol";

/** A hash match is a LOCAL candidate, never evidence that the repeater forwarded a packet. */
export type HashInsight = {
  hash: string;
  packets: number;
  candidateNames: string[];
  confidence: "unbekannt" | "mehrdeutig" | "lokaler-kennungsabgleich";
};
export function analyzeHashes(events: Pick<LocalEvent, "packet">[], stations: Pick<Station, "key" | "name">[]): HashInsight[] {
  const observations = new Map<string, number>();
  for (const event of events) {
    for (const hash of event.packet?.hashes ?? []) {
      if (!/^(?:[a-f0-9]{2}){1,8}$/i.test(hash)) continue;
      observations.set(hash.toLowerCase(), (observations.get(hash.toLowerCase()) ?? 0) + 1);
    }
  }
  return [...observations].map(([hash,packets]) => {
    const candidates = stations.filter(s => s.key.toLowerCase().startsWith(hash));
    const confidence: HashInsight["confidence"] = candidates.length === 0 ? "unbekannt" :
      candidates.length === 1 ? "lokaler-kennungsabgleich" : "mehrdeutig";
    return {
      hash,
      packets,
      candidateNames: candidates.map(s => s.name || s.key.slice(0, 12)),
      confidence,
    };
  }).sort((a,b) => b.packets - a.packets || a.hash.localeCompare(b.hash));
}
export function packetTypeCounts(events: Pick<LocalEvent,"packet">[]): {route:string; count:number}[] {
  const m = new Map<string,number>();
  for (const e of events) {
    if (!e.packet) continue;
    m.set(e.packet.route,(m.get(e.packet.route) ?? 0)+1);
  }
  return [...m].map(([route,count]) => ({route,count})).sort((a,b)=>b.count-a.count);
}


/** ROUTE-01/02: Packet summaries contain only already decoded header fields. */
import { payloadTypeMeaning } from "./protocol";
import { eventProvenance } from "./provenance";
type Observation = Pick<LocalEvent, "packet"> &
  Partial<Pick<LocalEvent, "type" | "source" | "provenance">>;
export interface PacketTypeObservation {
  type: number;
  version: number;
  label: string;
  documented: boolean;
  note: string;
  total: number;
  local: number;
  imported: number;
  unknown: number;
}
export interface ScopeObservation {
  /** Code 1: derived from region scope, not a reversible region name. */
  scopeCode: number;
  /** Code 2: reserved in the published packet format. */
  reservedCode: number;
  total: number;
  local: number;
  imported: number;
  unknown: number;
}
function origin(e: Observation): "local" | "imported" | "unknown" {
  const value = eventProvenance({
    type: e.type ?? "",
    source: e.source ?? "",
    provenance: e.provenance,
  });
  return value === "local" || value === "imported" ? value : "unknown";
}
function countOrigin<T extends { total: number; local: number; imported: number; unknown: number }>(
  entry: T, e: Observation,
) {
  entry.total++;
  entry[origin(e)]++;
}
/** Do not include decrypted payloads or assume imported data was received live. */
export function summarizePacketTypes(events: Observation[]): PacketTypeObservation[] {
  const counts = new Map<string, PacketTypeObservation>();
  for (const e of events) {
    const p = e.packet;
    if (!p || !Number.isInteger(p.type) || p.type < 0 || p.type > 15 ||
        !Number.isInteger(p.version) || p.version < 1 || p.version > 4) continue;
    const key = `${p.version}:${p.type}`;
    let item = counts.get(key);
    if (!item) {
      item = { type: p.type, version: p.version, ...payloadTypeMeaning(p.type, p.version),
        total: 0, local: 0, imported: 0, unknown: 0 };
      counts.set(key, item);
    }
    countOrigin(item, e);
  }
  return [...counts.values()].sort((a,b) => b.total - a.total || a.version - b.version || a.type - b.type);
}
/**
 * Only transport-flood (0) and transport-direct (3) carry these fields.
 * Scope code 1 is not a human-readable region ID; code 2 is reserved.
 * Malformed or inconsistent imported metadata is not accepted as evidence.
 */
export function summarizeTransportScopes(events: Observation[]): ScopeObservation[] {
  const counts = new Map<string, ScopeObservation>();
  for (const e of events) {
    const p = e.packet;
    if (!p || !["Transport-Flood", "Transport-Direct"].includes(p.route) ||
        p.scopes.length !== 2 || p.scopes.some(x => !Number.isInteger(x) || x < 0 || x > 65535)) continue;
    const [scopeCode, reservedCode] = p.scopes;
    const key = `${scopeCode}:${reservedCode}`;
    let item = counts.get(key);
    if (!item) {
      item = { scopeCode, reservedCode, total: 0, local: 0, imported: 0, unknown: 0 };
      counts.set(key, item);
    }
    countOrigin(item, e);
  }
  return [...counts.values()].sort((a,b) => b.total-a.total || a.scopeCode-b.scopeCode || a.reservedCode-b.reservedCode);
}
