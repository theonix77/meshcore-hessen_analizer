import { expect, it } from "vitest";
import { filterMapStations } from "./mapFilters";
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
 expect(filterMapStations(fixtures,"alle","unbekannt",now).map(x=>x.key)).toEqual(["c"]);
});
