import {distanceKm,validGeoPoint,type ObserverLocation} from "./observerGeoTargets";

export type RxPoint={id:string;name?:string;role:number;latitude:number;longitude:number;observations:number;first_seen:string;last_seen:string;average_rssi?:number;average_snr?:number};
export type RxDistanceRow={id:string;name?:string;distance_km:number;observations:number;first_seen:string;last_seen:string;average_rssi?:number;average_snr?:number};
/** Geographic separation of reported ADVERT coordinates, not RF link range
 * or proof that the Observer was at its declared position at reception time. */
export function observerRxDistance(origin:ObserverLocation,points:readonly RxPoint[],radiusKm:number):RxDistanceRow[]{
 if(!validGeoPoint(origin)||!Number.isFinite(radiusKm)||radiusKm<=0||radiusKm>1000)return [];
 return points.filter(p=>p&&/^[0-9a-f]{64}$/i.test(p.id)&&validGeoPoint({lat:p.latitude,lon:p.longitude})&&Number.isInteger(p.observations)&&p.observations>0&&Number.isFinite(Date.parse(p.first_seen))&&Number.isFinite(Date.parse(p.last_seen))&&Date.parse(p.first_seen)<=Date.parse(p.last_seen))
 .map(p=>({id:p.id,name:p.name,distance_km:distanceKm(origin,{lat:p.latitude,lon:p.longitude}),observations:p.observations,first_seen:p.first_seen,last_seen:p.last_seen,average_rssi:p.average_rssi,average_snr:p.average_snr}))
 .filter(p=>p.distance_km<=radiusKm).sort((a,b)=>a.distance_km-b.distance_km||a.id.localeCompare(b.id));
}
