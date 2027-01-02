import type {RfResult} from "./observerRfFleet";
import {distanceKm,type ObserverLocation} from "./observerGeoTargets";

export type RfNeighbor={
 observer_id:string;distance_km:number;preset:string;different_fields:string[];
 overlap_start:string;overlap_end:string;rf_source:string;location_source:string;location_verified_on:string;
};
/** Compare already authorized RF samples only within the temporal overlap,
 * a user-selected distance and frequency window. No inference of RF reach. */
export function rfNeighbors(rows:readonly RfResult[],locations:readonly ObserverLocation[],anchorId:string,radiusKm:number,frequencyWindowMHz:number):RfNeighbor[]{
 if(!Number.isFinite(radiusKm)||radiusKm<=0||radiusKm>1000||!Number.isFinite(frequencyWindowMHz)||frequencyWindowMHz<=0||frequencyWindowMHz>10)return [];
 const identities=new Map(locations.map(x=>[x.observer_id,x]));
 const anchor=rows.find(x=>x.observer_id===anchorId),origin=identities.get(anchorId);
 if(!anchor||!origin)return [];
 const output:RfNeighbor[]=[];
 for(const row of rows){
  if(row.observer_id===anchorId)continue;
  const position=identities.get(row.observer_id);
  if(!position||Math.abs(row.frequency_mhz-anchor.frequency_mhz)>frequencyWindowMHz+1e-9)continue;
  const start=Math.max(Date.parse(anchor.start),Date.parse(row.start)),end=Math.min(Date.parse(anchor.end),Date.parse(row.end));
  if(!Number.isFinite(start)||!Number.isFinite(end)||start>=end)continue;
  const distance=distanceKm(origin,position);
  if(distance>radiusKm)continue;
  const different_fields:string[]=[];
  if(row.frequency_mhz!==anchor.frequency_mhz)different_fields.push("Frequenz");
  if(row.bandwidth_khz!==anchor.bandwidth_khz)different_fields.push("Bandbreite");
  if(row.sf!==anchor.sf)different_fields.push("SF");
  if(row.cr!==anchor.cr)different_fields.push("CR");
  output.push({observer_id:row.observer_id,distance_km:distance,preset:row.preset,different_fields,overlap_start:new Date(start).toISOString(),overlap_end:new Date(end).toISOString(),rf_source:row.source,location_source:position.source,location_verified_on:position.verified_on});
 }
 return output.sort((a,b)=>a.distance_km-b.distance_km||a.observer_id.localeCompare(b.observer_id,"de"));
}
