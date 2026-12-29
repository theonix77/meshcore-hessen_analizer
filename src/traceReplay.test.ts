import {expect,it} from "vitest";
import {traceSegments,latestTrace,resolveMapComparison,traceKey} from "./traceReplay";
import type {Test} from "./node";
import type {Station} from "./protocol";
const a="aa".repeat(32),b="bb".repeat(32),c="cc".repeat(32);
const stations:Station[]=[a,b,c].map((key,i)=>({key,name:"R"+i,type:2,lat:50+i/10,lon:8+i/10,seen:1,source:"Lokaler Kontakt",provenance:"local"}));
const t:Test={id:"7",at:"2026-12-29T08:00:00Z",route:[a,b,c],firmware:"test",status:"Antwort empfangen",source:"Lokaler Companion",provenance:"local",hashWidth:1,detail:"",reply:{tag:7,auth:0,flags:0,hashes:["aa","bb","cc","bb","aa"],snrs:[1,2,3,4,5],lastSnr:1}};
it("rekonstruiert nur benachbarte, eindeutige Abschnitte einer bestätigten Antwort",()=>{
 const r=traceSegments(t,stations,stations);
 expect(r.map(x=>[x.index,x.fromName,x.toName])).toEqual([[1,"R0","R1"],[2,"R1","R2"],[3,"R2","R1"],[4,"R1","R0"]]);
 expect(traceSegments(t,stations,[stations[0],stations[2]])).toEqual([]);
});
it("weist Import und Hashkollision zurück",()=>{
 expect(traceSegments({...t,provenance:"imported"},stations,stations)).toEqual([]);
 const ambiguous=[...stations,{...stations[0],key:"aa"+"dd".repeat(31)}];
 expect(traceSegments(t,ambiguous,stations)).toEqual([]);
});
it("verfolgt nur die neueste tatsächlich gültige Antwort",()=>{
 const newer={...t,id:"8",reply:{...t.reply!,tag:8},replyAt:"2026-12-29T09:00:00Z"};
 expect(latestTrace([t,newer,{...newer,status:"Timeout",replyAt:"2026-12-29T10:00:00Z"}],stations)?.id).toBe("8");
});

it("beschränkt den expliziten Kartenvergleich auf drei eindeutige lokale Antworten",()=>{
 const replies=[7,8,9,10].map(tag=>({...t,id:String(tag),reply:{...t.reply!,tag}}));
 const imported={...replies[3],id:"11",provenance:"imported" as const,reply:{...t.reply!,tag:11}};
 const keys=[traceKey(imported),traceKey(replies[1]),traceKey(replies[1]),traceKey(replies[0]),traceKey(replies[2]),traceKey(replies[3])];
 expect(resolveMapComparison([...replies,imported],stations,keys).map(x=>x.id)).toEqual(["8","7","9"]);
 expect(resolveMapComparison([replies[0],replies[0]],stations,[traceKey(replies[0])])).toEqual([]);
});
