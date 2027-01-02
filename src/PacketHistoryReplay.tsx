import { useEffect, useRef, useState } from "react";
import type { LocalEvent } from "./node";
import { publicEventMetadata } from "./privacy";

export type ReplayEntry = {
  time: number; kind: string; origin: string; timeBasis: string;
  route?: string; hashes?: string[]; snr?: number; rssi?: number;
  receiptId?: string; localKey?: string;
};
export type ReplayGroup = {time:number; entries:ReplayEntry[]};
const LIMIT = 1000;
function displayTime(time:number):string {
  return new Date(time).toLocaleString("de-DE",{year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",fractionalSecondDigits:3});
}
const routes = ["Transport-Flood","Flood","Direct","Transport-Direct"];
function timestamp(value:unknown):number|undefined {
  if(typeof value!=="string") return undefined;
  const time=Date.parse(value);
  return Number.isFinite(time)&&time>=0&&time<=Date.now()?time:undefined;
}
const finite = (value:unknown,min:number,max:number) =>
  typeof value==="number" && Number.isFinite(value) && value>=min && value<=max ? value : undefined;
function pathHashes(value:unknown,width:unknown):string[]|undefined {
  if(typeof width!=="number"||!Number.isInteger(width)||width<1||width>3||
    !Array.isArray(value)||value.length>63||value.length*width>64||
    value.some(h=>typeof h!=="string"||h.length!==width*2||!/^[a-f0-9]+$/i.test(h)))return undefined;
  return value.map(h=>h.toLowerCase());
}
export function localReplayKey(event:Pick<LocalEvent,"id"|"at">):string {
  return JSON.stringify([event.id,event.at]);
}
export function localReplayEntries(events:readonly LocalEvent[]):ReplayEntry[] {
  return events.slice(0,LIMIT).flatMap(e=>{
    const time=timestamp(e.at);
    if(time===undefined)return [];
    const m=publicEventMetadata(e);
    const origin=m.provenance==="imported"?"Import (nicht live verifiziert)":
      m.provenance==="local"?"Lokales Companion-Ereignis":m.provenance==="derived"?"Abgeleitet":"Herkunft nicht verifiziert";
    const timeBasis=m.timeBasis==="browser-receipt"?"Browser-Empfang":m.timeBasis==="recorded"?"Aufzeichnungszeit":"Zeitbasis unbekannt";
    return [{time,kind:m.packet?.traceTarget?m.type+" · TRACE-Zielpfad":m.type,origin,timeBasis,localKey:localReplayKey(e),route:m.packet?.route,
      hashes:m.packet?.traceTarget?.hashes??m.packet?.hashes,snr:m.snr,rssi:m.rssi}];
  });
}
export type ObserverReplayRow = {
  id?:string; received_at:string; observer_id:string; region:string; packet_type?:number;
  route_type?:number; hash_size?:number; path_hashes?:string[]; snr?:number; rssi?:number;
};
export function observerReplayEntries(rows:readonly ObserverReplayRow[]):ReplayEntry[] {
  return rows.slice(0,LIMIT).flatMap(row=>{
    const time=timestamp(row.received_at);
    if(time===undefined)return [];
    const kind=Number.isInteger(row.packet_type)&&row.packet_type!>=0&&row.packet_type!<=15?
      (row.packet_type===9?"TRACE · Zielpfad":"Pakettyp "+row.packet_type):"Pakettyp unbekannt";
    const route=Number.isInteger(row.route_type)?routes[row.route_type!]:undefined;
    const receiptId=typeof row.id==="string"&&/^[1-9][0-9]{0,19}$/.test(row.id)&&
      (row.id.length<20||row.id<="18446744073709551615")?row.id:undefined;
    const origin=typeof row.observer_id==="string"&&row.observer_id?row.observer_id.slice(0,128):"Observer unbekannt";
    const region=typeof row.region==="string"&&row.region?" · "+row.region.slice(0,32):"";
    return [{time,kind,origin:origin+region,
      timeBasis:"Server-Empfangszeit",route,receiptId,hashes:pathHashes(row.path_hashes,row.hash_size),
      snr:finite(row.snr,-32,31.75),rssi:finite(row.rssi,-128,127)}];
  });
}
export type PausedObserverReplay={entries:ReplayEntry[];truncated:boolean};
export function appendPausedObserverEntry(buffer:PausedObserverReplay,entry:ReplayEntry):PausedObserverReplay {
  if(!entry.receiptId||buffer.entries.some(old=>old.receiptId===entry.receiptId))return buffer;
  const entries=[...buffer.entries,entry];
  return {entries:entries.slice(-LIMIT),truncated:buffer.truncated||entries.length>LIMIT};
}
export function groupReplayEntries(entries:readonly ReplayEntry[],limit=LIMIT):ReplayGroup[] {
  const groups:ReplayGroup[]=[];
  for(const entry of entries.slice(0,Math.min(20000,Math.max(1,limit))).filter(e=>Number.isFinite(e.time)).sort((a,b)=>a.time-b.time)){
    const last=groups[groups.length-1];
    if(last?.time===entry.time)last.entries.push(entry);
    else groups.push({time:entry.time,entries:[entry]});
  }
  return groups;
}
export function replayGroupIndex(groups:readonly ReplayGroup[],elapsed:number):number {
  if(!groups.length)return -1;
  const time=groups[0].time+Math.max(0,Number.isFinite(elapsed)?elapsed:0);
  let low=0,high=groups.length-1;
  while(low<high){
    const mid=Math.ceil((low+high)/2);
    if(groups[mid].time<=time)low=mid;
    else high=mid-1;
  }
  return low;
}
export type ReplayTimeWindow={history_from:string;history_to:string};
export function absoluteReplayWindow(from:string,to:string,now=Date.now()):ReplayTimeWindow|undefined {
  const utc=(value:string)=>{
    if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))return NaN;
    const time=Date.parse(value+"Z");
    return Number.isFinite(time)&&new Date(time).toISOString().slice(0,16)===value?time:NaN;
  };
  const start=utc(from),end=utc(to);
  if(!Number.isFinite(start)||!Number.isFinite(end)||start>=end||start<now-720*3600000||end>now)return;
  return {history_from:new Date(start).toISOString(),history_to:new Date(end).toISOString()};
}

