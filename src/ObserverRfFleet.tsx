import {useMemo,useState} from "react";
import {EvidenceCatalogLoad} from "./EvidenceCatalogLoad";
import {ObserverRfStatus} from "./ObserverRfStatus";
import {ObserverRfNeighbors} from "./ObserverRfNeighbors";
import {parseRfSamples,rfFleet,type RfSample} from "./observerRfFleet";

export function ObserverRfFleet({observerIds,onOpenObserver}:{observerIds:string[];onOpenObserver?:(id:string)=>void}){
 const [raw,setRaw]=useState(""),[authorized,setAuthorized]=useState(false),[samples,setSamples]=useState<RfSample[]>([]);
 const [error,setError]=useState(""),[query,setQuery]=useState(""),[profile,setProfile]=useState("");
 const fleet=useMemo(()=>rfFleet(samples,observerIds),[samples,observerIds]);
 const profiles=[...new Set(fleet.map(r=>r.preset))].sort();
 const rows=fleet.filter(r=>(!profile||r.preset===profile)&&r.observer_id.toLocaleLowerCase("de-DE").includes(query.trim().toLocaleLowerCase("de-DE")));
 function clear(){setSamples([]);setRaw("");setAuthorized(false);setError("");setProfile("");setQuery("");}
 function load(){
  if(!authorized)return;
  setSamples([]);setError("");setProfile("");
  try{setSamples(parseRfSamples(raw));setRaw("");}
  catch(e){setError(e instanceof Error?e.message:"RF-Daten konnten nicht gelesen werden.");}
 }
 function download(){
  const url=URL.createObjectURL(new Blob([JSON.stringify({source:"operator_declared_rf_samples",interpretation:"Gemeldete Messintervalle, keine Ableitung aus MQTT-Empfängen oder regulatorische Bewertung.",rows},null,2)],{type:"application/json"}));
  const a=document.createElement("a");a.href=url;a.download="observer-rf-airtime.json";a.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 const fmt=(n:number)=>n.toLocaleString("de-DE",{maximumFractionDigits:3});
 return <section className="panel" aria-label="Observer-Funkparameter und Airtime">
  <h4>Funkparameter und TX-Airtime</h4>
  <ObserverRfStatus onOpenObserver={onOpenObserver}/>
  <p className="caption">Nur tatsächlich gemessene und ausdrücklich zur Auswertung freigegebene Parameter je Observer verwenden. Ein Datensatz beschreibt eine eindeutige Kennung, ein abgeschlossenes Messintervall, die darin gültigen RF-Parameter und optional die tatsächlich gemessene Sendezeit in Millisekunden. Empfangsanzahlen, RSSI und SNR sind keine TX-Airtime-Messung.</p>
  <EvidenceCatalogLoad kind="rf" onLoad={text=>{setRaw(text);setAuthorized(false);setSamples([]);setError("");}}/>
  <label>Autorisierte Messdaten als JSON einfügen<textarea rows={5} maxLength={100000} autoComplete="off" value={raw}
   placeholder='[{"observer_id":"KENNUNG","source":"Messquelle","start":"JJJJ-MM-TTThh:mm:ssZ","end":"JJJJ-MM-TTThh:mm:ssZ","frequency_mhz":0,"bandwidth_khz":0,"sf":0,"cr":0,"tx_airtime_ms":0}]'
   onChange={e=>{setRaw(e.target.value);setAuthorized(false);setSamples([]);setError("");}}/></label>
  <label className="mhc-confirm"><input type="checkbox" checked={authorized} onChange={e=>{setAuthorized(e.target.checked);if(!e.target.checked)setSamples([]);}}/>
   Ich bin zur Nutzung berechtigt und habe die Herkunft der Parameter und gegebenenfalls die tatsächliche TX-Messung geprüft.
  </label>
  <p className="caption">Frequenz in MHz, Bandbreite in kHz, SF 5–12, CR als Nenner 5–8 (4/CR). Ohne gemessene Sendezeit das Feld tx_airtime_ms weglassen. Höchstens 200 Datensätze, je Observer eine eindeutige Messung, Intervall maximal sieben Tage. Lokale Eingaben werden nicht übertragen. Der zentral freigegebene Katalog kann alternativ geladen werden.</p>
  <div className="actions"><button type="button" disabled={!authorized||!raw.trim()} onClick={load}>RF-Messdaten auswerten</button><button type="button" onClick={clear}>Messdaten löschen</button></div>
  {error&&<p role="alert">{error}</p>}
  {samples.length>0&&<>
   <p role="status">{fleet.length} von {samples.length} Datensätzen passen exakt zu den aktuell gefilterten und geladenen Observern. {fleet.filter(r=>r.tx_percent!==null).length} mit TX-Messung.</p>
   <div className="filters"><label>Observer suchen<input value={query} maxLength={200} onChange={e=>setQuery(e.target.value)}/></label>
    <label>Funkprofil (MHz/kHz/SF/CR)<select value={profile} onChange={e=>setProfile(e.target.value)}>
     <option value="">Alle Profile</option>{profiles.map(p=><option key={p} value={p}>{p}</option>)}
    </select></label></div>
   <div className="table-wrap"><table aria-label="RF-Flottenvergleich"><thead><tr><th>Observer</th><th>Frequenz / BW</th><th>SF / CR</th><th>TX-Zeit</th><th>TX-Zeitanteil</th><th>Messintervall (UTC)</th><th>Herkunft</th></tr></thead>
    <tbody>{rows.map(r=><tr key={r.observer_id}><td>{onOpenObserver?<button type="button" onClick={()=>onOpenObserver(r.observer_id)}>{r.observer_id}</button>:r.observer_id}</td>
     <td>{fmt(r.frequency_mhz)} MHz / {fmt(r.bandwidth_khz)} kHz</td><td>SF {r.sf} / 4/{r.cr}</td>
     <td>{r.tx_airtime_ms===undefined?"Nicht gemessen":fmt(r.tx_airtime_ms/1000)+" s"}</td>
     <td>{r.tx_percent===null?"Nicht bestimmbar":fmt(r.tx_percent)+" %"}</td><td>{r.start} – {r.end}</td><td>{r.source}</td></tr>)}</tbody>
   </table></div>
   {!rows.length&&<p className="empty">Keine passenden RF-Messdatensätze im aktuellen Filter.</p>}
   <button type="button" disabled={!rows.length} onClick={download}>Gefilterte RF-Auswertung als JSON exportieren</button>
   <ObserverRfNeighbors fleet={fleet}/>
   <p className="caption">TX-Zeitanteil = gemessene Sendemillisekunden / gemessene Intervalllänge. Unterschiedliche Intervalle sind nicht automatisch vergleichbar. Die Anzeige ist keine gesetzliche Duty-Cycle-Prüfung, keine Kanalbelegung und keine Messung der gesamten Funkflotte.</p>
  </>}
 </section>;
}
