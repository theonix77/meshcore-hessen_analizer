import type { Station } from "./protocol";
import { hasMapLocation, stationSource } from "./mapFilters";
import { distanceKm } from "./observerGeoTargets";

type PositionedStation = Station & {lat:number;lon:number};
export function positionedStations(stations:readonly Station[]):PositionedStation[] {
  const counts=new Map<string,number>();
  for (const s of stations) {
    const key=s.key.toLowerCase();
    counts.set(key,(counts.get(key)||0)+1);
  }
  return stations.filter((s):s is PositionedStation =>
    /^[a-f0-9]{64}$/i.test(s.key) && counts.get(s.key.toLowerCase())===1 &&
    hasMapLocation(s) && (s.lat!==0||s.lon!==0));
}
export type GeoRow={station:PositionedStation;distance:number;source:string};
export function localGeoRows(stations:readonly Station[],originKey:string,radius:number,kind:"all"|"repeater"|"other",query=""):GeoRow[] {
  if(!Number.isFinite(radius)||radius<=0) return [];
  const valid=positionedStations(stations), origin=valid.find(s=>s.key===originKey);
  if(!origin) return [];
  const q=query.trim().toLowerCase();
  return valid.filter(s=>s.key!==originKey &&
    (kind==="all"||(kind==="repeater"?s.type===2:s.type!==2)) &&
    (!q||s.name.toLowerCase().includes(q)||s.key.toLowerCase().includes(q)))
    .map(station=>({station,distance:distanceKm(origin,station),source:stationSource(station)}))
    .filter(row=>row.distance<=radius)
    .sort((a,b)=>a.distance-b.distance||a.station.key.localeCompare(b.station.key));
}
