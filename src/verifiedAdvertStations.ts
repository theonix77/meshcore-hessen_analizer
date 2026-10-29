import type {Station} from "./protocol";
export type VerifiedAdvertNode={id:string;name?:string;role:number};
/** Only server-verified, full Ed25519 ADVERT node public keys are accepted
 * as candidates for the existing MIT liteScope prefix matrix.
 * A matching prefix is NEVER a proven radio hop or transmitter identity. */
export function verifiedAdvertStations(
 nodes:VerifiedAdvertNode[],
):Pick<Station,"key"|"name"|"type">[]{
 const seen=new Set<string>();
 const result:Pick<Station,"key"|"name"|"type">[]=[];
 for(const node of nodes){
  if(!/^[a-f0-9]{64}$/i.test(node.id))continue;
  const key=node.id.toLowerCase();
  if(seen.has(key))continue;
  seen.add(key);
  result.push({key,name:typeof node.name==="string"?node.name.slice(0,128):"",type:Number.isInteger(node.role)?node.role:0});
 }
 return result;
}
