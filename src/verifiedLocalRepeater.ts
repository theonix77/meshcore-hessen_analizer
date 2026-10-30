import type {Station} from "./protocol";

/** Only an exact verified 256-bit public key AND a locally known repeater may
 * be offered for the existing HopRadar/Companion route planner.
 * Shared short hashes, names or Observer-only identities are not enough. */
export function selectVerifiedLocalRepeater<T extends Pick<Station,"key"|"name"|"type">>(
 contacts:T[],
 observedPublicKey:string,
):T|undefined{
 if(!/^[a-f0-9]{64}$/i.test(observedPublicKey))return undefined;
 const exact=observedPublicKey.toLowerCase();
 return contacts.find(contact=>contact.type===2&&
  /^[a-f0-9]{64}$/i.test(contact.key)&&contact.key.toLowerCase()===exact);
}
