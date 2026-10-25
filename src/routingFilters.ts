import type { LocalEvent } from "./node";
import { publicPacketMetadata } from "./privacy";

export type RoutingPacket = NonNullable<ReturnType<typeof publicPacketMetadata>>;
export interface RoutingRecord { event: LocalEvent; packet: RoutingPacket; }

/** All filter values match validated, public packet metadata only. */
export function filterRoutingRecords(records: RoutingRecord[], scope: string, repeaterHash: string): RoutingRecord[] {
  return records.filter(({packet}) =>
    (!scope || (packet.route.startsWith("Transport-") && packet.scopes[0] === Number(scope))) &&
    (!repeaterHash || packet.hashes.some(hash => hash.toLowerCase() === repeaterHash.toLowerCase()))
  );
}
/**
 * A route hash is only a truncated public-key prefix, never a proof that the
 * station forwarded a packet. Keep this separate from exact hash filtering.
 */
export function filterRoutingRepeaterCandidates(records: RoutingRecord[], repeaterKey: string): RoutingRecord[] {
  if (!repeaterKey) return records;
  if (!/^[a-f0-9]{64}$/i.test(repeaterKey)) return [];
  const key = repeaterKey.toLowerCase();
  return records.filter(({packet}) => packet.hashes.some(hash =>
    key.startsWith(hash.toLowerCase())
  ));
}
export function routingScopeValues(records: RoutingRecord[]): number[] {
  return [...new Set(records.filter(({packet}) => packet.route.startsWith("Transport-"))
    .map(({packet}) => packet.scopes[0]))].filter(Number.isInteger).sort((a,b) => a-b);
}
export function routingHashValues(records: RoutingRecord[]): string[] {
  return [...new Set(records.flatMap(({packet}) => packet.hashes))]
    .sort((a,b) => a.localeCompare(b));
}
