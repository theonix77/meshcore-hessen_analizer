import type {LocalEvent} from "./node";
import type {Station} from "./protocol";
import {publicEventMetadata} from "./privacy";
import {csvField} from "./storage";

export type SignalSummary={count:number;min:number;max:number;mean:number};
export type LastHashObservation={
 hash:string;
 width:number;
 receptions:number;
 lastReceivedAt:string;
 candidates:string[];
 assignment:"unknown"|"ambiguous"|"local-prefix-candidate";
 snr?:SignalSummary;
 rssi?:SignalSummary;
};

export type RxHashReceipt={
 hash:string;width:number;at:string;type:number;version:number;
 route:string;hopCount:number;snr?:number;rssi?:number;
};
export type RxHashFilters={
 query:string;width:number;assignment:"all"|LastHashObservation["assignment"];
 order:"count"|"recent"|"snr"|"rssi";
};
export const defaultRxHashFilters:RxHashFilters={query:"",width:0,assignment:"all",order:"count"};

/** RX-LOG-only. A last public path hash is NOT an authenticated transmitter,
 * direct radio link, or delivery proof. Imported/demo/trace events never qualify.
 * Reuse the public metadata allowlist, including the actual signed-byte RX
 * ranges; do not retain raw frames, event details, contact keys, or payloads. */
export function localRxHashReceipts(
 events:readonly LocalEvent[],now=Date.now(),lookbackMs=60*60*1000,
):RxHashReceipt[]{
 if(!Number.isFinite(now)||!Number.isFinite(lookbackMs)||lookbackMs<=0)return [];
 const receipts:RxHashReceipt[]=[];
 for(const e of events){
  if(e.type!=="Empfang"||e.source!=="Lokaler Companion"||
    e.provenance!=="local"||e.timeBasis!=="browser-receipt")continue;
  const received=Date.parse(e.at);
  if(!Number.isFinite(received)||received<0||received>now||received<now-lookbackMs)continue;
  const safe=publicEventMetadata(e),packet=safe.packet;
  if(!packet||(packet.type===9&&packet.version===1)||packet.hashes.length===0)continue;
  receipts.push({hash:packet.hashes[packet.hashes.length-1],width:packet.width,
   at:new Date(received).toISOString(),type:packet.type,version:packet.version,
   route:packet.route,hopCount:packet.hashes.length,
   ...(safe.snr===undefined?{}:{snr:safe.snr}),
   ...(safe.rssi===undefined?{}:{rssi:safe.rssi})});
 }
 return receipts.sort((a,b)=>b.at.localeCompare(a.at));
}
function summarize(values:number[]):SignalSummary|undefined{
 if(!values.length)return undefined;
 return {count:values.length,min:Math.min(...values),max:Math.max(...values),
  mean:values.reduce((sum,n)=>sum+n,0)/values.length};
}
export function localRxHashKey(row:Pick<LastHashObservation,"width"|"hash">):string{
 return row.width+":"+row.hash;
}
/** Separate groups by hash width as well as value; a one-byte candidate is not
 * an identity. Distinct full local keys with same prefix remain ambiguous. */
