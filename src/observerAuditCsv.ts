import{csvField}from"./storage";

export type AuditPathProfile={hash_size?:number;hop_count?:number;packet_type?:number;route_type?:number;count:number;observers:number};
export type AuditRepeatCandidate={observer_id:string;packet_fingerprint:string;first_seen:string;last_seen:string;receipts:number;average_rssi?:number;average_snr?:number};
export type AuditScopeProfile={scope_state:string;transport_code1?:string;route_type:number;count:number;observers:number;average_rssi?:number;average_snr?:number};
type Audit={path_profiles:AuditPathProfile[];repeat_candidates:AuditRepeatCandidate[];scope_profiles:AuditScopeProfile[]};
export function observerAuditCsv(audit:Audit){
 const header=["record_type","observer","fingerprint","first_seen","last_seen","receipts","hash_size","hop_count","packet_type","route_type","scope_state","transport_code","count","observers","avg_rssi","avg_snr"];
 const rows:(string|number)[][]=[header];
 for(const x of audit.path_profiles)rows.push(["path_profile","","","","","",x.hash_size??"",x.hop_count??"",x.packet_type??"",x.route_type??"","","",x.count,x.observers,"",""]);
 for(const x of audit.repeat_candidates)rows.push(["repeat_candidate",x.observer_id,x.packet_fingerprint,x.first_seen,x.last_seen,x.receipts,"","","","","","","","","",x.average_rssi??"",x.average_snr??""]);
 for(const x of audit.scope_profiles)rows.push(["scope_profile","","","","","","","","",x.route_type,x.scope_state,x.transport_code1??"",x.count,x.observers,x.average_rssi??"",x.average_snr??""]);
 return rows.map(row=>row.map(value=>csvField(String(value))).join(";")).join("\r\n");
}
