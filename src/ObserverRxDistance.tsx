import {useMemo,useState} from "react";
import {EvidenceCatalogLoad} from "./EvidenceCatalogLoad";
import {ObserverSignedGeoLoad} from "./ObserverSignedGeoLoad";
import {parseObserverLocations,type ObserverLocation} from "./observerGeoTargets";
import {observerRxDistance,type RxPoint} from "./observerRxDistance";
import {download} from "./storage";

export function ObserverRxDistance({observerId,points,truncated,onOpenNode}:{observerId:string;points:RxPoint[];truncated:boolean;onOpenNode?:(id:string)=>void}){
 const[raw,setRaw]=useState(""),[authorized,setAuthorized]=useState(false),[origin,setOrigin]=useState<ObserverLocation|null>(null),[error,setError]=useState(""),[radius,setRadius]=useState(100),[query,setQuery]=useState("");
 const reset=(text="")=>{setRaw(text);setAuthorized(false);setOrigin(null);setError("");};
 const rows=useMemo(()=>origin?observerRxDistance(origin,points,radius).filter(r=>[r.id,r.name??""].some(s=>s.toLowerCase().includes(query.trim().toLowerCase()))):[],[origin,points,radius,query]);
 const fmt=(n:number|undefined)=>typeof n==="number"&&Number.isFinite(n)?n.toLocaleString("de-DE",{maximumFractionDigits:2}):"—";
 return <details className="panel" aria-label="Geografische Empfangsdistanzen">
  <summary>Geografische Empfangsdistanzen vergleichen</summary>
  <p className="caption">Nur gespeicherte signaturgeprüfte ADVERT-Punkte dieses Observers und ein ausdrücklich geprüfter Bezugsstandort mit identischer Observer-Kennung. Luftlinien zu gemeldeten Koordinaten, keine direkten Funkstrecken oder tatsächliche Funkreichweite. Die Standortangabe kann zeitlich vom Empfang abweichen.</p>
  <EvidenceCatalogLoad kind="geo" onLoad={reset}/><ObserverSignedGeoLoad onLoad={reset}/>
  <label>Autorisierte Standortdaten für Empfangsdistanzen (JSON)<textarea value={raw} maxLength={65536} rows={3} onChange={e=>reset(e.target.value)}/></label>
  <label className="mhc-confirm"><input type="checkbox" checked={authorized} onChange={e=>{setAuthorized(e.target.checked);if(!e.target.checked)setOrigin(null);}}/> Ich habe den Bezugsstandort und die Nutzungsberechtigung geprüft.</label>
  <div className="actions"><button type="button" disabled={!authorized||!raw.trim()} onClick={()=>{setOrigin(null);setError("");try{const match=parseObserverLocations(raw).find(x=>x.observer_id===observerId);if(!match)throw Error("Keine exakt passende Observer-Kennung.");setOrigin(match);setRaw("");}catch(e){setError(e instanceof Error?e.message:"Standort ungültig.");}}}>Bezugsstandort übernehmen</button><button type="button" onClick={()=>reset()}>Bezugsstandort verwerfen</button></div>
  {error&&<p role="alert">{error}</p>}
  {origin&&<><p role="status">{rows.length} passende Koordinatenbelege im Umkreis. {truncated?"Ausgangsdaten auf die 250 häufigsten Koordinatengruppen begrenzt.":""}</p>
   <p className="caption">Bezugsquelle: {origin.source} · geprüft {origin.verified_on}</p>
   <div className="filters"><label>Entfernungsradius<select value={radius} onChange={e=>setRadius(Number(e.target.value))}>{[5,10,25,50,100,200,500,1000].map(n=><option key={n} value={n}>{n} km</option>)}</select></label><label>Node oder Kennung filtern<input value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
   {rows.length?<div className="table-wrap"><table aria-label="Beobachtete geografische Distanzen"><thead><tr><th>Node</th><th>Luftlinie</th><th>Empfänge</th><th>Ø RSSI/SNR</th><th>Letzter gespeicherter Empfang</th></tr></thead><tbody>{rows.map((r,i)=><tr key={r.id+":"+i}><td>{onOpenNode?<button type="button" onClick={()=>onOpenNode(r.id)}>{r.name||r.id}</button>:r.name||r.id}</td><td>{fmt(r.distance_km)} km</td><td>{r.observations}</td><td>{fmt(r.average_rssi)} dBm / {fmt(r.average_snr)} dB</td><td>{new Date(r.last_seen).toLocaleString("de-DE")}</td></tr>)}</tbody></table></div>:<p className="empty">Keine räumlich passenden Belege.</p>}
   <button type="button" disabled={!rows.length} onClick={()=>download("observer-empfangsdistanzen.json",JSON.stringify({observer_id:observerId,source:origin.source,verified_on:origin.verified_on,radius_km:radius,truncated,interpretation:"Luftlinien zu gemeldeten ADVERT-Punkten; kein Funkstreckenbeleg",rows},null,2))}>Distanzen ohne Koordinaten exportieren</button>
  </>}
 </details>;
}
