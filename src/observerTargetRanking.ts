export type ActivityTarget={observer_id:string;observations:number;last_seen:string};
/** Rank only currently loaded/visible candidates, using observed reception
 * activity rather than guessing availability or reception probability. */
export function rankActivityTargets(rows:readonly ActivityTarget[],limit=10):string[]{
 const distinct=new Set<string>();
 return rows.filter(x=>typeof x.observer_id==="string"&&x.observer_id.trim()===x.observer_id&&x.observer_id.length>0&&
   Number.isSafeInteger(x.observations)&&x.observations>0&&Number.isFinite(Date.parse(x.last_seen)))
  .slice().sort((a,b)=>b.observations-a.observations||Date.parse(b.last_seen)-Date.parse(a.last_seen)||a.observer_id.localeCompare(b.observer_id))
  .flatMap(row=>{if(distinct.has(row.observer_id))return [];distinct.add(row.observer_id);return [row.observer_id];})
  .slice(0,Math.min(10,Math.max(0,Number.isInteger(limit)?limit:0)));
}
