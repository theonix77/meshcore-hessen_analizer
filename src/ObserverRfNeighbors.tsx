import {useMemo,useState} from "react";
import {ObserverSignedGeoLoad} from "./ObserverSignedGeoLoad";
import {EvidenceCatalogLoad} from "./EvidenceCatalogLoad";
import {parseObserverLocations,type ObserverLocation} from "./observerGeoTargets";
import {rfNeighbors} from "./observerRfNeighbors";
import type {RfResult} from "./observerRfFleet";
import {download} from "./storage";

export function ObserverRfNeighbors({fleet}:{fleet:RfResult[]}){
 const [raw,setRaw]=useState(""),[authorized,setAuthorized]=useState(false),[locations,setLocations]=useState<ObserverLocation[]>([]);
 const [anchor,setAnchor]=useState(""),[radius,setRadius]=useState(25),[windowMHz,setWindowMHz]=useState(.25),[error,setError]=useState("");
 const candidates=fleet.filter(row=>locations.some(p=>p.observer_id===row.observer_id));
 const current=candidates.find(row=>row.observer_id===anchor);
 const currentLocation=locations.find(p=>p.observer_id===current?.observer_id);
 const rows=useMemo(()=>current?rfNeighbors(fleet,locations,current.observer_id,radius,windowMHz):[],[fleet,locations,current,radius,windowMHz]);
 const reset=(text="")=>{setRaw(text);setAuthorized(false);setLocations([]);setAnchor("");setError("");};
 const fmt=(n:number)=>n.toLocaleString("de-DE",{maximumFractionDigits:2});
 return <details className="panel rf-neighbor-review">
  <summary>RF-Profile geografisch vergleichen</summary>
  <p className="caption">Vergleicht zusätzlich zu den RF-Messwerten separat bestätigte Observer-Standorte. Nur exakte IDs, überschneidende Messintervalle, der gewählte Frequenzabstand und Luftlinienradius werden berücksichtigt. Das Standortprüfdatum belegt nicht die Position während eines früheren Messintervalls. Verschiedene Profile sind kein Beweis einer Fehlkonfiguration oder einer Funkverbindung.</p>
  <EvidenceCatalogLoad kind="geo" onLoad={reset}/>
  <ObserverSignedGeoLoad onLoad={reset}/>
  <label>Autorisierte Standorte für RF-Vergleich (JSON)<textarea rows={4} maxLength={65536} value={raw} onChange={e=>reset(e.target.value)}/></label>
  <label className="mhc-confirm"><input type="checkbox" checked={authorized} onChange={e=>{setAuthorized(e.target.checked);if(!e.target.checked){setLocations([]);setAnchor("");}}}/>Ich habe die Standortdaten für diesen Vergleich geprüft und bin zur Nutzung berechtigt.</label>
  <div className="actions"><button type="button" disabled={!authorized||!raw.trim()} onClick={()=>{
   setLocations([]);setAnchor("");setError("");
   try{setLocations(parseObserverLocations(raw));setRaw("");}catch(e){setError(e instanceof Error?e.message:"Standortdaten ungültig.");}
  }}>Standorte für RF-Vergleich übernehmen</button><button type="button" onClick={()=>reset()}>RF-Standorte verwerfen</button></div>
  {error&&<p role="alert">{error}</p>}
  {locations.length>0&&<>
   <p role="status">{candidates.length} von {fleet.length} RF-Messungen mit exakt zugeordneten Standortdaten.</p>
   <div className="filters">
    <label>RF-Bezugsobserver<select value={current?.observer_id??""} onChange={e=>setAnchor(e.target.value)}>
     <option value="">Observer auswählen</option>{candidates.map(row=><option key={row.observer_id} value={row.observer_id}>{row.observer_id} · {row.preset}</option>)}
    </select></label>
    <label>RF-Vergleichsradius<select value={radius} onChange={e=>setRadius(Number(e.target.value))}>{[5,10,25,50,100,200].map(n=><option key={n} value={n}>{n} km</option>)}</select></label>
    <label>Maximaler Frequenzabstand<select value={windowMHz} onChange={e=>setWindowMHz(Number(e.target.value))}>{[.1,.25,.5,1,5,10].map(n=><option key={n} value={n}>{fmt(n)} MHz</option>)}</select></label>
   </div>
   {current&&currentLocation&&<>
    <p className="caption">Bezugsprofil: {current.preset} (MHz/kHz/SF/CR). {rows.length} passende Observer; {rows.filter(r=>r.different_fields.length>0).length} mit unterschiedlichen Profilen.</p>
    <p className="caption">RF-Quelle: {current.source} · Standortquelle: {currentLocation.source}, geprüft am {currentLocation.verified_on}.</p>
    <div className="table-wrap"><table aria-label="Geografischer RF-Profilvergleich"><thead><tr><th>Observer</th><th>Luftlinie</th><th>Profil</th><th>Unterschiede</th><th>Überlappung (UTC)</th><th>Mess- und Standortquelle</th></tr></thead><tbody>
     {rows.map(r=><tr key={r.observer_id}><td>{r.observer_id}</td><td>{fmt(r.distance_km)} km</td><td>{r.preset}</td><td>{r.different_fields.join(", ")||"Identische Parameter"}</td><td>{r.overlap_start} – {r.overlap_end}</td><td>{r.rf_source} · {r.location_source}, geprüft am {r.location_verified_on}</td></tr>)}
    </tbody></table></div>
    {!rows.length&&<p className="empty">Keine verknüpften Vergleichsmessungen im gewählten Zeit-, Entfernungs- und Frequenzbereich.</p>}
    <button type="button" disabled={!rows.length} onClick={()=>download("observer-rf-profilvergleich.json",JSON.stringify({anchor:current.observer_id,anchor_preset:current.preset,anchor_rf_source:current.source,anchor_location_source:currentLocation.source,anchor_location_verified_on:currentLocation.verified_on,radius_km:radius,frequency_window_mhz:windowMHz,interpretation:"Autorisierte Standort- und RF-Messdaten; Luftlinie ist keine Funkverbindung.",rows},null,2))}>RF-Profilvergleich ohne Koordinaten exportieren</button>
   </>}
  </>}
 </details>;
}
