import {describe,it,expect} from "vitest";
import {classifyMhcRegions,freshMhcActivity,geographicRegionChoices,identifyMhcRegion,parseMhcBoundaries} from "./mhcGeographicRegions";
const location=(id:string,lat:number,lon:number)=>({observer_id:id,lat,lon,source:"Synthetische Prüfung",verified_on:"2026-01-01"});
const square=(name:string,group:string,x:number,y:number)=>({properties:{name,group},geometry:{type:"Polygon",coordinates:[[[x,y],[x+2,y],[x+2,y+2],[x,y+2],[x,y]]]}});
describe("MHC-Gebietshierarchie",()=>{
 it("ordnet tatsächliche deutsche Referenzpunkte mit dem historischen Natural-Earth-Datensatz zu",()=>{
  expect(identifyMhcRegion({lat:50.55,lon:8.68})).toEqual({group:"West",name:"Hessen"});
  expect(identifyMhcRegion({lat:52.52,lon:13.405})).toEqual({group:"Ost",name:"Berlin"});
  expect(identifyMhcRegion({lat:0,lon:0})).toBeNull();
 });
 it("lässt Loch, Rand und überlappende Polygone ohne eindeutige Zuordnung",()=>{
  const a=square("A","G",0,0),b=square("B","G",1,1);
  expect(identifyMhcRegion({lat:1.5,lon:1.5},[a,b])).toBeNull();
  expect(identifyMhcRegion({lat:0,lon:1},[a])).toBeNull();
  const hole={...a,geometry:{type:"Polygon",coordinates:[...a.geometry.coordinates,[[.5,.5],[1.5,.5],[1.5,1.5],[.5,1.5],[.5,.5]]]}};
  expect(identifyMhcRegion({lat:1,lon:1},[hole])).toBeNull();
  expect(identifyMhcRegion({lat:.2,lon:.2},[hole])).toEqual({group:"G",name:"A"});
  const multi={...a,geometry:{type:"MultiPolygon",coordinates:[a.geometry.coordinates,square("C","G",5,5).geometry.coordinates]}};
  expect(identifyMhcRegion({lat:6,lon:6},[multi])).toEqual({group:"G",name:"A"});
 });
 it("gruppiert ausschließlich exakt passende Observer und lässt Unzugeordnete sichtbar",()=>{
  const rows=classifyMhcRegions([location("HE",50.55,8.68),location("BE",52.52,13.405),location("X",0,0),location("not-in-catalog",50.55,8.68)],["HE","BE","X"]);
  expect(geographicRegionChoices(rows)).toEqual({unknown:1,groups:[{group:"Ost",count:1,regions:[{name:"Berlin",count:1}]},{group:"West",count:1,regions:[{name:"Hessen",count:1}]}]});
 });
 it("prüft aktuelle Belegaktivität beim Markieren erneut: Rand, Zukunft, veraltet, ungültig",()=>{
  const now=Date.parse("2026-12-31T12:00:00Z");
  const row=(id:string,at:number)=>({observer_id:id,observations:1,last_seen:new Date(at).toISOString()});
  expect(freshMhcActivity([row("now",now),row("boundary",now-3600000),row("expired",now-3600001),row("future",now+1),{...row("zero",now),observations:0}],1,now).map(x=>x.observer_id)).toEqual(["now","boundary"]);
 });
});

it("validiert eigene lokale Gebietsgrenzen und verlangt geschlossene getrennte WGS84-Ringe",()=>{
 const feature={type:"Feature",...square("Eigene Region","Gruppe",0,0)};
 const json=(features:unknown[])=>JSON.stringify({type:"FeatureCollection",features});
 expect(identifyMhcRegion({lat:1,lon:1},parseMhcBoundaries(json([feature])))).toEqual({group:"Gruppe",name:"Eigene Region"});
 expect(()=>parseMhcBoundaries(json([{...feature,geometry:{type:"LineString",coordinates:[[0,0],[1,1]]}}]))).toThrow();
 expect(()=>parseMhcBoundaries(json([{...feature,geometry:{type:"Polygon",coordinates:[[[0,0],[2,0],[2,2],[0,2]]]}}]))).toThrow();
 expect(()=>parseMhcBoundaries(json([{...feature,geometry:{type:"Polygon",coordinates:[[[179,0],[-179,0],[-179,2],[179,0]]]}}]))).toThrow();
});
