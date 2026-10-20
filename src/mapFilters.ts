import type { Station } from "./protocol";

export type MapKind = "alle" | "repeater" | "andere";
export type MapAge = "alle" | "24h" | "7d" | "unbekannt";

/** Uses only a timestamp reported by the local contact list; never infers online status. */
export function filterMapStations(
  stations: Station[], kind: MapKind, age: MapAge, now = Date.now(),
): Station[] {
  return stations.filter(s => {
    if (kind === "repeater" && s.type !== 2) return false;
    if (kind === "andere" && s.type === 2) return false;
    if (age === "alle") return true;
    if (age === "unbekannt") return !Number.isFinite(s.seen) || s.seen <= 0;
    if (!Number.isFinite(s.seen) || s.seen <= 0) return false;
    const elapsed = now - s.seen * 1000;
    const limit = age === "24h" ? 86_400_000 : 7 * 86_400_000;
    return elapsed >= 0 && elapsed <= limit;
  });
}
