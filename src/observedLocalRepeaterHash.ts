// Observer node IDs are SHA-256(publicKey) pseudonyms. Keep full public
// keys in the user's browser and hash them locally before any matching.
// Never transmit the local contact list to the Observer backend.
const KEY=/^[a-f0-9]{64}$/i;

export async function localRepeaterPseudonym(publicKey:string):Promise<string|undefined>{
 if(!KEY.test(publicKey)||typeof crypto==="undefined"||!crypto.subtle)return undefined;
 const raw=new Uint8Array(32);
 for(let i=0;i<32;i++)raw[i]=parseInt(publicKey.slice(i*2,i*2+2),16);
 const digest=await crypto.subtle.digest("SHA-256",raw);
 return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
}

/** Map public Observer pseudonyms to verified, locally available repeater
 * full keys. A SHA collision or inability to hash produces no route option. */
export async function observedLocalRepeaterMatches(keys:string[],hash=localRepeaterPseudonym):Promise<Map<string,string>>{
 const result=new Map<string,string>(),collision=new Set<string>();
 const unique=[...new Set(keys.filter(key=>KEY.test(key)).map(key=>key.toLowerCase()))].slice(0,500);
 for(const key of unique){
  let id:string|undefined;
  try{id=await hash(key)}catch{continue}
  if(!id||!KEY.test(id)||collision.has(id))continue;
  if(result.has(id)&&result.get(id)!==key){result.delete(id);collision.add(id);}
  else result.set(id,key);
 }
 return result;
}
