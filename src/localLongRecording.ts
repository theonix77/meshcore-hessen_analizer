import type{LocalEvent}from"./node";
import{publicEventMetadata}from"./privacy";
import{importRecording}from"./recordings";
import type{ReplayEntry}from"./PacketHistoryReplay";
export const LONG_VCR_LIMIT=20000;
export const LONG_VCR_BYTES=12_000_000;
type Metadata=ReturnType<typeof publicEventMetadata>;
const FORMAT="meshcore-local-vcr";
export class LocalLongRecording{
 events:Metadata[]=[];
 startedAt?:string;
 endedAt?:string;
 reason?:"manual"|"limit";
 private bytes=0;
 get active(){return !!this.startedAt&&!this.endedAt}
 start(now=new Date()){
  if(this.startedAt)return false;
  this.startedAt=now.toISOString();return true;
 }
 stop(reason:"manual"|"limit"="manual",now=new Date()){
  if(!this.active)return;
  this.endedAt=now.toISOString();this.reason=reason;
 }
 clear(){if(this.active)return false;this.events=[];this.startedAt=undefined;this.endedAt=undefined;this.reason=undefined;this.bytes=0;return true}
 record(event:LocalEvent){
  if(!this.active||event.provenance!=="local"||event.source!=="Lokaler Companion"||event.type==="Import")return;
  const meta=publicEventMetadata(event);
  const bytes=new TextEncoder().encode(JSON.stringify(meta)).length+1;
  if(this.events.length>=LONG_VCR_LIMIT||this.bytes+bytes>LONG_VCR_BYTES-1024){this.stop("limit");return}
  this.events.push(meta);this.bytes+=bytes;
  if(this.events.length>=LONG_VCR_LIMIT)this.stop("limit");
 }
 export(){
  if(!this.startedAt||this.active)throw Error("Aufzeichnung zuerst beenden.");
  return JSON.stringify({format:FORMAT,version:2,started_at:this.startedAt,ended_at:this.endedAt,stop_reason:this.reason,events:this.events});
 }
}
export function localLongReplay(events:readonly Metadata[],imported=false):ReplayEntry[]{
 return events.slice(0,LONG_VCR_LIMIT).flatMap(e=>{
  const time=Date.parse(e.at);if(!Number.isFinite(time)||time<0||time>Date.now())return [];
  const p=e.packet;
  return [{time,kind:p?e.type+" · Pakettyp "+p.type:e.type,origin:imported?"Importierte Langzeitaufzeichnung (nicht live verifiziert)":"Lokale Langzeitaufzeichnung",timeBasis:e.timeBasis==="browser-receipt"?"Browser-Empfang":"Aufzeichnungszeit",route:p?.route,hashes:p?.traceTarget?.hashes??p?.hashes,snr:e.snr,rssi:e.rssi}];
 });
}
export function parseLongRecording(input:string):ReplayEntry[]{
 if(new TextEncoder().encode(input).length>LONG_VCR_BYTES)throw Error("Langzeitdatei überschreitet 12 MB.");
 const data=JSON.parse(input);
 if(data?.format!==FORMAT||data.version!==2||!Array.isArray(data.events)||data.events.length>LONG_VCR_LIMIT)throw Error("Ungültiges Langzeitarchiv (Format 2, maximal 20.000 Ereignisse).");
 const checked:Metadata[]=[];
 // Reuse the strict, existing metadata importer in its bounded batches.
 for(let i=0;i<data.events.length;i+=1000){
  const events=importRecording(JSON.stringify({version:1,events:data.events.slice(i,i+1000)}));
  checked.push(...events.map(publicEventMetadata));
 }
 return localLongReplay(checked,true);
}
