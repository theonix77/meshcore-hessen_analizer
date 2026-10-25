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
export function routingScopeValues(records: RoutingRecord[]): number[] {
  return [...new Set(records.filter(({packet}) => packet.route.startsWith("Transport-"))
    .map(({packet}) => packet.scopes[0]))].filter(Number.isInteger).sort((a,b) => a-b);
}
export function routingHashValues(records: RoutingRecord[]): string[] {
  return [...new Set(records.flatMap(({packet}) => packet.hashes))]
    .sort((a,b) => a.localeCompare(b));
}
