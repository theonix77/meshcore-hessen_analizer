import {useEffect,useState} from "react";
import type {LocalEvent} from "./node";
import type {Station} from "./protocol";
import {localRxLastHashes} from "./localRxLastHashes";

export function LocalRxRadar({events,stations}:{events:LocalEvent[];stations:Station[]}){
 const[now,setNow]=useState(()=>Date.now());
 useEffect(()=>{
  const id=window.setInterval(()=>setNow(Date.now()),60000);
  return()=>window.clearInterval(id);
 },[]);
 const hashes=localRxLastHashes(events,stations,now);
 return <section className="panel" aria-label="Lokaler RX-Pfadradar">
  <h2>Lokaler RX-Pfadradar</h2>
  <p className="caption">Nur echte, im Browser empfangene RX-Logs der letzten 60 Minuten. Angezeigt wird der letzte öffentliche Pfad-Hash des empfangenen Pakets. Er beweist weder den unmittelbar sendenden Repeater noch eine Funkstrecke oder Zustellung. Aufzeichnungen und Demodaten zählen nicht.</p>
  {hashes.length===0?<p className="empty">Noch keine passenden lokalen RX-Logs mit öffentlichem Pfad-Hash.</p>:
   <div className="table-wrap"><table aria-label="Empfangene letzte Pfad-Hashes">
    <thead><tr><th>Letzter Pfad-Hash</th><th>Pakete</th><th>Letzter Browserempfang</th><th>Kontaktzuordnung</th></tr></thead>
    <tbody>{hashes.slice(0,50).map(x=><tr key={x.width+":"+x.hash}>
     <td><code>{x.hash}</code> ({x.width} Byte)</td><td>{x.receptions}</td>
     <td>{new Date(x.lastReceivedAt).toLocaleString("de-DE")}</td>
     <td>{x.assignment==="unknown"?"Kein lokaler Kontakt passt":x.assignment==="ambiguous"?"Mehrdeutiger Kennungspräfix: ":"Ein lokaler Kennungskandidat: "}
      {x.candidates.join(", ")}</td>
    </tr>)}</tbody>
   </table></div>}
  <p className="caption">Maximal 50 Hashgruppen. Alle Daten bleiben lokal; kein Upload und keine neue Funkübertragung.</p>
 </section>;
}
