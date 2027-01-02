import{useEffect,useRef,useState}from "react";
import{adminApi}from "./adminApi";
import{download}from "./storage";
import{scopeDeclarationGroups,type ScopeSelfReport as Report,type DeclarationState}from "./observerScopeDeclarationGroups";
type Result={source:string;enabled:boolean;rows:Report[]};
export function ObserverScopeReports({onOpenNode,repeaterId}:{onOpenNode?:(id:string)=>void;repeaterId?:string}){
 const[data,setData]=useState<Result|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[query,setQuery]=useState(""),[audit,setAudit]=useState(false),[scope,setScope]=useState(""),[hours,setHours]=useState(24),[onlyConflicts,setOnlyConflicts]=useState(false),[loadedAt,setLoadedAt]=useState(0);
 const request=useRef(0);useEffect(()=>()=>{request.current++},[]);
 async function load(){
  const token=++request.current;setBusy(true);setError("");setData(null);
  try{
   const r=await adminApi<Result>("observer/scope-reports"+(repeaterId===undefined?"":"?"+new URLSearchParams({repeater_id:repeaterId})));
   if(r.source!=="authorized_mqtt_self_scope_reports"||typeof r.enabled!=="boolean"||!Array.isArray(r.rows)||!r.rows.every(row=>row&&/^[0-9a-f]{64}$/.test(row.repeater_id)&&(repeaterId===undefined||row.repeater_id===repeaterId)&&typeof row.region==="string"&&typeof row.broker_source==="string"&&Number.isFinite(Date.parse(row.reported_at))&&Array.isArray(row.reported_scope_names)&&row.reported_scope_names.every(n=>typeof n==="string")&&typeof row.reported_wildcard==="boolean"&&(row.name_case_preserved===undefined||typeof row.name_case_preserved==="boolean")))throw Error("Ungültige Scope-Berichtsantwort.");
   if(request.current===token){setData(r);setLoadedAt(Date.now());}
  }catch(e){if(request.current===token)setError(e instanceof Error?e.message:"Scope-Berichte nicht verfügbar.");}finally{if(request.current===token)setBusy(false);}
 }
 const rows=(data?.rows??[]).filter(r=>[r.repeater_id,r.region,...r.reported_scope_names].some(s=>s.toLowerCase().includes(query.trim().toLowerCase())));
 const groups=scopeDeclarationGroups(data?.rows??[],scope.trim().replace(/^#/,""),hours,loadedAt).filter(g=>!onlyConflicts||g.state==="conflicting"||g.wildcard==="conflicting");
 const status:Record<DeclarationState,string>={declared:"Gemeldet",not_listed:"Nicht aufgelistet",conflicting:"Widersprüchliche Meldungen",unknown:"Nicht bestimmbar"};
 return <section className="panel" aria-label={repeaterId?"Scope-Deklarationen des Knotens":"Gemeldete Repeater-Scope-Deklarationen"}>
  <h5>{repeaterId?"Gemeldete Scope-Deklarationen dieses Repeaters":"Automatisch gemeldete Repeater-Scope-Deklarationen"}</h5>
  <p className="caption">Nur Selbstberichte ausdrücklich autorisierter Observer mit exakt passender signaturgeprüfter Repeater-Identität, höchstens sieben Tage alt. Gemeldete Namen und Wildcard sind keine vollständige oder signierte Konfigurationsprüfung; fremde Nachbarberichte werden nicht gespeichert. Ohne verifizierte Codezuordnung erfolgt kein Soll-Ist-Abgleich zu Transportbytes.</p>
  <button type="button" disabled={busy} onClick={()=>void load()}>{busy?"Scope-Berichte werden geladen":"MQTT-Scope-Deklarationen laden"}</button>
  {error&&<p role="alert">{error}</p>}
  {data&&(!data.enabled?<p role="status">Scope-Berichtsaufnahme nicht konfiguriert oder deaktiviert.</p>:<>
   <label>Scope-Berichte filtern<input value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <p role="status">{rows.length} von {data.rows.length} gemeldeten Quellen.</p>
   {rows.length?<div className="table-wrap"><table className="observer-scope-report-table" aria-label="Automatische Scope-Berichte"><thead><tr><th>Repeater</th><th>Region/Brokerquelle</th><th>Berichtszeit</th><th>Gemeldete Scope-Namen</th><th>Wildcard gemeldet</th></tr></thead><tbody>{rows.map(r=><tr key={JSON.stringify([r.repeater_id,r.broker_source,r.region])}><td>{onOpenNode?<button type="button" onClick={()=>onOpenNode(r.repeater_id)}><code>{r.repeater_id}</code></button>:<code>{r.repeater_id}</code>}</td><td>{r.region} · <code>{r.broker_source}</code></td><td>{r.reported_at}</td><td>{r.reported_scope_names.join(", ")||"Keine Namen gemeldet"}{r.name_case_preserved!==true&&<p className="caption">Historischer Bericht: ursprüngliche Groß-/Kleinschreibung nicht belegt.</p>}</td><td>{r.reported_wildcard?"Ja":"Nicht gemeldet"}</td></tr>)}</tbody></table></div>:<p className="empty">Keine passenden aktuellen Selbstberichte.</p>}
   <div className="actions"><button type="button" aria-expanded={audit} onClick={()=>setAudit(v=>!v)}>{audit?"Regionsdeklarationen schließen":"Benannte Regionsdeklarationen vergleichen"}</button></div>
   {audit&&<section aria-label="Regionsdeklarationen je Repeater">
    <p className="caption">Case-sensitiver Abgleich der gemeldeten Namen je Repeater und Zeitfenster. Abweichende Selbstberichte sind Prüfhinweise, keine nachgewiesenen Konfigurationsfehler. Alte Berichte ohne belegte Schreibweise werden für die Namensprüfung nicht gewertet.</p>
    <div className="filters"><label>Exakter öffentlicher Scope-Name<input maxLength={33} value={scope} onChange={e=>setScope(e.target.value)}/></label>
    <label>Zeitraum der Selbstberichte<select value={hours} onChange={e=>setHours(Number(e.target.value))}>{[1,6,24,168].map(h=><option key={h} value={h}>{h} h</option>)}</select></label>
    <label className="check"><input type="checkbox" checked={onlyConflicts} onChange={e=>setOnlyConflicts(e.target.checked)}/> Nur abweichende Berichte</label></div>
    <p role="status">{groups.length} Repeater im gewählten Berichtsausschnitt.</p>
    {groups.length>0&&<div className="table-wrap"><table className="observer-scope-report-table" aria-label="Regionsdeklarationen je Repeater"><thead><tr><th>Repeater</th><th>Scope</th><th>Wildcard</th><th>Quellen / Belegzeit</th></tr></thead><tbody>{groups.map(g=><tr key={g.repeater_id}><td><code>{g.repeater_id}</code></td><td>{status[g.state]}{g.excluded_case>0&&<small> · {g.excluded_case} ohne belegte Schreibweise</small>}</td><td>{status[g.wildcard]}</td><td>{g.reports.length} · {g.newest}</td></tr>)}</tbody></table></div>}
    <button type="button" disabled={!groups.length} onClick={()=>download("regionsdeklarationen.json",JSON.stringify({scope:scope.trim().replace(/^#/,""),hours,measured_until:new Date(loadedAt).toISOString(),interpretation:"Selbstberichte, keine bestätigte Weiterleitung.",groups},null,2))}>Regionsdeklarationen als JSON exportieren</button>
   </section>}
   <button type="button" disabled={!rows.length} onClick={()=>download("observer-scope-selbstberichte.json",JSON.stringify({source:data.source,interpretation:"Gemeldete Selbstdeklarationen, kein Funk- oder Codevergleich",rows},null,2))}>Scope-Selbstberichte als JSON exportieren</button>
  </>)}
 </section>;
}
