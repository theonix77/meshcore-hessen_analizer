import { ManualPacketDecoder } from "./ManualPacketDecoder";
import { PacketHistoryReplay, localReplayEntries, localReplayKey, type ReplayEntry } from "./PacketHistoryReplay";
import { safePacketSections } from "./litescopePacketSections";
import { useEffect, useRef, useState } from "react";
import { publicEventMetadata } from "./privacy";
import { payloadTypeMeaning } from "./protocol";
import type { LocalEvent } from "./node";
import { download } from "./storage";
import { exportMonitorCsv } from "./monitorExport";
import { defaultMonitorFilters, eventOrigin, filterMonitorEvents, monitorOriginName, monitorPacketTypeKey, nextMonitorRefreshDelay, type MonitorFilters } from "./monitorFilters";

export function MonitorPanel({events,onImport,focus}:{events:LocalEvent[];onImport:(file:File)=>Promise<void>;focus?:{id:string;at:string}}) {
 const [filters,setFilters]=useState<MonitorFilters>(defaultMonitorFilters);
 const [paused,setPaused]=useState<LocalEvent[]|null>(null);
 const [lastPauseReplay,setLastPauseReplay]=useState<ReplayEntry[]|null>(null);
 const [failure,setFailure]=useState("");
 const [busy,setBusy]=useState(false);
 const source=paused ?? events;
 const available=focus?source.filter(event=>event.id===focus.id&&event.at===focus.at):source;
 const [now,setNow]=useState(()=>Date.now());
 const delay=nextMonitorRefreshDelay(available,filters.period,now);
 // Relative time windows must expire without waiting for another RX frame.
 useEffect(()=>{
   if(delay===null)return;
   const id=window.setTimeout(()=>setNow(Date.now()),delay);
   return()=>window.clearTimeout(id);
 },[delay,available,filters.period,now]);
 // Switching from "all"/"custom" to a relative period must not use a
 // potentially hours-old clock from the last filtered render.
 useEffect(()=>{setNow(Date.now());},[filters.period]);
 const visible=filterMonitorEvents(available,filters,now);
 // The local client already maintains its bounded buffer during a pause.
 // Do not request or retain extra raw packets for catch-up playback.
 const pauseKeys=paused===null?null:new Set(paused.map(localReplayKey));
 const pauseReplay=pauseKeys?localReplayEntries(filterMonitorEvents(events.filter(e=>!pauseKeys.has(localReplayKey(e))&&(!focus||(e.id===focus.id&&e.at===focus.at))),filters,Date.now())):lastPauseReplay;
 const catchup=pauseReplay===null?undefined:{entries:pauseReplay,notice:"Pausen-Ereignisse: nur neu im vorhandenen lokalen Puffer und zum Übernahme-/Fortsetzungszeitpunkt passend zum Filter. Bei Pufferüberlauf können ältere Einträge fehlen."};
 function togglePause(){
   if(paused===null){setLastPauseReplay(null);setPaused([...events]);}
   else{setLastPauseReplay(pauseReplay);setPaused(null);}
 }
 const detailRefs=useRef(new Map<string,HTMLDetailsElement>());
 const detailCounts=new Map<string,number>();
 for(const e of visible){const key=localReplayKey(e);detailCounts.set(key,(detailCounts.get(key)??0)+1);}
 const canOpenLocal=(key:string)=>detailCounts.get(key)===1;
 function openLocal(key:string){
   if(!canOpenLocal(key))return;
   const entry=detailRefs.current.get(key);if(!entry)return;
   entry.open=true;entry.scrollIntoView({block:"start"});entry.querySelector("summary")?.focus({preventScroll:true});
 }
 const change=<K extends keyof MonitorFilters>(key:K,value:MonitorFilters[K])=>
   setFilters(old=>({...old,[key]:value}));
 const types=[...new Set(available.map(e=>e.type))].sort();
 const origins=[...new Set(available.map(eventOrigin))];
 const packetTypes=[...new Set(available.map(monitorPacketTypeKey).filter((v):v is string=>v!==null))]
   .map(key=>{
     const [version,type]=key.split(":").map(Number);
     return {key,version,type,label:payloadTypeMeaning(type,version).label};
   }).sort((a,b)=>a.version-b.version||a.type-b.type);
 const exportJson=()=>download("meshcore-ereignisse-gefiltert.json",
   JSON.stringify({version:1,source:"Gefilterter lokaler Browserexport (nicht unabhängig verifiziert)",
     filtered:true,events:visible.map(publicEventMetadata)},null,2));
 const exportCsv=()=>download("meshcore-ereignisse-gefiltert.csv",
   exportMonitorCsv(visible),"text/csv;charset=utf-8");
 return <article className="panel packet-monitor">
   <h2>Lokale Empfangsereignisse</h2>
   <p className="caption">Nur browserlokale Daten. Keine automatische Übertragung oder Nachrichtenauslese. Höchstens 1.000 Ereignisse im Arbeitsspeicher. Bei Trace ist SNR ausschließlich der am eigenen Node beobachtete Empfangspegel – kein bestätigter Hop-SNR-Wert.</p>
   <ManualPacketDecoder/>
   <div className="actions">
     <button type="button" aria-pressed={paused!==null} onClick={togglePause}>
       {paused===null?"Anzeige anhalten":"Anzeige fortsetzen"}
     </button>
     <button type="button" onClick={exportJson}>Sichtbare Ereignisse als JSON exportieren</button>
     <button type="button" onClick={exportCsv}>Sichtbare Ereignisse als CSV exportieren</button>
   </div>
   <p className="caption">Beide Exporte enthalten <strong>nur die momentan gefilterten, sichtbaren Ereignisse</strong> – beim Pausieren den eingefrorenen Anzeigestand. Nicht die gesamte ungekürzte Aufzeichnung.</p>
   {paused!==null&&<p role="status">Anzeige angehalten. Neue Ereignisse bleiben im lokalen Puffer des Nodes und erscheinen nach dem Fortsetzen. Der Puffer hat maximal 1.000 Einträge.</p>}
   <label>Empfangsaufzeichnung importieren
     <input type="file" accept=".json,application/json" disabled={busy}
       onChange={async ev=>{
         const file=ev.target.files?.[0];ev.target.value="";
         if(!file)return;
         setFailure("");setBusy(true);
         try {await onImport(file);} catch(e){setFailure(e instanceof Error?e.message:String(e));}
         finally{setBusy(false);}
       }}/>
   </label>
   {failure&&<p role="alert" className="error">{failure}</p>}
   <div className="filters">
     <label>Zeitraum
       <select aria-label="Paketmonitor-Zeitraum" value={filters.period} onChange={e=>change("period",e.target.value as MonitorFilters["period"])}>
         <option value="all">Alle Zeiten</option><option value="hour">Letzte Stunde</option>
         <option value="day">Letzte 24 Stunden</option><option value="week">Letzte 7 Tage</option>
         <option value="custom">Eigener Zeitraum</option>
       </select>
     </label>
     {filters.period==="custom"&&<>
       <label>Von<input aria-label="Paketmonitor-Von" type="datetime-local" value={filters.from} onChange={e=>change("from",e.target.value)}/></label>
       <label>Bis<input aria-label="Paketmonitor-Bis" type="datetime-local" value={filters.to} onChange={e=>change("to",e.target.value)}/></label>
     </>}
     <label>Ereignistyp
       <select aria-label="Paketmonitor-Ereignistyp" value={filters.type} onChange={e=>change("type",e.target.value)}>
         <option value="">Alle Typen</option>{types.map(t=><option key={t} value={t}>{t}</option>)}
       </select>
     </label>
     <label>Pakettyp aus dem Header
       <select aria-label="Paketmonitor-Pakettyp" value={filters.packetType} onChange={e=>change("packetType",e.target.value)}>
         <option value="all">Alle (auch ohne Paketheader)</option>
         {packetTypes.map(p=><option key={p.key} value={p.key}>{p.label} · Version {p.version}</option>)}
       </select>
     </label>
     <label>Datenherkunft
       <select aria-label="Paketmonitor-Datenherkunft" value={filters.origin} onChange={e=>change("origin",e.target.value as MonitorFilters["origin"])}>
         <option value="all">Alle Herkünfte</option>
         {origins.map(o=><option key={o} value={o}>{monitorOriginName[o]}</option>)}
       </select>
     </label>
     <label>Suche in Kennung und Ereignisdetails
       <input aria-label="Paketmonitor-Suche" value={filters.query} maxLength={120}
        onChange={e=>change("query",e.target.value)} placeholder="Kennung, Typ, Hinweis"/>
     </label>
     <label>Sortierung
       <select aria-label="Paketmonitor-Sortierung" value={filters.order} onChange={e=>change("order",e.target.value as MonitorFilters["order"])}>
         <option value="newest">Neueste zuerst</option><option value="oldest">Älteste zuerst</option>
       </select>
     </label>
   </div>
   <div className="actions">
     <button type="button" onClick={()=>setFilters(defaultMonitorFilters)}>Alle Filter zurücksetzen</button>
   </div>
   <p role="status">{visible.length} sichtbar von {available.length} vorhandenen Ereignissen{paused?" (Anzeige eingefroren)":""}.</p>
   <PacketHistoryReplay scope="lokal" count={visible.length} capture={()=>localReplayEntries(visible)} catchup={catchup} canOpenLocal={canOpenLocal} onOpenLocal={openLocal}/>
   {available.length===0 ? <p className="empty">Noch keine Empfangsereignisse vorhanden. Verbinde einen lokalen Companion oder importiere eine Aufzeichnung.</p> :
     visible.length===0 ? <p className="empty">Keine Ereignisse entsprechen den ausgewählten Filtern. Du kannst alle Filter zurücksetzen.</p> : null}
   {visible.map(e=>{
     const safe=publicEventMetadata(e);
     const meaning=safe.packet?payloadTypeMeaning(safe.packet.type,safe.packet.version):undefined;
     const sections=safe.packet?safePacketSections(e.packet?.sections):[];
     const time=Date.parse(safe.at);
     const valid=Number.isFinite(time)&&time<=Date.now()&&time>=0;
     const replayKey=localReplayKey(e);
     return <details className="packet-entry" key={e.id} ref={element=>{if(element)detailRefs.current.set(replayKey,element);else detailRefs.current.delete(replayKey);}}>
       <summary className="packet-row"><span className="packet-time">{valid?new Date(time).toLocaleString("de-DE"):"Zeit unbekannt"}</span><span className="packet-kind">{safe.type}{meaning?" · "+meaning.label:""}{safe.type==="Trace"?" (beobachteter Rahmen)":""}<small>{monitorOriginName[eventOrigin(e)]}</small></span><span className="packet-signal">{safe.type==="Trace"?"Empfangs-SNR":"SNR"} {safe.snr===undefined?"—":safe.snr} dB <small>RSSI {safe.rssi===undefined?"—":safe.rssi} dBm</small></span></summary>
       <p>{e.detail}</p>
       <dl>{meaning&&<><dt>Pakettyp und Version</dt><dd>{meaning.label} · Payload-Version {safe.packet!.version}. {meaning.note}</dd></>}
         <dt>Quelle/Kennung</dt><dd>{e.source||"Unbekannt"}</dd>
         <dt>Herkunft</dt><dd>{monitorOriginName[eventOrigin(e)]}</dd>
         {safe.datagram && <>
           <dt>Kanal-Datagramm (Companion)</dt>
           <dd>Kanal {safe.datagram.channelIndex}, Datentyp 0x{safe.datagram.dataType.toString(16).padStart(4,"0")}, {safe.datagram.payloadBytes} Datenbytes, {safe.datagram.route==="direct"?"direkt":"Flood"}{safe.datagram.route==="flood" ? ", kodierte Pfadlänge: "+safe.datagram.pathHops+" Hashpositionen mit "+safe.datagram.pathHashBytes+" Byte" : ""}. Kein Absender- oder Weiterleitungsbeleg.</dd>
         </>}
         <dt>Mess-/Beobachtungszeit</dt><dd>{e.at} ({e.timeBasis??"Zeitbasis nicht dokumentiert"})</dd>
         {safe.type==="Trace"&&<><dt>Trace-Zuordnung</dt><dd>{({
           matched:"Passende Antwort zum eigenen Test (keine aktuelle Erreichbarkeitsgarantie)",
           unmatched:"Kein passender aktiver Test-Tag",
           "invalid-auth":"Auth-Wert ungültig; kein bestätigter Test",
           "path-mismatch":"Antwortpfad oder Hashbreite weichen ab",
           "unsupported-width":"8-Byte-Empfang; aktive 8-Byte-Tests nicht freigegeben",
         } as Record<string,string>)[safe.traceMatch??""]??"Zuordnung nicht belegt"}</dd></>}
         <dt>Firmware</dt><dd>{safe.firmware??"Nicht bekannt"}</dd>
         <dt>Geräteinformations-Format (Legacy)</dt><dd>{safe.protocolVersion??"Nicht bekannt"}</dd>
         <dt>Unsicherheit</dt><dd>{e.uncertainty??"Nicht dokumentiert"}</dd>
         {safe.packet?.traceTarget?<><dt>TRACE-Zielpfad (angefordert)</dt><dd>{safe.packet.traceTarget.hashes.join(" → ")||"Kein Zielhash"}</dd><dt>Übertragene Hop-SNR</dt><dd>{safe.packet.traceTarget.forwardedSnrDb?.map((v,i)=>`${safe.packet!.traceTarget!.hashes[i]} · ${v.toLocaleString("de-DE")} dB`).join(" / ")||"Keine Messwerte gespeichert"} · keine unabhängig verifizierte Funkstrecke</dd></>:<><dt>Pfad-Hashes</dt><dd>{safe.packet?.hashes.join(", ")||"Keine validierten Kennungen"}</dd></>}
         <dt>Routing</dt><dd>{safe.packet?.route||"Nicht validiert"}</dd>
         {sections.length>0&&<><dt>Paketaufbau (liteScope, öffentliche Byteabschnitte)</dt><dd>
           <table aria-label="Öffentliche Paketabschnitte">
             <thead><tr><th scope="col">Abschnitt</th><th scope="col">Byte von</th><th scope="col">Byte bis</th><th scope="col">Länge</th></tr></thead>
             <tbody>{sections.map((part,index)=><tr key={index}>
               <th scope="row">{part.section}</th>
               <td>{part.offset}</td><td>{part.offset+part.length-1}</td><td>{part.length}</td>
             </tr>)}</tbody>
           </table>
           <p className="caption">Nur Strukturmetadaten. Keine Rohdaten oder Nachrichtentexte.</p>
         </dd></>}

       </dl>
       <details><summary>Technische Metadaten (datensparsam)</summary><pre>{JSON.stringify(safe,null,2)}</pre></details>
     </details>;
   })}
 </article>;
}
