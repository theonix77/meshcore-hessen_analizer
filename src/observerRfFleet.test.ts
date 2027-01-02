import {expect,it} from "vitest";
import {parseRfSamples,rfFleet} from "./observerRfFleet";
const now=Date.parse("2026-12-29T10:00:00Z");
const base={observer_id:"A",source:"Freigegebener TX-Zähler",start:"2026-12-29T08:00:00Z",end:"2026-12-29T09:00:00Z",frequency_mhz:869.618,bandwidth_khz:62.5,sf:8,cr:8};
it("trennt unbekannte TX-Zeit von Null und real gemessener Zeit",()=>{
 const r=parseRfSamples(JSON.stringify([base,{...base,observer_id:"B",tx_airtime_ms:0},{...base,observer_id:"C",tx_airtime_ms:36000}]),now);
 expect(rfFleet(r,["A","B","C"]).map(r=>r.tx_percent)).toEqual([null,0,1]);
 expect(rfFleet(r,["a","C"]).map(r=>r.observer_id)).toEqual(["C"]);
});
it("verweigert ungültige Parameter, Zeiträume und doppelte Zuordnungen",()=>{
 for(const r of [[base,base],[{...base,sf:13}],[{...base,cr:4}],[{...base,tx_airtime_ms:3600001}],[{...base,tx_airtime_ms:-1}],[{...base,end:base.start}],[{...base,end:"2026-12-29T11:00:00Z"}],[{...base,start:"2026-02-31T08:00:00Z"}],[{...base,channel_secret:"extra"}]]){
  expect(()=>parseRfSamples(JSON.stringify(r),now)).toThrow();
 }
});
