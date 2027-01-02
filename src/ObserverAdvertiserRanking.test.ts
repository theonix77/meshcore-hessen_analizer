import{expect,it}from "vitest";
import{validateAdvertiserRanking,advertiserCsv}from "./ObserverAdvertiserRanking";
const row={id:"ab".repeat(32),role:2,flood:12,direct:2,observers:3,regions:2};
const r={source:"admin_observer_metadata" as const,hours:6,sort:"flood" as const,since:"2026-10-28T00:00:00Z",until:"2026-10-28T06:00:00Z",rows:[row],truncated:false};
it("validiert Rangfolge, Identität, Empfangssummen und Tagesrate",()=>{
 expect(validateAdvertiserRanking(r,6,"flood").rows).toHaveLength(1);
 expect(advertiserCsv(r)).toContain('"48.00"');
 expect(()=>validateAdvertiserRanking({...r,rows:[row,row]},6,"flood")).toThrow();
 expect(()=>validateAdvertiserRanking({...r,rows:[{...row,flood:0}]},6,"flood")).toThrow();
 expect(()=>validateAdvertiserRanking({...r,rows:[row,{...row,id:"ac".repeat(32),flood:13}]},6,"flood")).toThrow();
});
