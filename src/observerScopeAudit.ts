/** CoreScope-compatible analysis semantics, not source code. The declaration
 * is authorized separately by the operator. A unique path candidate never
 * proves that a repeater transmitted or enforced the reported configuration. */
export type ScopeDeclaration={repeater_id:string;source:string;declared_at:string;scope_codes:string[];wildcard:boolean;observation_ids:string[]};
export type ScopeAnchor={
 anchor_id:string;anchor_received_at:string;packet_version?:number;packet_type?:number;route_type?:number;
 transport_code1?:string;scope_state:string;path_resolution_limited:boolean;
 path_hashes:string[];path_resolutions:{hash:string;state:string;matches:{id:string;prefix_evidence:string}[]}[];
};
const validId=(x:unknown):x is string=>typeof x==="string"&&/^[1-9]\d{0,19}$/.test(x)&&BigInt(x)<=18446744073709551615n;
const iso=(s:unknown):s is string=>typeof s==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(Date.parse(s)).toISOString()===(s.length===20?s.slice(0,-1)+".000Z":s);
const hexCode=(s:unknown):s is string=>typeof s==="string"&&/^[a-f0-9]{4}$/.test(s);
const allowed=["repeater_id","source","declared_at","scope_codes","wildcard","observation_ids"];
export function parseScopeDeclarations(text:string,now=Date.now()):ScopeDeclaration[]{
 if(text.length>100000)throw Error("Scope-Katalog ist zu groß.");
 let value:unknown;try{value=JSON.parse(text);}catch{throw Error("Ungültiges Scope-JSON.");}
 if(!Array.isArray(value)||!value.length||value.length>20)throw Error("Erwartet werden 1 bis 20 Repeater-Deklarationen je Auswertung.");
 const identities=new Set<string>(),allIds=new Set<string>();
 return value.map((row:unknown)=>{
  if(!row||typeof row!=="object"||Array.isArray(row))throw Error("Ungültige Repeater-Deklaration.");
  const r=row as Record<string,unknown>;
  if(Object.keys(r).some(k=>!allowed.includes(k))||
   typeof r.repeater_id!=="string"||!/^[a-f0-9]{64}$/.test(r.repeater_id)||identities.has(r.repeater_id)||
   typeof r.source!=="string"||!r.source.trim()||r.source.length>160||/[\u0000-\u001f\u007f]/.test(r.source)||
   !iso(r.declared_at)||Date.parse(r.declared_at)>now||typeof r.wildcard!=="boolean"||
   !Array.isArray(r.scope_codes)||r.scope_codes.length>64||!r.scope_codes.every(hexCode)||new Set(r.scope_codes).size!==r.scope_codes.length||
   !Array.isArray(r.observation_ids)||r.observation_ids.length>20||!r.observation_ids.every(validId)||new Set(r.observation_ids).size!==r.observation_ids.length)
    throw Error("Deklaration unvollständig, doppelt oder ungültig.");
  identities.add(r.repeater_id);r.observation_ids.forEach(id=>allIds.add(id));
  if(allIds.size>20)throw Error("Maximal 20 unterschiedliche Empfangsbelege pro Auswertung.");
  return {repeater_id:r.repeater_id,source:r.source.trim(),declared_at:r.declared_at,wildcard:r.wildcard,scope_codes:r.scope_codes,observation_ids:r.observation_ids};
 });
}
export type ScopeAuditRow={id:string;state:"code"|"unscoped"|"excluded";detail:string;code?:string;at?:string};
export function evaluateScope(declaration:ScopeDeclaration,anchors:ReadonlyMap<string,ScopeAnchor>,since:number,until:number){
 const rows:ScopeAuditRow[]=declaration.observation_ids.map(id=>{
  const a=anchors.get(id);
  const excluded=(detail:string):ScopeAuditRow=>({id,state:"excluded",detail});
  if(!a||a.anchor_id!==id)return excluded("Empfangsbeleg nicht verfügbar.");
  const at=Date.parse(a.anchor_received_at);
  if(!Number.isFinite(at)||at<since||at>until||at<Date.parse(declaration.declared_at))return excluded("Außerhalb des Zeitfensters oder vor der Deklaration.");
  if(a.packet_version!==0||!Number.isInteger(a.packet_type)||a.packet_type===9||a.path_resolution_limited!==false||!Array.isArray(a.path_hashes)||!Array.isArray(a.path_resolutions)||
   a.path_hashes.length!==a.path_resolutions.length||!a.path_resolutions.some((p,i)=>
    p?.hash===a.path_hashes[i]&&p.state==="unique"&&Array.isArray(p.matches)&&p.matches.length===1&&
    p.matches[0]?.id===declaration.repeater_id&&p.matches[0]?.prefix_evidence==="full_prefix_match"))
   return excluded("Keine eindeutige belegbare Pfadpräfix-Zuordnung.");
  if(a.route_type===0&&a.scope_state==="unresolved"&&hexCode(a.transport_code1))
   return {id,state:"code",code:a.transport_code1,at:a.anchor_received_at,detail:"Transport-Flood mit zugeordnetem Pfadpräfix."};
  if(a.route_type===1&&a.scope_state==="unscoped")
   return {id,state:"unscoped",at:a.anchor_received_at,detail:"Unscoped Flood mit zugeordnetem Pfadpräfix."};
  return excluded("Keine vergleichbare Flood-Scope-Beobachtung.");
 });
 const codes=[...new Set(rows.flatMap(r=>r.code?[r.code]:[]))].sort();
 return {declaration,evidence:rows,observed_codes:codes,not_observed:declaration.scope_codes.filter(c=>!codes.includes(c)),
  undeclared_observed:codes.filter(c=>!declaration.scope_codes.includes(c)),
  wildcard_hint:!declaration.wildcard&&rows.some(r=>r.state==="unscoped"),
  comparable:rows.filter(r=>r.state!=="excluded").length,
  excluded:rows.filter(r=>r.state==="excluded").length};
}
