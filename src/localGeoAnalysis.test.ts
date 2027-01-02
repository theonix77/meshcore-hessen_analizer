import { describe, it, expect } from "vitest";
import { positionedStations, localGeoRows } from "./localGeoAnalysis";
import type { Station } from "./protocol";
const station=(id:string,lat:number,lon:number,type=2):Station=>({key:id.repeat(64),name:id,type,lat,lon,seen:0,source:"Lokaler Kontakt",provenance:"local"});
describe("Lokale geografische Auswertung",()=>{
 const a=station("a",50,8), b=station("b",50.1,8), c=station("c",51,8,1);
 it("berechnet Luftlinien, filtert und sortiert ohne erfundene Funkwege",()=>{
   const all=localGeoRows([a,c,b],a.key,200,"all");
   expect(all.map(r=>r.station.key)).toEqual([b.key,c.key]);
   expect(all[0].distance).toBeCloseTo(11.1195,3);
   expect(localGeoRows([a,b,c],a.key,20,"repeater").map(r=>r.station.key)).toEqual([b.key]);
   expect(localGeoRows([a,b,c],a.key,200,"other","c").map(r=>r.station.key)).toEqual([c.key]);
 });
 it("weist unbekannte Referenzen, mehrdeutige Kennungen und ungültige Positionen ab",()=>{
   expect(positionedStations([a,{...a,key:a.key.toUpperCase()},b,station("d",91,8),station("e",0,0),{...c,key:"cc"}])).toEqual([b]);
   expect(localGeoRows([a,b],"aa",100,"all")).toEqual([]);
   expect(localGeoRows([a,b],a.key,NaN,"all")).toEqual([]);
 });
});
