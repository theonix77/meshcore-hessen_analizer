export type ScopeSelfReport={repeater_id:string;region:string;broker_source:string;reported_at:string;reported_scope_names:string[];name_case_preserved?:boolean;reported_wildcard:boolean};
export type DeclarationState="declared"|"not_listed"|"conflicting"|"unknown";
export type ScopeDeclarationGroup={repeater_id:string;state:DeclarationState;wildcard:DeclarationState;reports:ScopeSelfReport[];newest:string;excluded_case:number};
const summarize=(states:boolean[]):DeclarationState=>states.length===0?"unknown":states.every(Boolean)?"declared":states.every(x=>!x)?"not_listed":"conflicting";
/** CoreScope named-region audit workflow, implemented using only the
 * explicitly permitted self reports. This does not infer a transport code
 * or forwarding and never equates missing declarations with blocked floods. */
export function scopeDeclarationGroups(rows:readonly ScopeSelfReport[],scope:string,windowHours:number,now:number):ScopeDeclarationGroup[]{
 if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,31}$/.test(scope)||![1,6,24,168].includes(windowHours)||!Number.isFinite(now))return [];
 const groups=new Map<string,ScopeSelfReport[]>();
 const cutoff=now-windowHours*3600000;
 for(const row of rows){
  const at=Date.parse(row.reported_at);
  if(!/^[0-9a-f]{64}$/.test(row.repeater_id)||!Number.isFinite(at)||at<cutoff||at>now)continue;
  const g=groups.get(row.repeater_id)??[];
  g.push(row);groups.set(row.repeater_id,g);
 }
 return [...groups].map(([repeater_id,reports])=>{
  const exact=reports.filter(r=>r.name_case_preserved===true);
  const state=summarize(exact.map(r=>r.reported_scope_names.includes(scope)));
  const wildcard=summarize(reports.map(r=>r.reported_wildcard));
  return {repeater_id,state,wildcard,reports:[...reports].sort((a,b)=>Date.parse(b.reported_at)-Date.parse(a.reported_at)),newest:new Date(Math.max(...reports.map(r=>Date.parse(r.reported_at)))).toISOString(),excluded_case:reports.length-exact.length};
 }).sort((a,b)=>a.repeater_id.localeCompare(b.repeater_id));
}
