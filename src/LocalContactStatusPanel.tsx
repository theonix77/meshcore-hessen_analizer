import {useState} from "react";
import type {NodeClient} from "./node";
import {csvField,download} from "./storage";
import {resolveLocalNeighbour} from "./localNeighbours";

export function LocalContactStatusPanel({node,demo}:{node:NodeClient;demo:boolean}){
 const [target,setTarget]=useState("");
 const [confirmed,setConfirmed]=useState(false);
 const [pending,setPending]=useState(false);
 const [notice,setNotice]=useState("");
 const contacts=node.stations.filter(x=>(x.type===2||x.type===3)&&/^[0-9a-f]{64}$/i.test(x.key))
  .filter((x,i,all)=>all.findIndex(y=>y.key.toLowerCase()===x.key.toLowerCase())===i)
  .sort((a,b)=>a.name.localeCompare(b.name,"de"));
 const current=contacts.find(x=>x.key===target);
 const responseIdentity=current?resolveLocalNeighbour(current.key.slice(0,12),node.stations):undefined;
 const sample=node.contactStatuses.find(x=>x.key===target);
 async function request(){
  if(!current||!confirmed)return;
  setPending(true);setNotice("");
  try{
   await node.requestContactStatus(current.key);
   setNotice("Statusantwort empfangen. Sie ist nur eine Momentaufnahme, kein Online- oder Zustellnachweis.");
   setConfirmed(false);
  }catch(e){setNotice(e instanceof Error?e.message:"Statusanfrage fehlgeschlagen.")}
  finally{setPending(false)}
 }
 function exportJson(){
  if(!current||!sample)return;
  download("meshcore-kontaktstatus.json",JSON.stringify({
   version:1,source:"Manuell angefragter lokaler Companion-Kontakt",
   contact:{name:current.name,keyPrefix:current.key.slice(0,12)},at:sample.at,stats:sample.stats,
   evidenceLimit:"Momentaufnahme; kein Online-, Zustell- oder Standortnachweis.",
  },null,2));
 }
 function exportCsv(){
  if(!current||!sample)return;
  const s=sample.stats;
  const row=[sample.at,current.name,current.key.slice(0,12),s.batteryMilliVolts,s.txQueueLength,s.noiseFloor,s.lastRssi,s.packetsReceived,s.packetsSent,s.txAirTimeSeconds,s.rxAirTimeSeconds??"",s.uptimeSeconds,s.sentFlood,s.sentDirect,s.receivedFlood,s.receivedDirect,s.errorEvents,s.lastSnrRaw,s.directDuplicates,s.floodDuplicates,s.receiveErrors??""];
  download("meshcore-kontaktstatus.csv",["at;name;key_prefix;battery_mv;tx_queue;noise_floor;last_rssi;packets_received;packets_sent;tx_airtime_s;rx_airtime_s;uptime_s;sent_flood;sent_direct;received_flood;received_direct;errors;last_snr_raw;direct_duplicates;flood_duplicates;receive_errors",row.map(x=>csvField(String(x))).join(";")].join("\r\n"),"text/csv;charset=utf-8");
 }
 return <article className="panel" aria-label="Manuelle Kontaktstatus-Diagnose">
  <h2>Kontaktstatus manuell abfragen</h2>
  <p className="caption">Aktive Funkanfrage ausschließlich an einen lokal geladenen Repeater- oder Room-Kontakt. Die Antwort ist eine historische Momentaufnahme des antwortenden Geräts; sie beweist weder dauerhafte Erreichbarkeit noch Paketweiterleitung oder Zustellung.</p>
  {!node.connected?<p className="empty">Verbinde zuerst deinen eigenen Companion.</p>:contacts.length===0?
   <p className="empty">Keine lokalen Repeater-/Room-Kontakte mit vollständiger Kennung vorhanden.</p>:<>
    <label>Statusziel<select value={target} onChange={e=>{setTarget(e.target.value);setConfirmed(false);}}>
     <option value="">Kontakt auswählen</option>
     {contacts.map(x=><option key={x.key} value={x.key}>{x.name||"Unbenannter Kontakt"} · {x.key.slice(0,12)}…</option>)}
    </select></label>
    <label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>
     Ich möchte diese einzelne aktive Statusanfrage jetzt über meinen Node senden.
    </label>
    <div className="actions"><button type="button" disabled={!current||responseIdentity?.state!=="unique"||!confirmed||demo||node.busy||pending} onClick={()=>void request()}>Kontaktstatus einmalig abfragen</button></div>
    {current&&responseIdentity?.state!=="unique"&&<p className="warning" role="status">Das 6-Byte-Antwortpräfix dieses Kontakts ist nicht eindeutig. Statusabfrage und Zuordnung bleiben gesperrt.</p>}
   </>}
  {notice&&<p role="status">{notice}</p>}
  {current&&sample&&<>
   <dl>
    <dt>Messzeit</dt><dd>{new Date(sample.at).toLocaleString("de-DE")} (Browserempfang)</dd>
    <dt>Batterie / Sendewarteschlange</dt><dd>{sample.stats.batteryMilliVolts} mV / {sample.stats.txQueueLength}</dd>
    <dt>Letztes RSSI / Noise Floor</dt><dd>{sample.stats.lastRssi} / {sample.stats.noiseFloor} (Gerätewerte)</dd>
    <dt>Pakete empfangen / gesendet</dt><dd>{sample.stats.packetsReceived} / {sample.stats.packetsSent}</dd>
    <dt>Flood gesendet / empfangen</dt><dd>{sample.stats.sentFlood} / {sample.stats.receivedFlood}</dd>
    <dt>Direkt gesendet / empfangen</dt><dd>{sample.stats.sentDirect} / {sample.stats.receivedDirect}</dd>
    <dt>Laufzeit</dt><dd>{sample.stats.uptimeSeconds} s</dd>
    <dt>Fehler / Duplikate direkt / Flood</dt><dd>{sample.stats.errorEvents} / {sample.stats.directDuplicates} / {sample.stats.floodDuplicates}</dd>
   </dl>
   <div className="actions"><button type="button" onClick={exportJson}>Momentaufnahme als JSON</button><button type="button" onClick={exportCsv}>Momentaufnahme als CSV</button></div>
  </>}
 </article>;
}
