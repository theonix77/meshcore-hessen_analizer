import {useEffect,useState} from "react";
import type {LocalEvent} from "./node";
import type {Station} from "./protocol";
import {payloadTypeMeaning} from "./protocol";
import {defaultRxHashFilters,filterLocalRxHashes,localRxHashKey,localRxHashReceipts,
 localRxHashReceiptsCsv,localRxLastHashesCsv,localRxLastHashesJson,summarizeLocalRxHashes,
 visibleLocalRxLastHashes,visibleRxHashReceipts,type RxHashFilters,type SignalSummary} from "./localRxLastHashes";
import {download} from "./storage";

const format=(n:number)=>n.toLocaleString("de-DE",{maximumFractionDigits:2});
function Signal({value,unit}:{value?:SignalSummary;unit:string}){
 if(!value)return <>—</>;
 return <><strong>{format(value.mean)} {unit}</strong><small className="caption"> {format(value.min)} bis {format(value.max)} · n={value.count}</small></>;
}
export function LocalRxRadar({events,stations}:{events:LocalEvent[];stations:Station[]}){
 const[,tick]=useState(0);
 const[minutes,setMinutes]=useState(60);
 const[filters,setFilters]=useState<RxHashFilters>(defaultRxHashFilters);
 const[selected,setSelected]=useState("");
 const now=Date.now();
 useEffect(()=>{
  const id=window.setInterval(()=>tick(n=>n+1),10000);
  return()=>window.clearInterval(id);
 },[]);
 const receipts=localRxHashReceipts(events,now,minutes*60_000);
 const filtered=filterLocalRxHashes(summarizeLocalRxHashes(receipts,stations),filters);
 const visible=visibleLocalRxLastHashes(filtered);
 const selectedRow=visible.find(row=>localRxHashKey(row)===selected);
 const detail=selectedRow?visibleRxHashReceipts(receipts,selected):[];
 function change<K extends keyof RxHashFilters>(key:K,value:RxHashFilters[K]){
  setFilters(old=>({...old,[key]:value}));
  setSelected("");
 }
 return <section className="panel" aria-label="Lokaler RX-Pfadradar">
  <h2>Lokaler RX-Pfadradar</h2>
  <p className="caption">Echte RX-Logs aus dem lokalen Browserpuffer. Der letzte öffentliche Pfad-Hash beweist weder den unmittelbar sendenden Repeater noch eine Funkstrecke oder Zustellung. Importierte Aufzeichnungen, Demodaten und TRACE-Zielpfade zählen nicht.</p>
  <div className="filters">
   <label>RX-Zeitraum<select aria-label="RX-Pfadradar-Zeitraum" value={minutes} onChange={e=>{setMinutes(Number(e.target.value));setSelected("");}}><option value={15}>15 Minuten</option><option value={60}>60 Minuten</option><option value={360}>6 Stunden</option><option value={1440}>24 Stunden</option></select></label>
   <label>Hash oder Kontakt<input aria-label="RX-Pfadradar-Suche" value={filters.query} maxLength={100} onChange={e=>change("query",e.target.value)}/></label>
   <label>Hashbreite<select aria-label="RX-Pfadradar-Hashbreite" value={filters.width} onChange={e=>change("width",Number(e.target.value))}><option value={0}>Alle</option>{[1,2,3].map(w=><option key={w} value={w}>{w} Byte</option>)}</select></label>
   <label>Zuordnung<select aria-label="RX-Pfadradar-Zuordnung" value={filters.assignment} onChange={e=>change("assignment",e.target.value as RxHashFilters["assignment"])}><option value="all">Alle</option><option value="unknown">Unbekannt</option><option value="local-prefix-candidate">Ein Kandidat</option><option value="ambiguous">Mehrdeutig</option></select></label>
   <label>Sortierung<select aria-label="RX-Pfadradar-Sortierung" value={filters.order} onChange={e=>change("order",e.target.value as RxHashFilters["order"])}><option value="count">Meiste Beobachtungen</option><option value="recent">Letzter Empfang</option><option value="snr">Höchster mittlerer SNR</option><option value="rssi">Höchster mittlerer RSSI</option></select></label>
  </div>
  <div className="actions">
   <button type="button" onClick={()=>{setFilters(defaultRxHashFilters);setSelected("");}}>RX-Filter zurücksetzen</button>
   <button type="button" disabled={!visible.length} onClick={()=>download("meshcore-rx-pfadradar.csv",localRxLastHashesCsv(visible),"text/csv;charset=utf-8")}>Sichtbare Hashgruppen als CSV</button>
   <button type="button" disabled={!visible.length} onClick={()=>download("meshcore-rx-pfadradar.json",localRxLastHashesJson(visible,minutes,new Date(now).toISOString()))}>Sichtbare Hashgruppen als JSON</button>
  </div>
  <p role="status">{visible.length} von {filtered.length} passenden Hashgruppen · {receipts.length} RX-Beobachtungen mit gültigem letztem Pfad-Hash im Zeitfenster (vor Filterung).</p>
  {visible.length===0?<p className="empty">Keine passenden lokalen RX-Logs mit öffentlichem Pfad-Hash.</p>:
   <div className="table-wrap"><table aria-label="Empfangene letzte Pfad-Hashes">
    <thead><tr><th>Letzter Pfad-Hash</th><th>Beobachtungen</th><th>SNR (Empfang)</th><th>RSSI (Empfang)</th><th>Letzter Browserempfang</th><th>Kontaktzuordnung</th><th>Details</th></tr></thead>
    <tbody>{visible.map(x=><tr key={localRxHashKey(x)}>
     <td><code>{x.hash}</code> ({x.width} Byte)</td><td>{x.receptions}</td>
     <td><Signal value={x.snr} unit="dB"/></td><td><Signal value={x.rssi} unit="dBm"/></td>
     <td>{new Date(x.lastReceivedAt).toLocaleString("de-DE")}</td>
     <td>{x.assignment==="unknown"?"Kein lokaler Kontakt passt":x.assignment==="ambiguous"?"Mehrdeutiger Kennungspräfix: ":"Ein lokaler Kennungskandidat: "}{x.candidates.join(", ")}</td>
     <td><button type="button" aria-label={"Empfangsbelege "+x.hash+" ("+x.width+" Byte)"} aria-expanded={selected===localRxHashKey(x)} onClick={()=>setSelected(old=>old===localRxHashKey(x)?"":localRxHashKey(x))}>{selected===localRxHashKey(x)?"Schließen":"Ansehen"}</button></td>
    </tr>)}</tbody>
   </table></div>}
  {selectedRow&&<section aria-label="RX-Empfangsbelege">
   <h3>Empfangsbelege: {selectedRow.hash} ({selectedRow.width} Byte)</h3>
   <p>{detail.length} von {selectedRow.receptions} Beobachtungen · neueste zuerst, höchstens 100.</p>
   <button type="button" onClick={()=>download("meshcore-rx-empfangsbelege.csv",localRxHashReceiptsCsv(detail),"text/csv;charset=utf-8")}>Sichtbare Empfangsbelege als CSV</button>
   <div className="table-wrap"><table aria-label="Einzelne RX-Empfangsbelege">
    <thead><tr><th>Browserempfang</th><th>Pakettyp / Version</th><th>Routing</th><th>Pfad-Hashes</th><th>SNR (dB)</th><th>RSSI (dBm)</th></tr></thead>
    <tbody>{detail.map((row,i)=><tr key={row.at+":"+i}><td>{new Date(row.at).toLocaleString("de-DE")}</td><td>{payloadTypeMeaning(row.type,row.version).label} / {row.version}</td><td>{row.route}</td><td>{row.hopCount}</td><td>{row.snr===undefined?"—":format(row.snr)}</td><td>{row.rssi===undefined?"—":format(row.rssi)}</td></tr>)}</tbody>
   </table></div>
  </section>}
  {selected&&!selectedRow&&<p role="status">Die ausgewählte Hashgruppe ist nicht mehr in der sichtbaren Liste vorhanden.</p>}
  <p className="caption">Mittelwert, Minimum und Maximum nur aus gültigen RX-Messwerten am eigenen Node (n = Messwerte). Kein Hop-SNR. Maximal 50 Gruppen und 100 Einzelbelege aus höchstens 1.000 Browserereignissen; keine vollständige Funkaufzeichnung. Gruppenexporte können lokale Kontaktnamen enthalten. Kein Upload und keine neue Funkübertragung.</p>
 </section>;
}
