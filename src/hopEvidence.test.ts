import { expect,it } from "vitest";
import { hopEvidence } from "./hopEvidence";
import type {Station} from "./protocol";
import type {Test} from "./node";
const a="a1"+"11".repeat(31),b="b2"+"22".repeat(31),c="a1"+"ff".repeat(31);
const stations:Station[]=[
 {key:a,name:"Repeater A",type:2,seen:0,source:"Lokaler Kontakt"},
 {key:b,name:"Repeater B",type:2,seen:0,source:"Lokaler Kontakt"},
];
function verified():Test {return {
 id:"1",at:"2026-10-21T08:00:00Z",route:[a,b],hashWidth:1,
 status:"Antwort empfangen",source:"Lokaler Companion",provenance:"local",
 detail:"Passende Antwort",firmware:"v1.14.2",
 reply:{tag:1,auth:0,flags:0,hashes:["a1","b2","a1"],snrs:[-7,-9,-6],lastSnr:-8}
};}
it("HOP-07: zwei ungemessene Abschnitte sind ausdrücklich geplant",()=>{
 expect(hopEvidence([a,b],stations,[],1).map(x=>x.status)).toEqual(["geplant","geplant"]);
});
it("HOP-07: eine richtige historische lokale Antwort bestätigt nicht den aktuellen Onlinestatus",()=>{
 const x=hopEvidence([a,b],stations,[verified()],1);
 expect(x.map(h=>h.status)).toEqual(["historisch-bestaetigt","historisch-bestaetigt"]);
 expect(x[0].description).toContain("kein aktueller Online-Beleg");
});
it("HOP-07: Import oder ACK statt Funkantwort bestätigen keinen Abschnitt",()=>{
 const imported=verified();imported.provenance="imported";
 expect(hopEvidence([a,b],stations,[imported],1).every(x=>x.status==="geplant")).toBe(true);
 const ack=verified();ack.status="An Gerät übergeben";ack.reply=undefined;
 expect(hopEvidence([a,b],stations,[ack],1).every(x=>x.status==="geplant")).toBe(true);
});
it("HOP-07: Kollisionen verhindern die eindeutige Stationsbestätigung",()=>{
 const x=hopEvidence([a,b],[...stations,{key:c,name:"Repeater C",type:2,seen:0,source:"Lokaler Kontakt"}],[verified()],1);
 expect(x[0].status).toBe("mehrdeutig");
 expect(x[1].status).toBe("geplant");
});
it("HOP-07: Reply einer anderen oder fehlerhaften Route wird nicht als Beleg genutzt",()=>{
 const invalid=verified();invalid.reply!.hashes[1]="ff";
 expect(hopEvidence([a,b],stations,[invalid],1).every(x=>x.status==="geplant")).toBe(true);
 const other=verified();other.route=[b,a];
 expect(hopEvidence([a,b],stations,[other],1).every(x=>x.status==="geplant")).toBe(true);
});

it("HOP-07: Trace-Tag oder Formatflag dürfen nicht zu falscher Bestätigung führen",()=>{
 const wrongTag=verified();wrongTag.reply!.tag=2;
 expect(hopEvidence([a,b],stations,[wrongTag],1).every(x=>x.status==="geplant")).toBe(true);
 const wrongFlags=verified();wrongFlags.reply!.flags=1;
 expect(hopEvidence([a,b],stations,[wrongFlags],1).every(x=>x.status==="geplant")).toBe(true);
});

it("HOP-07: ein leerer Pfad, falscher Typ oder fehlerhafte SNR-Reihe bestätigt nichts",async()=>{
 const {validatedLocalTrace}=await import("./hopEvidence");
 const empty=verified();empty.route=[];
 expect(validatedLocalTrace(empty,stations)).toBe(false);
 const short=verified();short.reply!.snrs=[-7];
 expect(validatedLocalTrace(short,stations)).toBe(false);
 expect(validatedLocalTrace(verified(),stations.map(s=>({...s,type:1})))).toBe(false);
 expect(validatedLocalTrace(verified(),stations)).toBe(true);
});

it("HOP-07: ein historischer 1-Byte-Trace bestätigt keinen neuen 2-Byte-Testplan",()=>{
 const oldTrace=verified(); // lokal bestätigte Route mit 1-Byte-Hashes
 expect(hopEvidence([a,b],stations,[oldTrace],1).map(x=>x.status))
  .toEqual(["historisch-bestaetigt","historisch-bestaetigt"]);
 const selectedTwoBytes=hopEvidence([a,b],stations,[oldTrace],2);
 expect(selectedTwoBytes.map(x=>x.status)).toEqual(["geplant","geplant"]);
 expect(selectedTwoBytes.every(x=>x.description.includes("keine passende bestätigte"))).toBe(true);
});

it("HOP-07: unkodierbare Dezimal-SNR belegt keinen historischen Hop",async()=>{
 const {validatedLocalTrace}=await import("./hopEvidence");
 const bad=verified();
 bad.reply!.snrs[0]=-7.1;
 expect(validatedLocalTrace(bad,stations)).toBe(false);
 expect(hopEvidence([a,b],stations,[bad],1).every(x=>x.status==="geplant")).toBe(true);
 bad.reply!.snrs[0]=-7.25;
 bad.reply!.lastSnr=-8.1;
 expect(validatedLocalTrace(bad,stations)).toBe(false);
 bad.reply!.lastSnr=-8.25;
 expect(validatedLocalTrace(bad,stations)).toBe(true);
});
it("HOP-07: doppelte Repeater in historischen Routen sind kein Funknachweis",async()=>{
 const {validatedLocalTrace}=await import("./hopEvidence");
 const malformed=verified();
 malformed.route=[a,a];
 malformed.reply!.hashes=["a1","a1","a1"];
 expect(validatedLocalTrace(malformed,stations)).toBe(false);
 expect(hopEvidence([a,a],stations,[malformed],1).every(x=>x.status==="geplant")).toBe(true);
});
