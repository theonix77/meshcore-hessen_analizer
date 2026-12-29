import type {Test} from "./node";
import type {Station} from "./protocol";
import {validatedLocalTrace} from "./hopEvidence";
import {hasMapLocation} from "./mapFilters";

export type TraceSegment={index:number;from:[number,number];to:[number,number];fromName:string;toName:string};
export const traceKey=(t:Test)=>t.id+"|"+t.at;
/** The full contact catalog is required for collision detection. A map
 * filter or missing location must never manufacture a connected segment. */
export function traceSegments(t:Test,stations:Station[],visible:Station[]):TraceSegment[]{
 if(!validatedLocalTrace(t,stations)||!t.reply)return [];
 const visibleKeys=new Set(visible.map(s=>s.key));
 const resolve=(hash:string)=>{
  const candidates=stations.filter(s=>s.key.toLowerCase().startsWith(hash.toLowerCase()));
  const station=candidates.length===1?candidates[0]:undefined;
  return station&&visibleKeys.has(station.key)&&hasMapLocation(station)?station:undefined;
 };
 const segments:TraceSegment[]=[];
 for(let i=1;i<t.reply.hashes.length;i++){
  const a=resolve(t.reply.hashes[i-1]),b=resolve(t.reply.hashes[i]);
  if(a&&b)segments.push({index:i,from:[a.lat!,a.lon!],to:[b.lat!,b.lon!],fromName:a.name||a.key.slice(0,12),toName:b.name||b.key.slice(0,12)});
 }
 return segments;
}
export function latestTrace(tests:Test[],stations:Station[]):Test|undefined{
 return tests.filter(t=>validatedLocalTrace(t,stations)&&Number.isFinite(Date.parse(t.replyAt??t.at)))
  .sort((a,b)=>Date.parse(b.replyAt??b.at)-Date.parse(a.replyAt??a.at))[0];
}
