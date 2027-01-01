import {csvField} from "./storage";

export type PathRelation="same"|"anchor-prefix"|"candidate-prefix"|"different"|"incomparable";
export type PathEvidence={relation:PathRelation;sharedPrefixHops:number;description:string};

/** Hashes are not verified node identities. All comparisons here are
 * syntactic evidence of publicly reported hash sequences, not RF links. */
export function compareObservedPaths(anchor:readonly string[],candidate:readonly string[]):PathEvidence{
 const valid=(path:readonly string[])=>path.length>0&&path.length<=63&&
  path.every(x=>/^(?:[a-fA-F0-9]{2}|[a-fA-F0-9]{4}|[a-fA-F0-9]{6})$/.test(x)&&x.length===path[0].length);
 if(!valid(anchor)||!valid(candidate)||anchor[0].length!==candidate[0].length)
  return {relation:"incomparable",sharedPrefixHops:0,description:"Keine vergleichbare öffentliche Hashfolge gleicher Breite"};
 let shared=0;
 for(;shared<Math.min(anchor.length,candidate.length);shared++)
  if(anchor[shared].toLowerCase()!==candidate[shared].toLowerCase())break;
 if(shared===anchor.length&&shared===candidate.length)
  return {relation:"same",sharedPrefixHops:shared,description:"Gleiche beobachtete Hashfolge"};
 if(shared===anchor.length)
  return {relation:"anchor-prefix",sharedPrefixHops:shared,description:"Ankerfolge ist Präfix des Kandidaten"};
 if(shared===candidate.length)
  return {relation:"candidate-prefix",sharedPrefixHops:shared,description:"Kandidatenfolge ist Präfix des Ankers"};
 return {relation:"different",sharedPrefixHops:shared,description:"Abweichende beobachtete Hashfolgen"};
}

export type ExportablePathCandidate={
 id:string;observer_id:string;received_at:string;offset_ms:number;exact_frame:boolean;path_hashes:string[];
};
export function observedPathCandidateCsv(anchor:readonly string[],rows:readonly ExportablePathCandidate[],traceTarget=false):string{
 const header=traceTarget?"observer;received_at;offset_ms;exact_frame;requested_trace_target_path;target_relation;shared_target_prefix_positions;receipt_id":"observer;received_at;offset_ms;exact_frame;public_path;path_relation;shared_prefix_hops;receipt_id";
 return [header,...rows.map(row=>{
  const comparison=compareObservedPaths(anchor,row.path_hashes);
  return [
   row.observer_id,row.received_at,String(row.offset_ms),row.exact_frame?"yes":"no",
   row.path_hashes.join(" → "),traceTarget?comparison.description.replace("beobachtete","angeforderte"):comparison.description,String(comparison.sharedPrefixHops),row.id,
  ].map(csvField).join(";");
 })].join("\r\n");
}
