/** Geographic feature classification adapted from the historical MIT
 * Mesh Health Check v1.4.2 (98de59f8), server.js region detection.
 * Copyright (c) 2026 yellowcooln and contributors.
 * License: third_party/mesh-health-check/LICENSE.md.
 * Germany boundaries: Natural Earth 1:10m, simplified by the upstream project.
 * No station location inference: only explicit, verified catalog coordinates.
 */
import germanBoundaries from "./data/mhc-de-bundeslaender.json";
import {validGeoPoint,type GeoPoint,type ObserverLocation} from "./observerGeoTargets";

type Region={group:string;name:string};
export type MhcBoundaryFeature={properties:{name?:unknown;group?:unknown};geometry:{type:string;coordinates:unknown}};
const groups:Record<string,string>={North:"Nord",South:"Süd",East:"Ost",West:"West"};
// Conservative boundary handling: exact edges, holes and overlapping features
// cannot establish one unique region. This is a simplified geographic filter,
// not a legal boundary, authorisation or RF coverage test.
function ringMembership(lon:number,lat:number,raw:unknown):"inside"|"outside"|"edge"{
 if(!Array.isArray(raw)||raw.length<4||!raw.every(p=>Array.isArray(p)&&p.length>=2&&typeof p[0]==="number"&&typeof p[1]==="number"&&Number.isFinite(p[0])&&Number.isFinite(p[1])))return "outside";
 let inside=false;
 for(let i=0,j=raw.length-1;i<raw.length;j=i++){
  const [xi,yi]=raw[i] as number[],[xj,yj]=raw[j] as number[];
  const dx=xj-xi,dy=yj-yi;
  if(dx===0&&dy===0){if(lon===xi&&lat===yi)return "edge";continue;}
  const cross=(lon-xi)*dy-(lat-yi)*dx;
  if(Math.abs(cross)<=1e-10&&lon>=Math.min(xi,xj)-1e-10&&lon<=Math.max(xi,xj)+1e-10&&lat>=Math.min(yi,yj)-1e-10&&lat<=Math.max(yi,yj)+1e-10)return "edge";
  if((yi>lat)!==(yj>lat)&&lon<dx*(lat-yi)/dy+xi)inside=!inside;
 }
 return inside?"inside":"outside";
}
function polygonMembership(point:GeoPoint,raw:unknown):"inside"|"outside"|"edge"{
 if(!Array.isArray(raw)||!raw.length)return "outside";
 const outer=ringMembership(point.lon,point.lat,raw[0]);
 if(outer!=="inside")return outer;
 for(const ring of raw.slice(1)){
  const hole=ringMembership(point.lon,point.lat,ring);
  if(hole==="edge")return "edge";
  if(hole==="inside")return "outside";
 }
 return "inside";
}
export function identifyMhcRegion(point:GeoPoint,features:readonly MhcBoundaryFeature[]=germanBoundaries.features):Region|null{
 if(!validGeoPoint(point))return null;
 const matches=new Map<string,Region>();
 for(const feature of features){
  const {name,group}=feature.properties;
  if(typeof name!=="string"||!name||typeof group!=="string"||!group)continue;
  const {type,coordinates}=feature.geometry;
  const polygons=type==="Polygon"?[coordinates]:type==="MultiPolygon"&&Array.isArray(coordinates)?coordinates:[];
  let inside=false;
  for(const polygon of polygons){
   const membership=polygonMembership(point,polygon);
   if(membership==="edge")return null;
   if(membership==="inside")inside=true;
  }
  if(inside){const region={group:groups[group]??group,name};matches.set(JSON.stringify(region),region);}
 }
 return matches.size===1?[...matches.values()][0]:null;
}
export function classifyMhcRegions(locations:readonly ObserverLocation[],ids:readonly string[],features?:readonly MhcBoundaryFeature[]){
 const known=new Set(ids),rows=new Map<string,Region|null>();
 for(const location of locations)if(known.has(location.observer_id))rows.set(location.observer_id,identifyMhcRegion(location,features));
 return rows;
}
export function geographicRegionChoices(rows:ReadonlyMap<string,Region|null>){
 const grouped=new Map<string,Map<string,number>>();
 let unknown=0;
 for(const region of rows.values()){
  if(!region){unknown++;continue;}
  const entries=grouped.get(region.group)??new Map<string,number>();
  entries.set(region.name,(entries.get(region.name)??0)+1);grouped.set(region.group,entries);
 }
 return {unknown,groups:[...grouped].sort(([a],[b])=>a.localeCompare(b,"de")).map(([group,entries])=>({group,count:[...entries.values()].reduce((a,b)=>a+b,0),regions:[...entries].sort(([a],[b])=>a.localeCompare(b,"de")).map(([name,count])=>({name,count}))}))};
}
export function freshMhcActivity(rows:readonly {observer_id:string;observations:number;last_seen:string}[],hours:number,now=Date.now()){
 if(!Number.isFinite(now)||!Number.isFinite(hours)||hours<=0||hours>168)return [];
 return rows.filter(x=>{const at=Date.parse(x.last_seen);return Number.isSafeInteger(x.observations)&&x.observations>0&&Number.isFinite(at)&&at>0&&at<=now&&now-at<=hours*3600000;});
}

