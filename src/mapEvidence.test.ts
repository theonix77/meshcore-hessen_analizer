import {expect,it} from "vitest";
import {confirmedStationTraces,mapStationDetails} from "./mapEvidence";
import type {Station} from "./protocol";
import type {Test} from "./node";
const now=Date.UTC(2026,9,20,12);
const a:Station={key:"aabb"+"0".repeat(60),name:"Gleicher Name",type:2,source:"Lokaler Kontakt",seen:(now-1000)/1000,lat:50.5,lon:8.5};
const b:Station={key:"aabb"+"f".repeat(60),name:"Gleicher Name",type:2,source:"Lokaler Kontakt",seen:0};
const c:Station={key:"ccdd"+"1".repeat(60),name:"C",type:1,source:"Andere Quelle",seen:(now+60000)/1000,lat:999,lon:8};
const t=(hashes:string[],source="Lokaler Companion",status="Antwort empfangen"):Test=>({
 id:"1",at:new Date(now-2000).toISOString(),route:[a.key],status,firmware:"test",
 hashWidth:1,source,detail:"",reply:{tag:1,auth:0,flags:0,hashes,snrs:hashes.map(()=>-8),lastSnr:-4}
});
it("zeigt fehlende Koordinaten und zukünftige Zeitstempel niemals als aktuelle Kontakte",()=>{
 expect(mapStationDetails(b,[a,b],[],now).latitude).toBe("Keine Koordinate");
 expect(mapStationDetails(c,[a,b,c],[],now).lastSeen).toContain("Unbekannt");
});
it("verwechselt gleichnamige Stationen und kollidierende Hashpräfixe nicht",()=>{
 const ev=mapStationDetails(a,[a,b],[t(["aa"])],now);
 expect(ev.confirmedCount).toBe(0);
 expect(ev.ambiguousHashes).toBe(true);
 expect(mapStationDetails(b,[a,b],[t(["aa"])],now).key).toBe(b.key);
});
it("bestätigt nur vollständige lokale Traces und niemals zufällige Fremd-Hashes",()=>{
 const d:Station={key:"dd"+"9".repeat(62),name:"D",type:2,source:"Lokaler Kontakt",seen:0};
 const arr=[a,b,c,d],ok={...t(["dd"]),route:[d.key]};
 expect(confirmedStationTraces(d,arr,[ok])).toHaveLength(1);
 expect(confirmedStationTraces(c,arr,[t(["ccdd"])] )).toHaveLength(0);
 expect(confirmedStationTraces(d,arr,[{...ok,source:"Lokaler Import (nicht live verifiziert)"}])).toHaveLength(0);
 expect(confirmedStationTraces(d,arr,[{...ok,status:"An Gerät übergeben"}])).toHaveLength(0);
 expect(confirmedStationTraces(d,arr,[{...ok,reply:{...ok.reply!,tag:2}}])).toHaveLength(0);
 expect(confirmedStationTraces(d,arr,[{...ok,reply:{...ok.reply!,flags:1}}])).toHaveLength(0);
 expect(confirmedStationTraces(d,arr,[{...ok,reply:{...ok.reply!,hashes:["ff"]}}])).toHaveLength(0);
 expect(confirmedStationTraces(d,arr,[{...ok,route:[a.key]}])).toHaveLength(0);
});

it("NET-03: gefälschte, importierte und fehlerhafte Trace-Hashes erzeugen keine bestätigte Hashkollision",()=>{
 const valid=t(["aa"]);
 expect(mapStationDetails(a,[a,b],[valid],now).ambiguousHashes).toBe(true);
 const imported={...valid,source:"Lokaler Import (nicht live verifiziert)"};
 expect(mapStationDetails(a,[a,b],[imported],now).ambiguousHashes).toBe(false);
 const invalidPath={...valid,reply:{...valid.reply!,hashes:["ff"]}};
 expect(mapStationDetails(a,[a,b],[invalidPath],now).ambiguousHashes).toBe(false);
 const untrusted={...valid,reply:{...valid.reply!,tag:42}};
 expect(mapStationDetails(a,[a,b],[untrusted],now).ambiguousHashes).toBe(false);
});
