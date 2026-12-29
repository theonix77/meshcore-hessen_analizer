import {useEffect,useRef,useState} from "react";
import {adminApi} from "./adminApi";
import {download} from "./storage";
type RFStatus={observer_id:string;region:string;broker_source:string;reported_at:string;profile:{frequency_mhz:number;bandwidth_khz:number;sf:number;cr:number};uptime_secs?:number;tx_air_secs?:number;interval_seconds?:number;tx_delta_seconds?:number;tx_percent?:number;interval_start?:string};
type Result={enabled:boolean;source:string;rows:RFStatus[]};
const valid=(x:RFStatus)=>x&&typeof x.observer_id==="string"&&typeof x.region==="string"&&typeof x.broker_source==="string"&&Number.isFinite(Date.parse(x.reported_at))&&x.profile&&[x.profile.frequency_mhz,x.profile.bandwidth_khz,x.profile.sf,x.profile.cr].every(Number.isFinite);
export function ObserverRfStatus({onOpenObserver}:{onOpenObserver?:(id:string)=>void}){
 const[data,setData]=useState<Result|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[search,setSearch]=useState(""),[profile,setProfile]=useState("");
 const request=useRef(0);useEffect(()=>()=>{request.current++},[]);
 async function load(){
  const token=++request.current;setBusy(true);setError("");setData(null);
  try{
   const response=await adminApi<Result>("observer/rf-status");
   if(response.source!=="authorized_mqtt_reported_status"||typeof response.enabled!=="boolean"||!Array.isArray(response.rows)||!response.rows.every(valid))throw Error("Ungültige Statusantwort.");
   if(request.current===token)setData(response);
  }catch(e){if(request.current===token)setError(e instanceof Error?e.message:"Statusdaten nicht verfügbar.");}finally{if(request.current===token)setBusy(false);}
 }
 const preset=(x:RFStatus)=>[x.profile.frequency_mhz,x.profile.bandwidth_khz,x.profile.sf,x.profile.cr].join("/");
 const presets=[...new Set(data?.rows.map(preset)??[])];
 const rows=(data?.rows??[]).filter(r=>(!profile||preset(r)===profile)&&r.observer_id.toLowerCase().includes(search.trim().toLowerCase()));
 const fmt=(n:number|undefined)=>typeof n==="number"&&Number.isFinite(n)?n.toLocaleString("de-DE",{maximumFractionDigits:2}):"—";
 return <section className="panel" aria-label="Gemeldete MQTT-Funkparameter">
  <h5>Automatisch erfasste Observer-Statusberichte</h5>
  <p className="caption">Separat freigegebene MQTT-Statusquelle. Die Funkparameter und kumulativen Zähler sind Meldungen der erlaubten Broker-Quelle, keine unabhängig verifizierten Funkmesswerte. Maximal 24 Stunden, keine Rohdaten.</p>
  <button type="button" onClick={()=>void load()} disabled={busy}>{busy?"Statusberichte werden geladen":"MQTT-Statusberichte laden"}</button>
  {error&&<p role="alert">{error}</p>}
  {data&&(!data.enabled?<p role="status">RF-Statusaufnahme nicht konfiguriert oder deaktiviert.</p>:<>
   <p role="status">{rows.length} von {data.rows.length} Statusquellen im Filter.</p>
   <div className="filters"><label>Status-Observer suchen<input value={search} onChange={e=>setSearch(e.target.value)}/></label><label>Gemeldetes Funkprofil<select value={profile} onChange={e=>setProfile(e.target.value)}><option value="">Alle Profile</option>{presets.map(p=><option key={p}>{p}</option>)}</select></label></div>
   {rows.length?<div className="table-wrap"><table aria-label="Automatische RF-Statusberichte"><thead><tr><th>Observer / Region</th><th>Brokerquelle</th><th>Berichtszeit</th><th>MHz / kHz / SF / CR</th><th>Uptime / TX gesamt (s)</th><th>Intervall / TX-Delta (s)</th><th>Gemeldeter TX-Anteil</th></tr></thead><tbody>
    {rows.map(r=><tr key={JSON.stringify([r.observer_id,r.region,r.broker_source])}><td>{onOpenObserver?<button type="button" onClick={()=>onOpenObserver(r.observer_id)}>{r.observer_id}</button>:r.observer_id} · {r.region}</td><td><code>{r.broker_source}</code></td><td>{r.reported_at}</td><td>{preset(r)}</td><td>{fmt(r.uptime_secs)} / {fmt(r.tx_air_secs)}</td><td>{fmt(r.interval_seconds)} / {fmt(r.tx_delta_seconds)}{r.interval_start&&<div>{r.interval_start}</div>}</td><td>{r.tx_percent===undefined?"Nicht bestimmbar":fmt(r.tx_percent)+" %"}</td></tr>)}</tbody></table></div>:<p className="empty">Keine passenden aktuellen Statusberichte vorhanden.</p>}
   <button type="button" disabled={!rows.length} onClick={()=>download("observer-mqtt-rf-status.json",JSON.stringify({source:data.source,interpretation:"Gemeldete Zähler; kein unabhängiger Mess- oder Duty-Cycle-Nachweis",rows},null,2),"application/json")}>Statusberichte als JSON exportieren</button>
   <p className="caption">TX-Anteil nur aus zwei frischen, zeitlich plausiblen kumulativen Zählerständen derselben Quelle mit übereinstimmenden gemeldeten Profilen. Neustart, Sprung, fehlende Zähler oder längere Lücke bleiben unbekannt. Zwischenzeitliche Profilwechsel können nicht ausgeschlossen werden.</p>
  </>)}
 </section>;
}
