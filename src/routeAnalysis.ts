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
