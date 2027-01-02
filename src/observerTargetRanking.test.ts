import {expect,it} from "vitest";
import {rankActivityTargets} from "./observerTargetRanking";
it("markiert nur valide, eindeutige und höchstens zehn tatsächlich geladene Aktivitätskandidaten",()=>{
 const a={observer_id:"A",observations:3,last_seen:"2026-12-30T12:00:00Z"};
 const b={...a,observer_id:"B",last_seen:"2026-12-30T13:00:00Z"};
 const c={...a,observer_id:"C",observations:10};
 expect(rankActivityTargets([a,b,c,a,{...a,observer_id:"D",observations:0},{...a,observer_id:"E",last_seen:"ungültig"}])).toEqual(["C","B","A"]);
 expect(rankActivityTargets(Array.from({length:15},(_,i)=>({...a,observer_id:String(i),observations:i+1})),99)).toHaveLength(10);
 expect(rankActivityTargets([a,b,c],1)).toEqual(["C"]);
 expect(rankActivityTargets([])).toEqual([]);
});