export function PacketHistoryReplay({scope,count,capture,catchup,loadHistory,onOpenReceipt,onOpenLocal,canOpenLocal,titleOverride,entryLimit=LIMIT}:{
  scope:"lokal"|"observer";count:number;capture:()=>ReplayEntry[];titleOverride?:string;entryLimit?:number;onOpenReceipt?:(id:string)=>void;
  onOpenLocal?:(key:string)=>void;canOpenLocal?:(key:string)=>boolean;
  catchup?:{entries:readonly ReplayEntry[];notice:string};
  loadHistory?:(signal:AbortSignal,window?:ReplayTimeWindow)=>Promise<{entries:ReplayEntry[];limited:boolean;skipped:number}>;
}) {
  const [groups,setGroups]=useState<ReplayGroup[]>([]);
  const [elapsed,setElapsed]=useState(0);
  const [detailPage,setDetailPage]=useState(0);
  const [speed,setSpeed]=useState(1);
  const [playing,setPlaying]=useState(false);
  const [attempted,setAttempted]=useState(false);
  const [loadingHistory,setLoadingHistory]=useState(false);
  const [historyMessage,setHistoryMessage]=useState("");
  const [historyFrom,setHistoryFrom]=useState("");
  const [historyTo,setHistoryTo]=useState("");
  const historyRequest=useRef<AbortController|null>(null);
  useEffect(()=>()=>{historyRequest.current?.abort();historyRequest.current=null;},[]);
  function cancelHistory(){historyRequest.current?.abort();historyRequest.current=null;setLoadingHistory(false);}
  async function retrieveHistory(window?:ReplayTimeWindow){
    if(!loadHistory||historyRequest.current)return;
    const request=new AbortController();historyRequest.current=request;
    setLoadingHistory(true);setHistoryMessage("");
    try{
      const result=await loadHistory(request.signal,window);
      if(request.signal.aborted||historyRequest.current!==request)return;
      snapshot(result.entries);
      setHistoryMessage(`${result.entries.length} gespeicherte Empfangsbelege geladen. ${result.limited?"Abrufgrenze erreicht; weitere Belege im gewählten Filter vorhanden. ":""}${result.skipped?result.skipped+" Belege ohne gültige Zeitangabe ausgelassen. ":""}Keine Garantie lückenloser Funkerfassung.`);
    }catch{
      if(!request.signal.aborted&&historyRequest.current===request)setHistoryMessage("Historienabruf fehlgeschlagen. Die bisherige Wiedergabe bleibt unverändert.");
    }finally{
      if(historyRequest.current===request){historyRequest.current=null;setLoadingHistory(false);}
    }
  }
  const duration=groups.length?groups[groups.length-1].time-groups[0].time:0;
  const index=replayGroupIndex(groups,elapsed);
  const group=groups[index];
  const pageSize=100,visibleDetailPage=Math.min(detailPage,Math.max(0,Math.ceil((group?.entries.length??0)/pageSize)-1));
  useEffect(()=>setDetailPage(0),[index]);
  const total=groups.reduce((n,g)=>n+g.entries.length,0);
  const reached=groups.slice(0,index+1).reduce((n,g)=>n+g.entries.length,0);
  useEffect(()=>{
    if(!playing||duration===0)return;
    let last=performance.now();
    const timer=window.setInterval(()=>{
      const now=performance.now(),delta=now-last;last=now;
      setElapsed(value=>Math.min(duration,value+delta*speed));
    },100);
    return ()=>window.clearInterval(timer);
  },[playing,speed,duration]);
  useEffect(()=>{if(playing&&elapsed>=duration)setPlaying(false);},[elapsed,duration,playing]);
  function snapshot(entries:readonly ReplayEntry[]){
    setPlaying(false);setElapsed(0);setAttempted(true);
    setGroups(groupReplayEntries(entries,entryLimit));
  }
  function seek(target:number){
    setPlaying(false);setElapsed(Math.min(duration,Math.max(0,target)));
  }
  const title=titleOverride??(scope==="lokal"?"Lokale historische Paketwiedergabe":"Interne historische Observer-Wiedergabe");
  return <section className="packet-history-replay" aria-label={title}>
    <h3>{title}</h3>
    <p className="caption">Momentaufnahme der bereits geladenen technischen Metadaten (maximal {entryLimit.toLocaleString("de-DE")}). Keine neue Erfassung, keine Funkübertragung und keine Rekonstruktion unbelegter Funkstrecken.</p>
    <div className="actions">
      <button type="button" disabled={!count} onClick={()=>{cancelHistory();setHistoryMessage("");snapshot(capture());}}>Momentaufnahme übernehmen ({Math.min(count,entryLimit)})</button>
      {catchup&&<button type="button" disabled={!catchup.entries.length} onClick={()=>{cancelHistory();setHistoryMessage("");snapshot(catchup.entries);}}>Pausen-Ereignisse übernehmen ({catchup.entries.length})</button>}
      {loadHistory&&<button type="button" disabled={loadingHistory} onClick={()=>void retrieveHistory()}>Gefilterte Serverhistorie laden (bis 1.000)</button>}
      {loadingHistory&&<button type="button" onClick={()=>{cancelHistory();setHistoryMessage("Historienabruf abgebrochen.");}}>Historienabruf abbrechen</button>}
      {attempted&&<button type="button" onClick={()=>{cancelHistory();setHistoryMessage("");setPlaying(false);setElapsed(0);setGroups([]);setAttempted(false);}}>Wiedergabe leeren</button>}
    </div>
    {loadHistory&&<>
      <p className="caption">Der Serverabruf nutzt den gewählten Zeitraum und die aktuellen Filter. Er lädt bis zu fünf Seiten gespeicherter Belege in den Arbeitsspeicher, ohne die Liveanzeige zu verändern.</p>
      <div className="filters">
        <label>Historie von (UTC)<input type="datetime-local" value={historyFrom} disabled={loadingHistory} onChange={e=>setHistoryFrom(e.target.value)}/></label>
        <label>Historie bis (UTC)<input type="datetime-local" value={historyTo} disabled={loadingHistory} onChange={e=>setHistoryTo(e.target.value)}/></label>
        <button type="button" disabled={loadingHistory||!historyFrom||!historyTo} onClick={()=>{
          const window=absoluteReplayWindow(historyFrom,historyTo);
          if(!window){setHistoryMessage("Bitte ein gültiges UTC-Zeitfenster innerhalb der letzten 30 Tage wählen.");return;}
          void retrieveHistory(window);
        }}>Zeitfenster laden</button>
      </div>
      <p className="caption">Das genaue UTC-Zeitfenster ersetzt nur den relativen Zeitraum; alle übrigen Filter bleiben erhalten. Bei mehr als 1.000 Belegen das Fenster verkleinern.</p>
    </>}
    {historyMessage&&<p role="status">{historyMessage}</p>}
    {catchup&&<p className="caption">{catchup.notice}</p>}
    {attempted&&!groups.length&&<p className="empty">Keine Ereignisse mit auswertbarer historischer Zeitangabe in der Momentaufnahme.</p>}
    {group&&<>
      <p className="caption">{total} {total===1?"Ereignis":"Ereignisse"} an {groups.length} {groups.length===1?"Zeitpunkt":"Zeitpunkten"} · eingefrorener Datenstand. Zeitabstände folgen den gespeicherten Zeitangaben; kurze Abstände lassen sich einzeln anwählen.</p>
      <div className="actions">
        <button type="button" disabled={!duration} onClick={()=>{if(playing)setPlaying(false);else{if(elapsed>=duration)setElapsed(0);setPlaying(true);}}}>{playing?"Wiedergabe pausieren":"Wiedergabe starten"}</button>
        <button type="button" disabled={elapsed===0&&!playing} onClick={()=>seek(0)}>Zum Anfang</button>
        <button type="button" disabled={index<=0} onClick={()=>seek(groups[index-1].time-groups[0].time)}>Vorheriger Zeitpunkt</button>
        <button type="button" disabled={index>=groups.length-1} onClick={()=>seek(groups[index+1].time-groups[0].time)}>Nächster Zeitpunkt</button>
        <label>Wiedergabetempo <select value={speed} onChange={e=>setSpeed(Number(e.target.value))}>{[0.25,0.5,1,2,4,8].map(n=><option key={n} value={n}>{n.toLocaleString("de-DE")}×</option>)}</select></label>
      </div>
      <label>Zeitposition<input type="range" min={0} max={Math.max(1,duration)} step={1} value={Math.floor(elapsed)} disabled={!duration} onChange={e=>seek(Number(e.target.value))}/></label>
      <p>{displayTime(groups[0].time+elapsed)} · {reached} von {total} {total===1?"Ereignis":"Ereignissen"} erreicht · Zeitpunkt {index+1} von {groups.length}</p>
      <div className="table-wrap"><table role="table" aria-label="Ereignisse am ausgewählten Wiedergabezeitpunkt">
        <thead><tr><th>Zeit / Zeitbasis</th><th>Herkunft</th><th>Ereignis</th><th>Gespeicherte Pfad-/Ziel-Hashes</th><th>Signal</th>{(onOpenReceipt||onOpenLocal)&&<th>Beleg</th>}</tr></thead>
        <tbody>{group.entries.slice(visibleDetailPage*pageSize,(visibleDetailPage+1)*pageSize).map((entry,i)=><tr key={i}>
          <td data-label="Zeit / Zeitbasis"><div>{displayTime(entry.time)}<br/><small>{entry.timeBasis}</small></div></td>
          <td data-label="Herkunft"><div>{entry.origin}</div></td><td data-label="Ereignis"><div>{entry.kind}{entry.route?" · "+entry.route:""}</div></td>
          <td data-label="Pfad-Hashes"><div>{entry.hashes?.length?<code>{entry.hashes.join(" → ")}</code>:"—"}</div></td>
          <td data-label="Signal"><div>RSSI {entry.rssi??"—"} dBm · SNR {entry.snr??"—"} dB</div></td>
          {onOpenReceipt&&<td data-label="Beleg"><div>{entry.receiptId?<button type="button" onClick={()=>{setPlaying(false);onOpenReceipt(entry.receiptId!);}}>Empfangsbeleg öffnen #{entry.receiptId}</button>:"—"}</div></td>}
          {onOpenLocal&&<td data-label="Beleg"><div>{entry.localKey&&canOpenLocal?.(entry.localKey)?<button type="button" onClick={()=>{setPlaying(false);onOpenLocal(entry.localKey!);}}>Paketdetails öffnen</button>:<small>Nicht im aktuellen Filter/Puffer</small>}</div></td>}
        </tr>)}</tbody>
      </table></div>
      {group.entries.length>pageSize&&<div className="actions"><button type="button" disabled={visibleDetailPage===0} onClick={()=>setDetailPage(n=>Math.max(0,n-1))}>Vorherige Ereignisse</button><span>Seite {visibleDetailPage+1} von {Math.ceil(group.entries.length/pageSize)}</span><button type="button" disabled={(visibleDetailPage+1)*pageSize>=group.entries.length} onClick={()=>setDetailPage(n=>n+1)}>Weitere Ereignisse</button></div>}
    </>}
  </section>;
}
