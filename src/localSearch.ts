import type {LocalEvent,Test} from "./node";
import type {Station} from "./protocol";
import {payloadTypeMeaning} from "./protocol";
import {publicEventMetadata} from "./privacy";
import {traceEvidence,traceEvidenceText} from "./provenance";
import {structurallyValidTrace} from "./traceComparison";

export type SearchKind="station"|"event"|"test";
export type LocalSearchTarget={kind:"station";id:string}|{kind:"event"|"test";id:string;at:string};
export type LocalSearchResult={target:LocalSearchTarget;title:string;subtitle:string;key:string};
export const searchKinds:Record<SearchKind,string>={station:"Kontakte",event:"Pakete und Ereignisse",test:"Testhistorie"};
export const localSearchLimit=8;
const normalized=(value:string)=>value.toLocaleLowerCase("de-DE");
const safeId=(value:string)=>/^[a-z0-9_-]{1,80}$/i.test(value)?value:"";
const time=(at:string)=>Number.isFinite(Date.parse(at))?new Date(at).toLocaleString("de-DE"):"Unbekannte Zeit";
const testStatuses=["Vorbereitet","An Gerät übergeben","Antwort empfangen","Zeitüberschreitung","Fehler","Abgebrochen","Protokollfehler"];
function targetKey(t:LocalSearchTarget):string{
 return JSON.stringify(t);
}
/** Only the existing local contacts, whitelisted packet metadata and trace
 * history are indexed. No backend requests, private payloads, raw JSON,
 * configuration, keys, geographic inference or demo data. */
export function localSearch(
 query:string,kind:"all"|SearchKind,stations:readonly Station[],events:readonly LocalEvent[],tests:readonly Test[],
):{results:LocalSearchResult[];total:number}{
 const term=normalized(query.trim().slice(0,120));
 if(term.length<2)return {results:[],total:0};
 const parts=term.split(/\s+/);
 const matches=(fields:string[])=>{
  const text=normalized(fields.join(" "));
  return parts.every(part=>text.includes(part));
 };
 const groups:Record<SearchKind,LocalSearchResult[]>={station:[],event:[],test:[]};
 const known=new Set<string>();
 const add=(target:LocalSearchTarget,title:string,subtitle:string,fields:string[])=>{
  if(kind!=="all"&&kind!==target.kind||!matches(fields))return;
  const key=targetKey(target);
  if(known.has(key))return;
  known.add(key);
  groups[target.kind].push({target,title,subtitle,key});
 };
 const names=new Map<string,string>();
 for(const s of stations){
  if(!/^[a-f0-9]{64}$/i.test(s.key))continue;
  const id=s.key.toLowerCase(),name=s.name||id.slice(0,12);
  names.set(id,name);
  const role=s.type===2?"Repeater":s.type===3?"Room Server":s.type===4?"Sensor":"Station";
  add({kind:"station",id},name,role+" · "+id.slice(0,12),[name,id,role]);
 }
 for(const e of events){
  const safe=publicEventMetadata(e),p=safe.packet;
  const title=p?payloadTypeMeaning(p.type,p.version).label+(p.traceTarget?" · Zielpfad":""):safe.type;
  const source=safe.provenance==="imported"?"Importiert (nicht live verifiziert)":
   safe.provenance==="local"?"Lokal":"Herkunft nicht bestätigt";
  const subtitle=source+" · "+time(safe.at)+(p?" · "+p.route:"");
  add({kind:"event",id:e.id,at:e.at},title,subtitle,[title,safe.type,safeId(e.id),safe.at,source,
   p?.route??"",...(p?.hashes??[]),...(p?.traceTarget?.hashes??[]),...(p?.scopes??[]).map(String)]);
 }
 for(const t of tests){
  const status=testStatuses.includes(t.status)?t.status:"Unbekannter Status";
  const evidence=traceEvidence(t);
  const shown=evidence==="confirmed"&&!structurallyValidTrace(t)?"local-unconfirmed":evidence;
  const truth=traceEvidenceText[shown];
  const keys=t.route.filter(key=>/^[a-f0-9]{64}$/i.test(key));
  const route=keys.map(key=>names.get(key.toLowerCase())??key.slice(0,8));
  const title=status==="Antwort empfangen"&&!structurallyValidTrace(t)?"Antwort laut Datensatz – technisch nicht bestätigt":status;
  add({kind:"test",id:t.id,at:t.at},title,truth+" · "+time(t.at)+(route.length?" · "+route.join(" → "):""),
   [title,safeId(t.id),t.at,truth,...keys,...route]);
 }
 return {results:Object.values(groups).flatMap(rows=>rows.slice(0,localSearchLimit)),total:known.size};
}
