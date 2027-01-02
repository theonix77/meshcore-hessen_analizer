import {useEffect,useRef,useState} from "react";
import {adminApi} from "./adminApi";
import {ObserverNodeDetail} from "./ObserverNodeDetail";
import {ObserverScopeReports} from "./ObserverScopeReports";
import {EvidenceCatalogLoad} from "./EvidenceCatalogLoad";
import {evaluateScope,parseScopeDeclarations,type ScopeDeclaration,type ScopeAnchor} from "./observerScopeAudit";

const limitation="Deklarationen stammen aus einer separat autorisierten Repeater-Konfiguration. Der Abgleich verwendet nur ausdrücklich zugeordnete MariaDB-Paketbelege mit eindeutiger signaturgeprüfter Präfixauflösung und passendem Zeitfenster. Eine Pfadzuordnung beweist weder Weiterleitung noch die tatsächlich angewandte Scope- oder Wildcard-Konfiguration. Nicht beobachtet bedeutet nicht blockiert.";

export function ObserverScopeAudit({onOpenObservation}:{onOpenObservation?:(id:string)=>void}){
 const [selectedScopeRepeater,setSelectedScopeRepeater]=useState<string|null>(null);
 const [raw,setRaw]=useState(""),[authorized,setAuthorized]=useState(false),[hours,setHours]=useState(24);
 const [decl,setDecl]=useState<ScopeDeclaration[]>([]),[anchors,setAnchors]=useState(new Map<string,ScopeAnchor>());
 const [end,setEnd]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [candidateNotes,setCandidateNotes]=useState<Record<string,string>>({});
 const [loadedHours,setLoadedHours]=useState(24);
 const [query,setQuery]=useState(""),[onlyHints,setOnlyHints]=useState(false);
 const request=useRef<AbortController|null>(null);
 useEffect(()=>()=>request.current?.abort(),[]);
 function clear(){request.current?.abort();request.current=null;setBusy(false);setDecl([]);setAnchors(new Map());setEnd(0);setError("");setCandidateNotes({});}
 async function run(){
  if(busy||!authorized)return;
  clear();
  const until=Date.now();
  let parsed:ScopeDeclaration[];
  try{parsed=parseScopeDeclarations(raw,until);}catch(e){setError(e instanceof Error?e.message:"Ungültige Deklarationen.");return;}
  const controller=new AbortController();request.current=controller;setBusy(true);
  const rows=new Map<string,ScopeAnchor>();
  try{
   // A bounded serial set of explicitly selected anchors; no public query or
   // automatic harvesting. Existing admin API checks role and session.
   const manualIds=new Set(parsed.flatMap(d=>d.observation_ids));
   const notes:Record<string,string>={};
   let remaining=20-manualIds.size;
   const pending=parsed.filter(d=>!d.observation_ids.length);
   for(let index=0;index<pending.length;index++){
    const d=pending[index];
    const limit=Math.min(20,Math.floor(remaining/(pending.length-index)));
    if(limit<1){notes[d.repeater_id]="Belegbudget ausgeschöpft. Bitte kleinere Gruppen auswerten.";continue;}
    const params=new URLSearchParams({id:d.repeater_id,hours:String(hours),limit:String(limit),declared_at:d.declared_at});
    const result=await adminApi<{node_id:string;window_hours:number;ids:string[];truncated:boolean}>("observer/scope-candidates?"+params.toString(),{signal:controller.signal});
    if(controller.signal.aborted)return;
    if(result?.node_id!==d.repeater_id||result.window_hours!==hours||!Array.isArray(result.ids)||result.ids.length>limit||
     new Set(result.ids).size!==result.ids.length||typeof result.truncated!=="boolean"||
     !result.ids.every(id=>typeof id==="string"&&/^[1-9]\d{0,19}$/.test(id)&&BigInt(id)<=18446744073709551615n))throw Error("Ungültige Scope-Kandidatenantwort.");
    d.observation_ids=result.ids;remaining-=result.ids.filter(id=>!manualIds.has(id)).length;
    result.ids.forEach(id=>manualIds.add(id));
    notes[d.repeater_id]=result.truncated?"Zentrale Kandidatensuche begrenzt; weitere Belege vorhanden.":result.ids.length?"Zentral gefundene Kandidaten; Einzelprüfung folgt.":"Keine passenden zentralen Flood-Kandidaten.";
   }
   const ids=[...manualIds];
   for(const id of ids){
    const row=await adminApi<ScopeAnchor>("observer/receipts?id="+encodeURIComponent(id),{signal:controller.signal});
    if(controller.signal.aborted)return;
    if(!row||row.anchor_id!==id)throw Error("Unerwartete Empfangsbeleg-Antwort.");
    rows.set(id,row);
   }
   if(!controller.signal.aborted){setAnchors(rows);setDecl(parsed);setEnd(until);setLoadedHours(hours);setCandidateNotes(notes);setRaw("");}
  }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:"Belegabruf fehlgeschlagen.")}
  finally{if(request.current===controller){request.current=null;setBusy(false);}}
 }
 const results=decl.map(d=>evaluateScope(d,anchors,end-hours*3600000,end))
  .filter(r=>(!query.trim()||[r.declaration.repeater_id,r.declaration.source,...r.declaration.scope_codes,...r.observed_codes].some(v=>v.toLowerCase().includes(query.trim().toLowerCase())))&&
   (!onlyHints||(r.comparable>0&&(r.not_observed.length>0||r.undeclared_observed.length>0||r.wildcard_hint))))
  .sort((a,b)=>Number(b.wildcard_hint)-Number(a.wildcard_hint)||b.undeclared_observed.length-a.undeclared_observed.length||b.not_observed.length-a.not_observed.length);
 function download(){
  const url=URL.createObjectURL(new Blob([JSON.stringify({window_hours:hours,measured_until:new Date(end).toISOString(),candidate_search_hours:loadedHours,candidate_notes:Object.fromEntries(results.filter(r=>candidateNotes[r.declaration.repeater_id]).map(r=>[r.declaration.repeater_id,candidateNotes[r.declaration.repeater_id]])),limitation,results},null,2)],{type:"application/json"}));
  const link=document.createElement("a");link.href=url;link.download="scope-soll-ist-audit.json";link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <section className="panel" aria-label="Repeater-Scope-Soll-Ist-Audit">
  <h4>Repeater-Scope-Soll-Ist-Audit</h4>
  <p className="caption">{limitation}</p>
  <ObserverScopeReports onOpenNode={setSelectedScopeRepeater}/>
  {selectedScopeRepeater&&<ObserverNodeDetail id={selectedScopeRepeater} hours={hours} onClose={()=>setSelectedScopeRepeater(null)} onOpenObservation={onOpenObservation} onOpenNode={setSelectedScopeRepeater}/>}
  <EvidenceCatalogLoad kind="scope" disabled={busy} onLoad={text=>{clear();setRaw(text);setAuthorized(false);}}/>
  <label>Autorisierte Scope-Deklarationen mit gespeicherten Empfangs-IDs als JSON einfügen<textarea rows={6} maxLength={100000} autoComplete="off"
   value={raw} onChange={e=>{clear();setRaw(e.target.value);setAuthorized(false);}}/></label>
  <p className="caption">Je Datensatz: repeater_id (64-stellige SHA-256-Pseudonymkennung aus dem Node-Detail), source, declared_at (UTC, ISO 8601), scope_codes (Liste der exakt erwarteten 4-stelligen Hex-Transportcode-1-Bytefolgen in Serverdarstellung), wildcard (true/false), observation_ids (Liste ausdrücklich zugeordneter dezimaler Empfangs-IDs als Strings; [] sucht stattdessen begrenzt nach passenden Kandidaten in der zentralen Datenbank). Keine Scope-Namen aus dem Transportcode erraten. Bis zu 20 Repeater und 20 unterschiedliche Empfangsbelege.</p>
  <label><input type="checkbox" checked={authorized} onChange={e=>{setAuthorized(e.target.checked);if(!e.target.checked)clear();}}/> Ich bin zur Nutzung berechtigt, habe die Deklaration samt Repeater-Zuordnung geprüft und bestätige ihre Gültigkeit für den Vergleichszeitraum.</label>
  <label>Suchzeitraum für zentrale Kandidaten<select value={hours} onChange={e=>setHours(Number(e.target.value))} disabled={busy}>{[1,6,24,168].map(h=><option key={h} value={h}>{h} Stunden</option>)}</select></label>
  <div className="actions"><button type="button" disabled={!authorized||!raw.trim()||busy} onClick={()=>void run()}>Gespeicherte Scope-Belege vergleichen</button><button type="button" onClick={()=>{clear();setRaw("");setAuthorized(false);}}>Audit-Daten löschen</button></div>
  {busy&&<p role="status">Gespeicherte Paketbelege werden abgerufen.</p>}
  {error&&<p role="alert">{error}</p>}
  {decl.length>0&&<>
   <div className="filters"><label>Beobachtungsfenster<select value={hours} onChange={e=>setHours(Number(e.target.value))}>{[1,6,24,168].map(h=><option key={h} value={h}>{h} Stunden</option>)}</select></label>
    <label>Repeater, Quelle oder Scope-Code suchen<input maxLength={160} value={query} onChange={e=>setQuery(e.target.value)}/></label>
    <label><input type="checkbox" checked={onlyHints} onChange={e=>setOnlyHints(e.target.checked)}/> Nur Prüfhinweise</label></div>
   <p role="status">{results.length} von {decl.length} Deklarationen · Belegstand {new Date(end).toLocaleString("de-DE")}. Zentrale Suchgrundlage: {loadedHours} Stunden; eine Erweiterung des Anzeigefensters lädt keine neuen Belege.</p>
   <div className="table-wrap"><table aria-label="Scope-Audit je Repeater"><thead><tr><th>Repeater / Quelle</th><th>Soll-Codes</th><th>Im Pfad beobachtet</th><th>Prüfhinweise</th><th>Belege</th></tr></thead>
    <tbody>{results.map(r=><tr key={r.declaration.repeater_id}><td><code>{r.declaration.repeater_id}</code><p>{r.declaration.source} · {r.declaration.declared_at}</p></td>
     <td>{r.declaration.scope_codes.join(", ")||"Keine"} · Wildcard {r.declaration.wildcard?"deklariert":"nicht deklariert"}</td>
     <td>{r.observed_codes.join(", ")||"Keine zuordenbaren Codes"}</td>
     <td>{r.comparable===0?"Keine vergleichbaren Belege":<><p>Nicht beobachtet: {r.not_observed.join(", ")||"—"}</p><p>Nicht deklariert: {r.undeclared_observed.join(", ")||"—"}</p>{r.wildcard_hint&&<p>Unscoped Flood im Pfad trotz nicht deklarierter Wildcard – prüfen.</p>}</>}</td>
     <td>{r.comparable} vergleichbar · {r.excluded} ausgeschlossen{candidateNotes[r.declaration.repeater_id]&&<p>{candidateNotes[r.declaration.repeater_id]}</p>}
      <details><summary>Einzelbelege</summary>{r.evidence.map(e=><p key={e.id}>{onOpenObservation?<button type="button" onClick={()=>onOpenObservation(e.id)}>Beleg {e.id}</button>:e.id}: {e.detail}</p>)}</details></td></tr>)}</tbody></table></div>
   <button type="button" disabled={!results.length} onClick={download}>Gefiltertes Scope-Audit als JSON exportieren</button>
  </>}
 </section>;
}
