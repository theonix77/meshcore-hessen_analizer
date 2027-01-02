/** Browser-local distance selection. Coordinates must be declared by an
 * authorized operator; exact observer IDs are matched only against loaded
 * protected catalog rows. No inference from RF, region, or routing hashes. */
export type GeoPoint={lat:number;lon:number};
export type ObserverLocation=GeoPoint&{observer_id:string;source:string;verified_on:string};
export type NearbyObserver=ObserverLocation&{distanceKm:number};

export function validGeoPoint(p:GeoPoint):boolean {
 return Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180;
}

export function parseGeoCoordinate(value:string,limit:number):number|null{
 const normalized=value.trim().replace(",",".");
 if(!/^[+-]?\d+(?:\.\d+)?$/.test(normalized))return null;
 const n=Number(normalized);
 return Number.isFinite(n)&&Math.abs(n)<=limit?n:null;
}

export function parseObserverLocations(text:string,now=Date.now()):ObserverLocation[]{
 if(text.length>65536)throw Error("Standortkatalog ist zu groß.");
 let value:unknown;
 try{value=JSON.parse(text);}catch{throw Error("Ungültiges JSON im Standortkatalog.");}
 if(!Array.isArray(value)||!value.length||value.length>200)throw Error("Erwartet werden 1 bis 200 Standortdatensätze.");
 const seen=new Set<string>();
 return value.map((row:unknown)=>{
  if(!row||typeof row!=="object"||Array.isArray(row))throw Error("Ungültiger Standortdatensatz.");
  const r=row as Record<string,unknown>;
  if(Object.keys(r).some(k=>!["observer_id","lat","lon","source","verified_on"].includes(k))||
   typeof r.observer_id!=="string"||!r.observer_id.trim()||r.observer_id!==r.observer_id.trim()||r.observer_id.length>200||
   /[\u0000-\u001f\u007f]/.test(r.observer_id)||seen.has(r.observer_id)||
   typeof r.lat!=="number"||typeof r.lon!=="number"||!validGeoPoint({lat:r.lat,lon:r.lon})||
   typeof r.source!=="string"||!r.source.trim()||r.source.length>160||/[\u0000-\u001f\u007f]/.test(r.source)||
   typeof r.verified_on!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(r.verified_on))
   throw Error("Standortdatensatz ungültig, doppelt oder unvollständig.");
  const date=Date.parse(r.verified_on+"T00:00:00Z");
  if(!Number.isFinite(date)||date>now||new Date(date).toISOString().slice(0,10)!==r.verified_on)
   throw Error("Ungültiges oder zukünftiges Prüfdatum.");
  seen.add(r.observer_id);
  return {observer_id:r.observer_id,lat:r.lat,lon:r.lon,source:r.source.trim(),verified_on:r.verified_on};
 });
}

/** Great-circle distance, not radio range or probability of reception. */
export function distanceKm(a:GeoPoint,b:GeoPoint):number{
 if(!validGeoPoint(a)||!validGeoPoint(b))throw Error("Ungültige Koordinate.");
 const rad=Math.PI/180,dl=(b.lat-a.lat)*rad,dn=(b.lon-a.lon)*rad;
 const h=Math.sin(dl/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dn/2)**2;
 return 6371.0088*2*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));
}

export function nearbyObservers(
 locations:readonly ObserverLocation[],ids:readonly string[],origin:GeoPoint,radiusKm:number
):NearbyObserver[]{
 if(!validGeoPoint(origin)||!Number.isFinite(radiusKm)||radiusKm<=0||radiusKm>1000)return [];
 const known=new Set(ids);
 return locations.filter(x=>known.has(x.observer_id)&&validGeoPoint(x))
  .map(x=>({...x,distanceKm:distanceKm(origin,x)}))
  .filter(x=>x.distanceKm<=radiusKm)
  .sort((a,b)=>a.distanceKm-b.distanceKm||a.observer_id.localeCompare(b.observer_id,"de"));
}
