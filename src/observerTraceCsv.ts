import{csvField}from"./storage";
export type ObserverTraceReceipt={id:string;observer_id:string;region:string;received_at:string;packet_fingerprint:string;hash_size?:number;hop_count?:number;path_hashes:string[];forwarded_snr_db?:number[];rssi?:number;snr?:number};
export function observerTraceCsv(tag:number,rows:ObserverTraceReceipt[]){
 const table:(string|number)[][]=[["trace_tag","observation_id","received_at","observer","region","fingerprint","hash_size","requested_hop_count","requested_path_hashes","forwarded_snr_db","observer_rssi","observer_snr"]];
 for(const row of rows)table.push([tag,row.id,row.received_at,row.observer_id,row.region,row.packet_fingerprint,row.hash_size??"",row.hop_count??"",row.path_hashes.join(" "),row.forwarded_snr_db===undefined?"":JSON.stringify(row.forwarded_snr_db),row.rssi??"",row.snr??""]);
 return table.map(row=>row.map(value=>csvField(String(value))).join(";")).join("\r\n");
}
