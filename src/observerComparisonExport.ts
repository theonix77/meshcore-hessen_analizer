import {csvField} from "./storage";

export type ObserverComparisonSummary={
 source:string;mode?:"frame"|"content";observer_a:string;observer_b:string;
 window_hours:number;since:string;until:string;total_packets:number;
 only_a:number;both:number;only_b:number;evidence:string;shared_latest_observation_id?:string;
};

/** Use an explicit data whitelist for both exports: never serialize an
 * untrusted API response directly, even from the protected admin endpoint. */
export function exportObserverComparison(data:ObserverComparisonSummary){
 return {
  source:data.source,
  mode:data.mode??"frame",
  observer_a:data.observer_a,
  observer_b:data.observer_b,
  window_hours:data.window_hours,
  since:data.since,
  until:data.until,
  total_packets:data.total_packets,
  only_a:data.only_a,
  both:data.both,
  only_b:data.only_b,
  evidence:data.evidence,
  shared_latest_observation_id:data.shared_latest_observation_id??""
 };
}
export function observerComparisonCsv(data:ObserverComparisonSummary):string{
 const record=exportObserverComparison(data);
 return [
  "field;value",
  ...Object.entries(record).map(([key,value])=>[key,String(value)].map(csvField).join(";"))
 ].join("\r\n");
}
export function observerComparisonJson(data:ObserverComparisonSummary):string{
 return JSON.stringify(exportObserverComparison(data),null,2);
}
