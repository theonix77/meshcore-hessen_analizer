import {expect,it} from "vitest";
import {distanceKm,nearbyObservers,parseGeoCoordinate,parseObserverLocations} from "./observerGeoTargets";
const today=Date.UTC(2026,11,29);
const record={observer_id:"Obs-A",lat:50,lon:8,source:"Betreiberfreigabe",verified_on:"2026-12-28"};
it("akzeptiert ausschließlich eine begrenzte, deklarierte Standortliste",()=>{
 expect(parseObserverLocations(JSON.stringify([record]),today)).toEqual([record]);
 for(const rows of [[record,record],[{...record,lon:181}],[{...record,lat:"50"}],[{...record,source:" "}],[{...record,verified_on:"2026-02-31"}],[{...record,verified_on:"2026-12-30"}],[{...record,secret:"zusätzlich"}],[]]){
  expect(()=>parseObserverLocations(JSON.stringify(rows),today)).toThrow();
 }
 expect(()=>parseObserverLocations("x".repeat(65537),today)).toThrow();
});
it("unterscheidet leere oder ungültige Koordinaten von 0",()=>{
 expect(parseGeoCoordinate("",90)).toBeNull();
 expect(parseGeoCoordinate("50,25",90)).toBe(50.25);
 expect(parseGeoCoordinate("0",90)).toBe(0);
 expect(parseGeoCoordinate("91",90)).toBeNull();
 expect(parseGeoCoordinate("1e1",90)).toBeNull();
});
it("berechnet die Luftlinie einschließlich Datumsgrenze",()=>{
 expect(distanceKm({lat:0,lon:0},{lat:0,lon:1})).toBeCloseTo(111.195,2);
 expect(distanceKm({lat:0,lon:179},{lat:0,lon:-179})).toBeCloseTo(222.39,2);
 expect(distanceKm(record,record)).toBe(0);
});
it("verknüpft ausschließlich exakt bekannte Observer, sortiert und begrenzt den Umkreis",()=>{
 const locations=[record,{...record,observer_id:"Obs-B",lat:50.1},{...record,observer_id:"Obs-C",lat:55},{...record,observer_id:"obs-a",lat:50}];
 expect(nearbyObservers(locations,["Obs-B","Obs-A","Obs-C"],record,50).map(x=>x.observer_id)).toEqual(["Obs-A","Obs-B"]);
 expect(nearbyObservers(locations,["Obs-A"],record,0)).toEqual([]);
});
