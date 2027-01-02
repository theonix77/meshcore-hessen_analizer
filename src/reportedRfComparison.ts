import type {RfResult} from "./observerRfFleet";

export type RFStatus={
 observer_id:string;region:string;broker_source:string;reported_at:string;
 profile:{frequency_mhz:number;bandwidth_khz:number;sf:number;cr:number};
 uptime_secs?:number;tx_air_secs?:number;interval_seconds?:number;tx_delta_seconds?:number;tx_percent?:number;interval_start?:string;
 rolling_start?:string;rolling_seconds?:number;rolling_tx_seconds?:number;rolling_tx_percent?:number;
};
const finite=(x:unknown,min:number,max:number):x is number=>typeof x==="number"&&Number.isFinite(x)&&x>=min&&x<=max;

/** Transform protected reported intervals into the existing geographic comparison.
 * Multiple source/region identities for the same Observer are deliberately
 * excluded, never merged or chosen by newest row. */
export function reportedRfComparison(rows:readonly RFStatus[]):{rows:RfResult[];excluded:number}{
 const counts=new Map<string,number>();
 for(const r of rows)counts.set(r.observer_id,(counts.get(r.observer_id)??0)+1);
 const result:RfResult[]=[];
 for(const r of rows){
  const p=r.profile;const start=Date.parse(r.interval_start??""),end=Date.parse(r.reported_at);
  const duration=end-start;
  if(counts.get(r.observer_id)!==1||!r.observer_id||!r.broker_source||!r.region||!p||
   !finite(p.frequency_mhz,100,1000)||!finite(p.bandwidth_khz,7.8,500)||!finite(p.sf,5,12)||!Number.isInteger(p.sf)||!finite(p.cr,5,8)||!Number.isInteger(p.cr)||
   !finite(duration,5000,3600000)||!finite(r.interval_seconds,1,3600)||!finite(r.tx_delta_seconds,0,r.interval_seconds)||Math.abs(duration/1000-r.interval_seconds)>Math.max(5,duration/1000*.05))continue;
  result.push({observer_id:r.observer_id,source:"MQTT-Selbstbericht: "+r.region+" / "+r.broker_source,start:new Date(start).toISOString(),end:new Date(end).toISOString(),
   ...p,duration_ms:duration,tx_airtime_ms:r.tx_delta_seconds*1000,tx_percent:r.tx_delta_seconds/r.interval_seconds*100,
   preset:[p.frequency_mhz,p.bandwidth_khz,p.sf,p.cr].join("/")});
 }
 return {rows:result.sort((a,b)=>a.observer_id.localeCompare(b.observer_id,"de")),excluded:rows.length-result.length};
}
