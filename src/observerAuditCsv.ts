import{csvField}from"./storage";

export type AuditPathProfile={latest_observation_id:string;hash_size?:number;hop_count?:number;packet_type?:number;route_type?:number;count:number;observers:number};
export type AuditSharedEvidence={packet_fingerprint:string;time_bucket:string;observers:number;receipts:number;latest_observation_id:string};
export type AuditRepeatCandidate={latest_observation_id:string;observer_id:string;packet_fingerprint:string;first_seen:string;last_seen:string;receipts:number;average_rssi?:number;average_snr?:number};
export type AuditTraceProfile={trace_tag:number;first_seen:string;last_seen:string;observations:number;observers:number;path_variants:number;max_hops?:number;average_rssi?:number;average_snr?:number;latest_observation_id:string};
export type AuditScopeProfile={latest_observation_id:string;scope_state:string;transport_code1?:string;route_type?:number;count:number;observers:number;average_rssi?:number;average_snr?:number};
type AuditCatalogLimits={observers?:boolean;packet_types?:boolean;path_profiles?:boolean;observer_packet_profiles?:boolean;scope_profiles?:boolean};
type Audit={path_profiles:AuditPathProfile[];repeat_candidates:AuditRepeatCandidate[];scope_profiles:AuditScopeProfile[];trace_profiles:AuditTraceProfile[];shared_observations?:AuditSharedEvidence[];catalog_limits?:AuditCatalogLimits;repeat_candidates_truncated?:boolean;trace_profiles_truncated?:boolean;shared_observations_truncated?:boolean};
export function observerAuditCsv(audit:Audit){
 const header=["record_type","observer","fingerprint_or_trace_tag","first_seen","last_seen","receipts","hash_size","path_or_trace_target_count","packet_type","route_type","scope_state","transport_code","count","observers","avg_rssi","avg_snr","path_variants","latest_observation_id"];
 const rows:(string|number)[][]=[header];
 // Record the same server-side caps INSIDE the exported artifact; an
 // isolated CSV must never masquerade as an exhaustive data inventory.
 const limitedGroups:[string,boolean|undefined][]=[
  ["path_profiles",audit.catalog_limits?.path_profiles],
  ["scope_profiles",audit.catalog_limits?.scope_profiles],
  ["trace_profiles",audit.trace_profiles_truncated],
  ["repeat_candidates",audit.repeat_candidates_truncated],
  ["shared_observations",audit.shared_observations_truncated],
 ];
 for(const [group,limited]of limitedGroups){
  if(!limited)continue;
  const note:(string|number)[]=Array(18).fill("");
  note[0]="catalog_limit";note[2]=group;note[5]="additional groups not exported";
  note[17]="truncated";
  rows.push(note);
 }
 for(const x of audit.path_profiles)rows.push([x.packet_type===9?"trace_target_profile":"path_profile","","","","","",x.hash_size??"",x.hop_count??"",x.packet_type??"",x.route_type??"","","",x.count,x.observers,"","","",x.latest_observation_id]);
 for(const x of audit.repeat_candidates)rows.push(["repeat_candidate",x.observer_id,x.packet_fingerprint,x.first_seen,x.last_seen,x.receipts,"","","","","","","","",x.average_rssi??"",x.average_snr??"","",x.latest_observation_id]);
 for(const x of audit.shared_observations??[])rows.push(["shared_receipt","",x.packet_fingerprint,x.time_bucket,"",x.receipts,"","","","","","",x.receipts,x.observers,"","","",x.latest_observation_id]);
 for(const x of audit.scope_profiles)rows.push(["scope_profile","","","","","","","","",x.route_type??"",x.scope_state,x.transport_code1??"",x.count,x.observers,x.average_rssi??"",x.average_snr??"","",x.latest_observation_id]);
 for(const x of audit.trace_profiles)rows.push(["trace_profile","",x.trace_tag,x.first_seen,x.last_seen,x.observations,"",x.max_hops??"","","","",x.observations,x.observers,x.average_rssi??"",x.average_snr??"",x.path_variants,x.latest_observation_id]);
 return rows.map(row=>row.map(value=>csvField(String(value))).join(";")).join("\r\n");
}
