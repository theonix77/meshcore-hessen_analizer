import type {Station} from "./protocol";
export type VerifiedAdvertNode={id:string;name?:string;role:number};

/** @deprecated Never use server-side SHA-256 node pseudonyms as raw Ed25519
 * public keys. Kept as a fail-closed compatibility guard for older callers.
 * Use ObserverPrefixMatrix with verified advert_prefix values instead. */
export function verifiedAdvertStations(
 _nodes:VerifiedAdvertNode[],
):Pick<Station,"key"|"name"|"type">[]{
 return [];
}
