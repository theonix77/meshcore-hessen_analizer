import{describe,it,expect}from "vitest";
import{validateObservedRouteSearch,observedRouteSearchCsv}from "./ObserverRouteSearch";
const query={from:"aa",to:"cc",shared:true,regions:"HE,BY",hours:24};
const span={path:["aa","bb","cc"],regions:[{region:"HE",receipts:1},{region:"BY",receipts:1}],receipts:2,last_seen:"2026-12-31T12:00:00Z",latest_receipt:"9007199254740993"};
const result=(spans:unknown[])=>({spans,examined_receipts:2,invalid_candidates:0,receipt_limit_reached:false,result_limit_reached:false});
describe("Gerichtete öffentliche Pfadsuche",()=>{
 it("behält echte geordnete Pfadabschnitte und exakte Dezimalbelege",()=>{
  const parsed=validateObservedRouteSearch(result([{...span,private_message:"secret"}]),query);
  expect(parsed.spans).toEqual([span]);
  const csv=observedRouteSearchCsv(parsed,query);
  expect(csv).toContain("9007199254740993");expect(csv).toContain("aa>bb>cc");expect(csv).not.toContain("secret");
 });
 it("weist rückwärts gerichtete, vermischte und widersprüchlich gruppierte Pfade zurück",()=>{
  for(const invalid of [{...span,path:["cc","bb","aa"]},{...span,path:["aa","bbbb","cc"]},{...span,receipts:3},{...span,regions:[{region:"HE",receipts:2}]},{...span,latest_receipt:"18446744073709551616"}])expect(()=>validateObservedRouteSearch(result([invalid]),query)).toThrow();
 });
});
