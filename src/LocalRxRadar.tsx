import {useEffect,useState} from "react";
import type {LocalEvent} from "./node";
import type {Station} from "./protocol";
import {localRxLastHashes,localRxLastHashesCsv,visibleLocalRxLastHashes} from "./localRxLastHashes";
import {download} from "./storage";

export function LocalRxRadar({events,stations}:{events:LocalEvent[];stations:Station[]}){
 const[now,setNow]=useState(()=>Date.now());
 const[minutes,setMinutes]=useState(60);
 useEffect(()=>{
  const id=window.setInterval(()=>setNow(Date.now()),60000);
  return()=>window.clearInterval(id);
 },[]);
 const hashes=localRxLastHashes(events,stations,now,minutes*60_000);
 const visibleHashes=visibleLocalRxLastHashes(hashes);
 return <section className="panel" aria-label="Lokaler RX-Pfadradar">
  <h2>Lokaler RX-Pfadradar</h2>
  <p className="caption">Nur echte, im Browser empfangene RX-Logs im gewählten Zeitraum. Angezeigt wird der letzte öffentliche Pfad-Hash des empfangenen Pakets. Er beweist weder den unmittelbar sendenden Repeater noch eine Funkstrecke oder Zustellung. Aufzeichnungen und Demodaten zählen nicht.</p>
  <div className="filters"><label>RX-Zeitraum<select aria-label="RX-Pfadradar-Zeitraum" value={minutes} onChange={e=>setMinutes(Number(e.target.value))}><option value={15}>15 Minuten</option><option value={60}>60 Minuten</option><option value={360}>6 Stunden</option><option value={1440}>24 Stunden</option></select></label></div>
  <div className="actions"><button type="button" disabled={visibleHashes.length===0} onClick={()=>download("meshcore-rx-pfadradar.csv",localRxLastHashesCsv(visibleHashes),"text/csv;charset=utf-8")}>Sichtbare Hashgruppen als CSV</button></div>
  {visibleHashes.length===0?<p className="empty">Noch keine passenden lokalen RX-Logs mit öffentlichem Pfad-Hash.</p>:
   <div className="table-wrap"><table aria-label="Empfangene letzte Pfad-Hashes">
    <thead><tr><th>Letzter Pfad-Hash</th><th>Pakete</th><th>Letzter Browserempfang</th><th>Kontaktzuordnung</th></tr></thead>
    <tbody>{visibleHashes.map(x=><tr key={x.width+":"+x.hash}>
     <td><code>{x.hash}</code> ({x.width} Byte)</td><td>{x.receptions}</td>
     <td>{new Date(x.lastReceivedAt).toLocaleString("de-DE")}</td>
     <td>{x.assignment==="unknown"?"Kein lokaler Kontakt passt":x.assignment==="ambiguous"?"Mehrdeutiger Kennungspräfix: ":"Ein lokaler Kennungskandidat: "}
      {x.candidates.join(", ")}</td>
    </tr>)}</tbody>
   </table></div>}
  <p className="caption">Zeitraum: {minutes<60?minutes+" Minuten":minutes===60?"60 Minuten":minutes/60+" Stunden"}. Maximal 50 sichtbare Hashgruppen. CSV enthält nur diese gefilterte Ansicht. Alle Daten bleiben lokal; kein Upload und keine neue Funkübertragung.</p>
 </section>;
}
