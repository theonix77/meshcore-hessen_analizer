import type { Station } from "./protocol";

export type MapKind = "alle" | "repeater" | "andere";
export type MapAge = "alle" | "24h" | "7d" | "unbekannt";
export const stationSource=(s:Station)=>s.source?.trim()||"Herkunft unbekannt";
export const knownMapSources=(stations:readonly Station[])=>[...new Set(stations.map(stationSource))].sort();
/** A previously selected data source must never hide all new contacts after reconnect. */
export const resolvedMapSource=(selected:string,sources:readonly string[])=>
  selected==="alle"||sources.includes(selected)?selected:"alle";
export function validStationSeen(s:Station,now=Date.now()):number|null {
 const millis=s.seen*1000;
 return Number.isFinite(millis)&&millis>0&&millis<=now?millis:null;
}
/** Recompute at the next 24h/7d boundary, and at least once each minute.
 * Also reevaluate future timestamps, which are unknown until that time.
 * The minimum one-millisecond delay avoids a boundary that never expires.
 */
export function nextMapRefreshDelay(stations:readonly Station[], age:MapAge, now:number):number {
 let delay=60_000;
 const windowMs=age==="24h"?86_400_000:age==="7d"?604_800_000:undefined;
 for(const station of stations){
  const seen=station.seen*1000;
  if(!Number.isFinite(seen)||seen<=0)continue;
  const transition=seen>now?seen-now:
    windowMs===undefined?Infinity:seen+windowMs-now+1;
  if(transition>0 && transition<delay)delay=transition;
 }
 return Math.max(1,Math.ceil(delay));
}
export function hasMapLocation(s:Station):boolean{
 return s.lat!==undefined&&s.lon!==undefined&&
  Number.isFinite(s.lat)&&Number.isFinite(s.lon)&&Math.abs(s.lat)<=90&&Math.abs(s.lon)<=180;
}
/** Filter only actual contact metadata, never treat last-seen as availability. */
export function filterMapStations(
 stations:Station[],kind:MapKind,age:MapAge,now=Date.now(),source="alle",
):Station[] {
 return stations.filter(s=>{
  if (kind==="repeater"&&s.type!==2) return false;
  if (kind==="andere"&&s.type===2) return false;
  if (source!=="alle"&&stationSource(s)!==source) return false;
  const seen=validStationSeen(s,now);
  if (age==="alle") return true;
  if (age==="unbekannt") return seen===null;
  if (seen===null) return false;
  const period=age==="24h"?86_400_000:7*86_400_000;
  return now-seen<=period;
 });
}
