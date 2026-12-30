import{useEffect,useRef,useState}from "react";
import{adminApi}from "./adminApi";
import{download}from "./storage";
type Report={repeater_id:string;region:string;broker_source:string;reported_at:string;reported_scope_names:string[];name_case_preserved?:boolean;reported_wildcard:boolean};
type Result={source:string;enabled:boolean;rows:Report[]};
export function ObserverScopeReports({onOpenNode}:{onOpenNode?:(id:string)=>void}){
 const[data,setData]=useState<Result|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[query,setQuery]=useState("");
 const request=useRef(0);useEffect(()=>()=>{request.current++},[]);
 async function load(){
  const token=++request.current;setBusy(true);setError("");setData(null);
  try{
   const r=await adminApi<Result>("observer/scope-reports");
   if(r.source!=="authorized_mqtt_self_scope_reports"||typeof r.enabled!=="boolean"||!Array.isArray(r.rows)||!r.rows.every(row=>row&&/^[0-9a-f]{64}$/.test(row.repeater_id)&&typeof row.region==="string"&&typeof row.broker_source==="string"&&Number.isFinite(Date.parse(row.reported_at))&&Array.isArray(row.reported_scope_names)&&row.reported_scope_names.every(n=>typeof n==="string")&&typeof row.reported_wildcard==="boolean"&&(row.name_case_preserved===undefined||typeof row.name_case_preserved==="boolean")))throw Error("Ungültige Scope-Berichtsantwort.");
   if(request.current===token)setData(r);
  }catch(e){if(request.current===token)setError(e instanceof Error?e.message:"Scope-Berichte nicht verfügbar.");}finally{if(request.current===token)setBusy(false);}
 }
 const rows=(data?.rows??[]).filter(r=>[r.repeater_id,r.region,...r.reported_scope_names].some(s=>s.toLowerCase().includes(query.trim().toLowerCase())));
 return <section className="panel" aria-label="Gemeldete Repeater-Scope-Deklarationen">
  <h5>Automatisch gemeldete Repeater-Scope-Deklarationen</h5>
  <p className="caption">Nur Selbstberichte ausdrücklich autorisierter Observer mit exakt passender signaturgeprüfter Repeater-Identität, höchstens sieben Tage alt. Gemeldete Namen und Wildcard sind keine vollständige oder signierte Konfigurationsprüfung; fremde Nachbarberichte werden nicht gespeichert. Ohne verifizierte Codezuordnung erfolgt kein Soll-Ist-Abgleich zu Transportbytes.</p>
  <button type="button" disabled={busy} onClick={()=>void load()}>{busy?"Scope-Berichte werden geladen":"MQTT-Scope-Deklarationen laden"}</button>
  {error&&<p role="alert">{error}</p>}
  {data&&(!data.enabled?<p role="status">Scope-Berichtsaufnahme nicht konfiguriert oder deaktiviert.</p>:<>
   <label>Scope-Berichte filtern<input value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <p role="status">{rows.length} von {data.rows.length} gemeldeten Quellen.</p>
   {rows.length?<div className="table-wrap"><table aria-label="Automatische Scope-Berichte"><thead><tr><th>Repeater</th><th>Region/Brokerquelle</th><th>Berichtszeit</th><th>Gemeldete Scope-Namen</th><th>Wildcard gemeldet</th></tr></thead><tbody>{rows.map(r=><tr key={JSON.stringify([r.repeater_id,r.broker_source,r.region])}><td>{onOpenNode?<button type="button" onClick={()=>onOpenNode(r.repeater_id)}><code>{r.repeater_id}</code></button>:<code>{r.repeater_id}</code>}</td><td>{r.region} · <code>{r.broker_source}</code></td><td>{r.reported_at}</td><td>{r.reported_scope_names.join(", ")||"Keine Namen gemeldet"}{r.name_case_preserved!==true&&<p className="caption">Historischer Bericht: ursprüngliche Groß-/Kleinschreibung nicht belegt.</p>}</td><td>{r.reported_wildcard?"Ja":"Nicht gemeldet"}</td></tr>)}</tbody></table></div>:<p className="empty">Keine passenden aktuellen Selbstberichte.</p>}
   <button type="button" disabled={!rows.length} onClick={()=>download("observer-scope-selbstberichte.json",JSON.stringify({source:data.source,interpretation:"Gemeldete Selbstdeklarationen, kein Funk- oder Codevergleich",rows},null,2))}>Scope-Selbstberichte als JSON exportieren</button>
  </>)}
 </section>;
}
