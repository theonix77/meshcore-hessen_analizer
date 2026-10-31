import{csvField}from"./storage";
export type NodeReachRegion={region:string;observers:number;observations:number;first_seen:string;last_seen:string;average_rssi?:number;average_snr?:number};
export type NodePerspective={observer_id:string;region:string;count:number;last_seen:string;average_rssi?:number;average_snr?:number};
export type NodePath={path:string[];observations:number;last_seen:string;hop:number;ambiguous:boolean};
export type NodePacketEvidence={id:string;observer_id:string;received_at:string;packet_fingerprint:string;route_type?:number;rssi?:number;snr?:number};
type Detail={id:string;prefix:string;reach_regions:NodeReachRegion[];observer_perspectives:NodePerspective[];recent_packets:NodePacketEvidence[];paths:NodePath[]};
export function observerNodeCsv(detail:Detail){const rows:(string|number|boolean)[][]=[["record_type","node","region_or_observer","path_or_fingerprint","observations","observers_hop_or_route","first_seen","last_seen","avg_rssi","avg_snr","ambiguous","receipt_id"]];
 for(const x of detail.reach_regions)rows.push(["reach_region",detail.id,x.region,"",x.observations,x.observers,x.first_seen,x.last_seen,x.average_rssi??"",x.average_snr??"",false,""]);
 for(const x of detail.observer_perspectives)rows.push(["observer_perspective",detail.id,x.observer_id,"",x.count,"","",x.last_seen,x.average_rssi??"",x.average_snr??"",false,""]);
 for(const x of detail.recent_packets)rows.push(["packet_evidence",detail.id,x.observer_id,x.packet_fingerprint,1,x.route_type??"","",x.received_at,x.rssi??"",x.snr??"",false,x.id]);
 for(const x of detail.paths)rows.push(["path",detail.id,"",x.path.join(">"),x.observations,x.hop,"",x.last_seen,"","",x.ambiguous,""]);
 return rows.map(row=>row.map(value=>csvField(String(value))).join(";")).join("\r\n")}
