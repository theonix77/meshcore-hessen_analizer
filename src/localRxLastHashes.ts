import type {LocalEvent} from "./node";
import type {Station} from "./protocol";
import {publicPacketMetadata} from "./privacy";
import {csvField} from "./storage";

export type LastHashObservation={
 hash:string;
 width:number;
 receptions:number;
 lastReceivedAt:string;
 candidates:string[];
 assignment:"unknown"|"ambiguous"|"local-prefix-candidate";
};

/** RX-LOG-only, local, bounded lookback. The last on-air path hash is
 * NOT an authenticated transmitter, direct radio link, or delivery proof. */
export function localRxLastHashes(
 events:readonly LocalEvent[],stations:readonly Pick<Station,"key"|"name">[],
 now=Date.now(),lookbackMs=60*60*1000,
):LastHashObservation[]{
 const summary=new Map<string,LastHashObservation>();
 if(!Number.isFinite(now)||!Number.isFinite(lookbackMs)||lookbackMs<=0)return [];
 for(const e of events){
  if(e.type!=="Empfang"||e.source!=="Lokaler Companion"||
    e.provenance!=="local"||e.timeBasis!=="browser-receipt")continue;
  const received=Date.parse(e.at);
  if(!Number.isFinite(received)||received>now||received<now-lookbackMs)continue;
  const packet=publicPacketMetadata(e.packet);
  if(!packet||packet.hashes.length===0)continue;
  const hash=packet.hashes[packet.hashes.length-1];
  const key=String(packet.width)+":"+hash;
  const previous=summary.get(key);
  if(previous){
   previous.receptions++;
   if(Date.parse(previous.lastReceivedAt)<received)previous.lastReceivedAt=e.at;
  }else{
   const matched=stations.filter(s=>/^[0-9a-f]{64}$/i.test(s.key)&&s.key.toLowerCase().startsWith(hash));
   const names=matched.map(s=>s.name||s.key.slice(0,12)).sort();
   summary.set(key,{
    hash,width:packet.width,receptions:1,lastReceivedAt:e.at,candidates:names,
    assignment:matched.length===0?"unknown":matched.length===1?"local-prefix-candidate":"ambiguous",
   });
  }
 }
 return [...summary.values()].sort((a,b)=>b.receptions-a.receptions||
  b.lastReceivedAt.localeCompare(a.lastReceivedAt)||a.hash.localeCompare(b.hash));
}


export function localRxLastHashesCsv(rows:readonly LastHashObservation[]):string{
 return ["hash;width_bytes;receptions;last_received_at;assignment;candidates",
  ...rows.map(row=>[row.hash,row.width,row.receptions,row.lastReceivedAt,row.assignment,row.candidates.join(" | ")].map(value=>csvField(String(value))).join(";"))
 ].join("\r\n");
}

export function visibleLocalRxLastHashes(rows:readonly LastHashObservation[],limit=50):LastHashObservation[]{
 if(!Number.isSafeInteger(limit)||limit<1)return[];
 return rows.slice(0,Math.min(limit,50));
}
