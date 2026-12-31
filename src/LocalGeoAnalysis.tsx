import { useState } from "react";
import type { Station } from "./protocol";
import { localGeoRows, positionedStations } from "./localGeoAnalysis";

const format=new Intl.NumberFormat("de-DE",{maximumFractionDigits:2});
export function LocalGeoAnalysis({stations}:{stations:Station[]}) {
  const [origin,setOrigin]=useState("");
  const [radius,setRadius]=useState(100);
  const [kind,setKind]=useState<"all"|"repeater"|"other">("all");
  const [query,setQuery]=useState("");
  const [detail,setDetail]=useState("");
  const valid=positionedStations(stations);
  const rows=localGeoRows(stations,origin,radius,kind,query);
  const selected=rows.find(row=>row.station.key===detail);
  return <section className="panel" aria-label="Geografische Stationsanalyse">
    <h2>Geografische Stationsanalyse</h2>
    <p className="caption">Luftlinien aus vorhandenen lokalen oder ausdrücklich importierten Kontaktstandorten. Koordinatenangaben sind kein Nachweis einer Funkverbindung, Reichweite oder aktuellen Erreichbarkeit.</p>
    <div className="filters">
      <label>Referenzstation<select aria-label="Geografische Referenzstation" value={valid.some(s=>s.key===origin)?origin:""} onChange={e=>{setOrigin(e.target.value);setDetail("");}}>
        <option value="">Station auswählen</option>{valid.map(s=><option key={s.key} value={s.key}>{s.name||"Unbenannt"} · {s.key.slice(0,12)}</option>)}
      </select></label>
      <label>Radius<select value={radius} onChange={e=>setRadius(Number(e.target.value))}>{[5,10,25,50,100,250,500,1000,5000,20100].map(r=><option key={r} value={r}>{r===20100?"Alle Entfernungen":r+" km"}</option>)}</select></label>
      <label>Stationstyp<select value={kind} onChange={e=>setKind(e.target.value as typeof kind)}><option value="all">Alle</option><option value="repeater">Repeater</option><option value="other">Andere</option></select></label>
      <label>Stationssuche<input maxLength={120} value={query} onChange={e=>setQuery(e.target.value)} /></label>
    </div>
    <p role="status">{valid.length} Kontakte mit eindeutiger vollständiger Kennung und verwendbaren Koordinaten · {rows.length} Stationen im gewählten Radius.</p>
    {!valid.some(s=>s.key===origin)?<p className="empty">Keine Referenzstation ausgewählt. Verbinde einen Node mit vorhandenen Kontaktstandorten, um Entfernungen auszuwerten.</p>:rows.length===0?<p className="empty">Keine weiteren Stationen entsprechen den Filtern.</p>:<div className="table-wrap"><table>
      <thead><tr><th>Station</th><th>Luftlinie</th><th>Typ</th><th>Datenherkunft</th><th>Details</th></tr></thead>
      <tbody>{rows.map(row=><tr key={row.station.key}><td>{row.station.name||"Unbenannt"} · <code>{row.station.key.slice(0,12)}</code></td><td>{format.format(row.distance)} km</td><td>{row.station.type===2?"Repeater":"Andere"}</td><td>{row.source}</td><td><button type="button" onClick={()=>setDetail(row.station.key)} aria-label={"Geografische Details "+row.station.key.slice(0,12)}>Öffnen</button></td></tr>)}</tbody>
    </table></div>}
    {selected&&<section aria-label="Geografische Stationsdetails">
      <h3>{selected.station.name||"Unbenannte Station"}</h3>
      <dl><dt>Kennung</dt><dd><code>{selected.station.key}</code></dd><dt>Standort</dt><dd>{selected.station.lat}°, {selected.station.lon}°</dd><dt>Herkunft</dt><dd>{selected.source} · {selected.station.provenance==="local"?"Lokal":selected.station.provenance==="imported"?"Importiert (nicht live bestätigt)":"Nicht bestätigt"}</dd><dt>Luftlinie zur Referenz</dt><dd>{format.format(selected.distance)} km</dd></dl>
      <button type="button" onClick={()=>setDetail("")}>Details schließen</button>
    </section>}
  </section>;
}
