import type { LocalEvent } from "./node";
import type { Station } from "./protocol";
import { publicPacketMetadata } from "./privacy";

/** Hash prefix matching remains a LOCAL candidate, not radio-forwarding proof. */
export type HashInsight = {
  hash: string;
  packets: number;
  local: number;
  imported: number;
  unknown: number;
  candidateNames: string[];
  confidence: "unbekannt" | "mehrdeutig" | "lokaler-kennungsabgleich";
};
type RoutingObservation = Pick<LocalEvent,"packet"> &
  Partial<Pick<LocalEvent,"type"|"source"|"provenance">>;
/** Count each public path hash at most once per received packet. */
export function analyzeHashes(events: RoutingObservation[], stations: Pick<Station,"key"|"name">[]): HashInsight[] {
  const observations = new Map<string,{packets:number;local:number;imported:number;unknown:number}>();
  for (const event of events) {
    const packet=publicPacketMetadata(event.packet);
    if (!packet) continue;
    for (const hash of new Set(packet.hashes)) {
      const entry=observations.get(hash) ?? {packets:0,local:0,imported:0,unknown:0};
      entry.packets++;
      entry[origin(event)]++;
      observations.set(hash,entry);
    }
  }
  return [...observations].map(([hash,counts])=>{
    const candidates=stations.filter(s=>/^[a-f0-9]{64}$/i.test(s.key) &&
      s.key.toLowerCase().startsWith(hash));
    return {
      hash,...counts,
      candidateNames:candidates.map(s=>s.name || s.key.slice(0,12)),
      confidence: candidates.length===0?"unbekannt" as const:
        candidates.length===1?"lokaler-kennungsabgleich" as const:"mehrdeutig" as const
    };
  }).sort((a,b)=>b.packets-a.packets||a.hash.localeCompare(b.hash));
}
export function packetTypeCounts(events: RoutingObservation[]): {
  route:string;count:number;local:number;imported:number;unknown:number
}[] {
  const counts=new Map<string,{route:string;count:number;local:number;imported:number;unknown:number}>();
  for (const event of events) {
    const packet=publicPacketMetadata(event.packet);
    if (!packet) continue;
    const entry=counts.get(packet.route) ?? {
      route:packet.route,count:0,local:0,imported:0,unknown:0
    };
    entry.count++;
    entry[origin(event)]++;
    counts.set(packet.route,entry);
  }
  return [...counts.values()].sort((a,b)=>b.count-a.count||a.route.localeCompare(b.route));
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
    const p = publicPacketMetadata(e.packet);
    if (!p) continue;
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
    const p = publicPacketMetadata(e.packet);
    if (!p || !["Transport-Flood", "Transport-Direct"].includes(p.route)) continue;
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
