import { expect, it } from "vitest";
import { filterMapStations,knownMapSources,hasMapLocation,resolvedMapSource } from "./mapFilters";
import type { Station } from "./protocol";
const now=Date.UTC(2026,9,20,10);
const fixtures: Station[]=[
 {key:"a",name:"R1",type:2,seen:(now-3600000)/1000,source:"Lokaler Kontakt",lat:50.5,lon:8.5},
 {key:"b",name:"C1",type:1,seen:(now-3*86400000)/1000,source:"Lokaler Kontakt",lat:50.6,lon:8.6},
 {key:"c",name:"Unbekannt",type:2,seen:0,source:"Lokaler Kontakt"},
 {key:"d",name:"Zeitfehler",type:2,seen:(now+86400000)/1000,source:"Lokaler Kontakt"},
];
it("filtert bekannte Repeater und andere Kontakte nach Typ",()=>{
 expect(filterMapStations(fixtures,"repeater","alle",now).map(x=>x.key)).toEqual(["a","c","d"]);
 expect(filterMapStations(fixtures,"andere","alle",now).map(x=>x.key)).toEqual(["b"]);
});
it("wertet gemeldeten Beobachtungszeitpunkt aus, ohne 'online' abzuleiten",()=>{
 expect(filterMapStations(fixtures,"alle","24h",now).map(x=>x.key)).toEqual(["a"]);
 expect(filterMapStations(fixtures,"alle","7d",now).map(x=>x.key)).toEqual(["a","b"]);
 expect(filterMapStations(fixtures,"alle","unbekannt",now).map(x=>x.key)).toEqual(["c","d"]);
});

it("filtert tatsächliche Kontaktquellen mit Stationstyp und Beobachtungsfenster",()=>{
 const mixed:Station[]=[
  ...fixtures,
  {...fixtures[0],key:"remote",source:"Manuell importierte Kontaktliste"},
  {...fixtures[1],key:"empty",source:""},
 ];
 expect(knownMapSources(mixed)).toEqual(["Herkunft unbekannt","Lokaler Kontakt","Manuell importierte Kontaktliste"]);
 expect(filterMapStations(mixed,"repeater","24h",now,"Manuell importierte Kontaktliste").map(x=>x.key)).toEqual(["remote"]);
 expect(filterMapStations(mixed,"andere","7d",now,"Herkunft unbekannt").map(x=>x.key)).toEqual(["empty"]);
});
it("verhindert die Anzeige defekter, fehlender und außerhalb des Globus liegender Koordinaten",()=>{
 expect(hasMapLocation(fixtures[2])).toBe(false);
 expect(hasMapLocation({...fixtures[0],lat:NaN})).toBe(false);
 expect(hasMapLocation({...fixtures[0],lat:91})).toBe(false);
 expect(hasMapLocation(fixtures[0])).toBe(true);
});

it("NET-02: beim Wechsel der Node-Quelle bleibt kein verwaister Quellenfilter aktiv",()=>{
 const originally=["Lokaler Kontakt","Manuell importierte Kontaktliste"];
 expect(resolvedMapSource("Manuell importierte Kontaktliste",originally))
   .toBe("Manuell importierte Kontaktliste");
 const next=["Lokaler Kontakt"];
 expect(resolvedMapSource("Manuell importierte Kontaktliste",next)).toBe("alle");
 expect(filterMapStations(fixtures,"alle","alle",now,
   resolvedMapSource("Manuell importierte Kontaktliste",next))).toHaveLength(4);
 expect(resolvedMapSource("alle",[])).toBe("alle");
});