/** Optional operator-provided boundaries, parsed locally and never persisted.
 * Only finite, closed WGS84 Polygon/MultiPolygon rings; bounded input and
 * vertex count. Dateline-crossing rings require an explicitly split geometry.
 * No external URLs, properties other than the two labels, or code execution.
 */
export function parseMhcBoundaries(text:string):MhcBoundaryFeature[]{
 if(new TextEncoder().encode(text).length>512000)throw Error("Gebietsdatei überschreitet 512 kB.");
 let root:unknown;try{root=JSON.parse(text);}catch{throw Error("Ungültiges GeoJSON.");}
 const obj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v);
 if(!obj(root)||root.type!=="FeatureCollection"||!Array.isArray(root.features)||root.features.length<1||root.features.length>200)throw Error("Erwartet: GeoJSON FeatureCollection mit 1–200 Gebieten.");
 let vertices=0;
 function ring(raw:unknown):number[][]{
  if(!Array.isArray(raw)||raw.length<4||raw.length>20000)throw Error("Ungültiger Polygonring.");
  const points:number[][]=raw.map(p=>{
   if(!Array.isArray(p)||p.length!==2||typeof p[0]!=="number"||typeof p[1]!=="number"||!validGeoPoint({lon:p[0],lat:p[1]}))throw Error("Ungültige WGS84-Koordinate.");
   if(++vertices>50000)throw Error("Zu viele Polygonpunkte.");
   return [p[0],p[1]];
  });
  const first=points[0],last=points.at(-1)!;
  if(first[0]!==last[0]||first[1]!==last[1]||points.slice(1).some((p,i)=>Math.abs(p[0]-points[i][0])>180))throw Error("Ring muss geschlossen und an der Datumsgrenze geteilt sein.");
  return points;
 }
 function polygon(raw:unknown){if(!Array.isArray(raw)||!raw.length||raw.length>200)throw Error("Ungültiges Polygon.");return raw.map(ring);}
 function label(v:unknown){return typeof v==="string"&&v.trim()&&v.length<=80&&!/[\x00-\x1f\x7f]/.test(v)?v.trim():"";}
 return root.features.map(feature=>{
  if(!obj(feature)||feature.type!=="Feature"||!obj(feature.properties)||!obj(feature.geometry))throw Error("Ungültiges GeoJSON-Gebiet.");
  const name=label(feature.properties.name),group=label(feature.properties.group)||"Ohne Gruppe";
  if(!name)throw Error("Gebiet benötigt die Eigenschaft name.");
  const {type,coordinates}=feature.geometry;
  if(type==="Polygon")return {properties:{name,group},geometry:{type,coordinates:polygon(coordinates)}};
  if(type==="MultiPolygon"&&Array.isArray(coordinates)&&coordinates.length>0&&coordinates.length<=200)return {properties:{name,group},geometry:{type,coordinates:coordinates.map(polygon)}};
  throw Error("Nur Polygon und MultiPolygon werden unterstützt.");
 });
}
