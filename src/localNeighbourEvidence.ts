import {resolveLocalNeighbour,type LocalNeighbours,type LocalNeighbourOrder} from "./localNeighbours";
import {csvField} from "./storage";

/** A cache of explicitly requested, browser-local repeater pages. Pages may
 * have been fetched at different times: this is not a single network snapshot. */
export type NeighbourEvidencePage={at:string;key:string;result:LocalNeighbours};
export type NeighbourEvidenceContact={key:string;name:string;type:number};
export type NeighbourAssignment="unique"|"ambiguous"|"unknown"|"invalid";
export type NeighbourEvidenceRow={
 position:number;at:string;prefix:string;heardSecondsAgo:number;snr:number;
 assignment:NeighbourAssignment;matches:NeighbourEvidenceContact[];
};
export type NeighbourEvidenceRange={from:number;to:number};
export type NeighbourEvidenceReport={
 target:string;order:LocalNeighbourOrder;prefixBytes:number;
 pages:number;rows:NeighbourEvidenceRow[];reportedTotal:number|null;
 conflictingTotals:boolean;overlappingPages:boolean;discardedPages:number;
 missing:NeighbourEvidenceRange[];completePositions:boolean;
};

const MAX_PAGES=50;
const MAX_NEIGHBOURS=20;

/** Combines only pages for one exact repeater/order/prefix query. When a
 * position occurs twice, the newest observed page wins and the overlap is
 * signalled, never silently interpreted as proof of a stable neighbour. */
export function collateLocalNeighbourPages(
 pages:readonly NeighbourEvidencePage[],contacts:readonly NeighbourEvidenceContact[],
 target:string,order:LocalNeighbourOrder,prefixBytes:number,
):NeighbourEvidenceReport{
 const requested=target.toLowerCase();
 const matching=pages.filter(p=>p.key.toLowerCase()===requested&&p.result.order===order&&p.result.prefixBytes===prefixBytes);
 const valid=matching.filter(p=>Number.isFinite(Date.parse(p.at))&&Number.isInteger(p.result.total)&&
  p.result.total>=0&&p.result.total<=65535&&Number.isInteger(p.result.offset)&&
  (p.result.offset??-1)>=0&&(p.result.offset??-1)<=65535&&
  Array.isArray(p.result.neighbours)&&p.result.neighbours.length<=MAX_NEIGHBOURS&&
  p.result.neighbours.every(n=>typeof n.publicKeyPrefix==="string"&&
   /^[a-f0-9]{8,32}$/i.test(n.publicKeyPrefix)&&n.publicKeyPrefix.length===prefixBytes*2&&
   Number.isFinite(n.heardSecondsAgo)&&n.heardSecondsAgo>=0&&Number.isFinite(n.snr)));
 const limited=valid.slice(0,MAX_PAGES);
 const totals=new Set(limited.map(p=>p.result.total));
 const conflictingTotals=totals.size>1;
 const reportedTotal=totals.size===1?[...totals][0]:null;
 let overlappingPages=false;
 const indexed=new Map<number,NeighbourEvidenceRow>();
 for(const page of [...limited].sort((a,b)=>Date.parse(a.at)-Date.parse(b.at))){
  const offset=page.result.offset!;
  for(const [index,neighbour] of page.result.neighbours.entries()){
   const position=offset+index;
   if(position>=65536)continue;
   if(indexed.has(position))overlappingPages=true;
   const resolution=resolveLocalNeighbour(neighbour.publicKeyPrefix,contacts as NeighbourEvidenceContact[]);
   const distinct=[...new Map(resolution.matches.map(m=>[m.key.toLowerCase(),m])).values()];
   const assignment:NeighbourAssignment=distinct.length>1?"ambiguous":
    distinct.length===1?"unique":resolution.state==="invalid"?"invalid":"unknown";
   indexed.set(position,{position,at:page.at,prefix:neighbour.publicKeyPrefix.toLowerCase(),
    heardSecondsAgo:neighbour.heardSecondsAgo,snr:neighbour.snr,
    assignment,matches:distinct.map(m=>({key:m.key,name:m.name,type:m.type}))});
  }
 }
 const rows=[...indexed.values()].sort((a,b)=>a.position-b.position);
 const missing:NeighbourEvidenceRange[]=[];
 if(reportedTotal!==null){
  let expected=0;
  for(const row of rows){
   if(row.position>=reportedTotal)break;
   if(row.position>expected)missing.push({from:expected,to:row.position-1});
   expected=row.position+1;
  }
  if(expected<reportedTotal)missing.push({from:expected,to:reportedTotal-1});
 }
 const discardedPages=matching.length-limited.length;
 return {target:requested,order,prefixBytes,pages:limited.length,rows,reportedTotal,
  conflictingTotals,overlappingPages,discardedPages,missing,
  completePositions:reportedTotal!==null&&discardedPages===0&&!conflictingTotals&&
   !overlappingPages&&missing.length===0&&rows.length===reportedTotal};
}

export function filterLocalNeighbourEvidence(
 rows:readonly NeighbourEvidenceRow[],query:string,assignment:"all"|NeighbourAssignment="all",
):NeighbourEvidenceRow[]{
 const search=query.trim().toLocaleLowerCase("de-DE");
 return rows.filter(row=>(assignment==="all"||row.assignment===assignment)&&
  (!search||row.prefix.includes(search)||row.matches.some(x=>
   x.name.toLocaleLowerCase("de-DE").includes(search)||x.key.toLowerCase().includes(search))));
}

/** CSV export includes precisely the filtered cached rows (max. 1000),
 * never a private payload, channel key or inferred RF link. */
export function localNeighbourEvidenceCsv(rows:readonly NeighbourEvidenceRow[]):string{
 const fields=["position_1_based","sample_at","neighbour_prefix","heard_seconds_ago",
  "snr_db","local_resolution","local_match_count","local_matches"];
 return [fields.join(";"),...rows.slice(0,MAX_PAGES*MAX_NEIGHBOURS).map(r=>
  [r.position+1,r.at,r.prefix,r.heardSecondsAgo,r.snr,r.assignment,r.matches.length,
   r.matches.map(m=>m.name+" ["+m.key+"]").join(" | ")]
   .map(v=>csvField(String(v))).join(";"))].join("\r\n");
}