export function summarizeLocalRxHashes(
 receipts:readonly RxHashReceipt[],stations:readonly Pick<Station,"key"|"name">[],
):LastHashObservation[]{
 const summary=new Map<string,{row:LastHashObservation;snr:number[];rssi:number[]}>();
 // Index each of the permitted public prefix widths once. This keeps the
 // analysis bounded even at the 5,000-contact / 1,000-event UI limits.
 const index=new Map<string,Map<string,string>>();
 for(const station of stations){
  const full=station.key.toLowerCase();
  if(!/^[0-9a-f]{64}$/.test(full))continue;
  for(const width of [1,2,3]){
   const key=localRxHashKey({width,hash:full.slice(0,width*2)});
   let names=index.get(key);
   if(!names){names=new Map();index.set(key,names);}
   names.set(full,station.name||full.slice(0,12));
  }
 }
 for(const receipt of receipts){
  const key=localRxHashKey(receipt);
  let group=summary.get(key);
  if(!group){
   const matched=index.get(key);
   const names=matched?[...matched.values()].sort():[];
   group={row:{hash:receipt.hash,width:receipt.width,receptions:0,lastReceivedAt:receipt.at,
    candidates:names,assignment:!matched?.size?"unknown":matched.size===1?"local-prefix-candidate":"ambiguous"},
    snr:[],rssi:[]};
   summary.set(key,group);
  }
  group.row.receptions++;
  if(receipt.at>group.row.lastReceivedAt)group.row.lastReceivedAt=receipt.at;
  if(receipt.snr!==undefined)group.snr.push(receipt.snr);
  if(receipt.rssi!==undefined)group.rssi.push(receipt.rssi);
 }
 return [...summary.values()].map(({row,snr,rssi})=>({...row,snr:summarize(snr),rssi:summarize(rssi)}))
  .sort(compareCount);
}
function compareCount(a:LastHashObservation,b:LastHashObservation):number{
 return b.receptions-a.receptions||b.lastReceivedAt.localeCompare(a.lastReceivedAt)||
  a.width-b.width||a.hash.localeCompare(b.hash);
}
export function localRxLastHashes(
 events:readonly LocalEvent[],stations:readonly Pick<Station,"key"|"name">[],
 now=Date.now(),lookbackMs=60*60*1000,
):LastHashObservation[]{
 return summarizeLocalRxHashes(localRxHashReceipts(events,now,lookbackMs),stations);
}
export function filterLocalRxHashes(rows:readonly LastHashObservation[],filters:RxHashFilters):LastHashObservation[]{
 const query=filters.query.trim().toLocaleLowerCase("de-DE");
 return rows.filter(row=>(!filters.width||row.width===filters.width)&&
  (filters.assignment==="all"||row.assignment===filters.assignment)&&
  (!query||[row.hash,...row.candidates].some(value=>value.toLocaleLowerCase("de-DE").includes(query))))
 .sort((a,b)=>{
  if(filters.order==="recent")return b.lastReceivedAt.localeCompare(a.lastReceivedAt)||compareCount(a,b);
  if(filters.order==="snr"||filters.order==="rssi"){
   const av=a[filters.order]?.mean,bv=b[filters.order]?.mean;
   if(av===undefined&&bv!==undefined)return 1;
   if(bv===undefined&&av!==undefined)return -1;
   if(av!==undefined&&bv!==undefined&&av!==bv)return bv-av;
  }
  return compareCount(a,b);
 });
}
export function visibleLocalRxLastHashes(rows:readonly LastHashObservation[],limit=50):LastHashObservation[]{
 if(!Number.isSafeInteger(limit)||limit<1)return[];
 return rows.slice(0,Math.min(limit,50));
}
export function visibleRxHashReceipts(receipts:readonly RxHashReceipt[],key:string):RxHashReceipt[]{
 return receipts.filter(row=>localRxHashKey(row)===key).slice(0,100);
}
const signalFields=(s?:SignalSummary)=>s?[s.count,s.min,s.max,Number(s.mean.toFixed(2))]:[0,"","",""];
export function localRxLastHashesCsv(rows:readonly LastHashObservation[]):string{
 return ["hash;width_bytes;receptions;last_received_at;assignment;candidates;snr_samples;snr_min_db;snr_max_db;snr_mean_db;rssi_samples;rssi_min_dbm;rssi_max_dbm;rssi_mean_dbm",
  ...rows.map(row=>[row.hash,row.width,row.receptions,row.lastReceivedAt,row.assignment,row.candidates.join(" | "),
   ...signalFields(row.snr),...signalFields(row.rssi)].map(value=>typeof value==="number"?String(value):csvField(String(value))).join(";"))
 ].join("\r\n");
}
/** Aggregate report (not a reimportable raw event recording). Keep numeric
 * values exact in JSON; never spread arbitrary row fields into the export. */
export function localRxLastHashesJson(rows:readonly LastHashObservation[],lookbackMinutes:number,at:string):string{
 return JSON.stringify({version:1,source:"Lokaler Companion – RX-Log",lookbackMinutes,at,
  rows:rows.map(r=>({hash:r.hash,width:r.width,receptions:r.receptions,lastReceivedAt:r.lastReceivedAt,
   assignment:r.assignment,candidates:[...r.candidates],
   snr:r.snr?{count:r.snr.count,min:r.snr.min,max:r.snr.max,mean:r.snr.mean}:null,
   rssi:r.rssi?{count:r.rssi.count,min:r.rssi.min,max:r.rssi.max,mean:r.rssi.mean}:null})),
  limitation:"Letzter Pfad-Hash ist kein Sender-, Funkstrecken- oder Zustellbeweis."},null,2);
}
export function localRxHashReceiptsCsv(rows:readonly RxHashReceipt[]):string{
 return ["hash;width_bytes;received_at;payload_type;payload_version;route;path_hash_count;snr_db;rssi_dbm",
  ...rows.map(r=>[r.hash,r.width,r.at,r.type,r.version,r.route,r.hopCount,r.snr??"",r.rssi??""]
   .map(value=>typeof value==="number"?String(value):csvField(value)).join(";"))].join("\r\n");
}
