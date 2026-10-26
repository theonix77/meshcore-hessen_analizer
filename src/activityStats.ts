import type {LocalEvent,Test} from "./node";
import {eventProvenance,traceEvidence} from "./provenance";
import {structurallyValidTrace} from "./traceComparison";

export function traceCounts(tests:readonly Test[]){
 const counts={confirmed:0,imported:0,unconfirmed:0,unknown:0};
 for(const test of tests){
  switch(traceEvidence(test)){
   case "confirmed":
    if(structurallyValidTrace(test)) counts.confirmed++;
    else counts.unconfirmed++; // A recorded success label alone is insufficient.
    break;
   case "imported":counts.imported++;break;
   case "local-unconfirmed":counts.unconfirmed++;break;
   default:counts.unknown++;
  }
 }
 return counts;
}
const receptionTypes=new Set(["Empfang","Advert","Trace"]);
export function activityStats(events:readonly LocalEvent[],now=Date.now()){
 const start=now-3600_000;
 const imported=events.filter(e=>eventProvenance(e)==="imported");
 const unknown=events.filter(e=>eventProvenance(e)==="unknown");
 const derived=events.filter(e=>eventProvenance(e)==="derived");
 const local=events.filter(e=>{
  const time=Date.parse(e.at);
  return eventProvenance(e)==="local"&&receptionTypes.has(e.type)&&
    Number.isFinite(time)&&time>=start&&time<=now;
 });
 const bins=Array<number>(12).fill(0);
 for(const e of local){
  // The instant at "now" belongs to the final five-minute interval,
  // not to a non-existent thirteenth bar.
  const i=Math.min(11,Math.floor((Date.parse(e.at)-start)/300000));
  if(i>=0)bins[i]++;
 }
 const signals=local.map(e=>e.snr).filter((n):n is number=>n!==undefined&&Number.isFinite(n));
 return {bins,localCount:local.length,importedCount:imported.length,
  unknownCount:unknown.length,derivedCount:derived.length,
  signalCount:signals.length,missingSignals:local.length-signals.length,
  minSnr:signals.length?Math.min(...signals):undefined,
  maxSnr:signals.length?Math.max(...signals):undefined};
}
