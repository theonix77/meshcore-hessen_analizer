import {useState} from "react";
import {ObserverPathTrie} from "./ObserverPathTrie";
import {adminApi} from "./adminApi";
import {compareObservedPaths,observedPathCandidateCsv} from "./observedPathCandidates";

type Candidate={
 id:string;observer_id:string;received_at:string;offset_ms:number;
 exact_frame:boolean;route_type?:number;path_hashes:string[];
};
type Result={
 anchor_id:string;available:boolean;window_seconds:number;candidate_count:number;
 truncated:boolean;changed_only:boolean;candidates:Candidate[];evidence:string;trace_target?:boolean;
};

/** Deliberately user-triggered. Only existing protected database metadata
 * is read. An unchanged payload across different paths is NOT a proven link. */
export function ObserverPathCandidates({observationId,anchorPath,onOpenObservation}:{observationId:string;anchorPath:string[];onOpenObservation?:(id:string)=>void}){
 const[data,setData]=useState<Result|null>(null);
 const[loading,setLoading]=useState(false);
 const[error,setError]=useState("");
 const[onlyChanged,setOnlyChanged]=useState(false);
 async function load(){
  if(loading)return;
  setLoading(true);setError("");setData(null);
  try{
   const x=await adminApi<Result>("observer/path-candidates?id="+observationId+(onlyChanged?"&changed_only=1":""));
   if(!x||x.anchor_id!==observationId||!Array.isArray(x.candidates)||
    typeof x.available!=="boolean"||typeof x.candidate_count!=="number"||
    x.changed_only!==onlyChanged||
    !x.candidates.every(y=>y&&Array.isArray(y.path_hashes)&&typeof y.observer_id==="string"))
    throw Error("Unvollständige Antwort zur Pfadvariantenanalyse.");
   setData(x);
  }catch(e){setError(e instanceof Error?e.message:String(e))}
  finally{setLoading(false)}
 }
 const displayed=data?.candidates??[];
 function exportCsv(){
  if(!displayed.length)return;
  const blob=new Blob([observedPathCandidateCsv(anchorPath,displayed,data?.trace_target===true)],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const link=document.createElement("a");
  link.href=url;link.download="observer-pfadkandidaten-"+observationId+".csv";link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <div className="panel" aria-label="Mögliche Paketpfadvarianten">
  <h5>Mögliche Pfadvarianten bei gleichem Paketinhalt</h5>
  <p className="caption">Der exakte Frame-Vergleich oben benötigt identische Rohpakete. Bei verändertem Routingpfad kann derselbe verschlüsselte Paketinhalt trotzdem vorkommen. Pfadkandidaten werden gesondert berechnet und sind kein Beweis einer Funkstrecke, Sendung oder Zustellung.</p>
  <label><input type="checkbox" checked={onlyChanged} disabled={loading} onChange={e=>{setOnlyChanged(e.target.checked);setData(null);setError("");}}/> Nur abweichende Funkframes anzeigen (serverseitig)</label>
  <button type="button" disabled={loading} onClick={()=>void load()}>{loading?"Pfadvarianten werden geprüft":"Pfadvarianten aus geschützten Empfangsdaten prüfen"}</button>
  {error&&<p role="status">{error}</p>}
  {data&&<><p role="status">{data.available?data.candidate_count+" zusätzliche Paketbeobachtung(en) mit gleicher pfadunabhängiger Kennung innerhalb von ±"+data.window_seconds+" Sekunden.":"Für diese Beobachtung ist keine pfadunabhängige Kennung gespeichert."}</p>
   <p className="caption">{data.evidence}</p>
   
   <button type="button" disabled={!displayed.length} onClick={exportCsv}>Angezeigte Pfadkandidaten als CSV exportieren</button>
   {data.truncated&&<p role="status">Nur die ersten {data.candidates.length} Kandidaten werden angezeigt. Die Suche ist serverseitig begrenzt.</p>}
   {displayed.length>0&&!data.trace_target&&<ObserverPathTrie rows={displayed} onOpenObservation={onOpenObservation}/>}
   {displayed.length>0&&<div className="table-wrap"><table aria-label="Beobachtete Pfadkandidaten">
    <thead><tr><th>Observer</th><th>Empfangszeit</th><th>Zeitversatz zum Anker</th><th>Frame</th><th>{data.trace_target?"Angeforderter TRACE-Zielpfad":"Öffentliche Pfadfolge"}</th><th>{data.trace_target?"Zielpfadbezug zum Anker":"Pfadbezug zum Anker"}</th><th>Gespeicherter Beleg</th></tr></thead>
    <tbody>{displayed.map(c=><tr key={c.id}><td>{c.observer_id}</td><td>{new Date(c.received_at).toLocaleString("de-DE")}</td><td>{c.offset_ms>0?"+":""}{c.offset_ms} ms</td><td>{c.exact_frame?"Exakter Frame":"Gleicher Inhalt, abweichender Frame"}</td><td>{c.path_hashes.length?c.path_hashes.join(" → "):"keine Hashfolge"}</td><td>{data.trace_target?compareObservedPaths(anchorPath,c.path_hashes).description.replace("beobachtete","angeforderte"):compareObservedPaths(anchorPath,c.path_hashes).description} · {compareObservedPaths(anchorPath,c.path_hashes).sharedPrefixHops} gemeinsame Präfixposition(en)</td><td>{onOpenObservation?<button type="button" onClick={()=>onOpenObservation(c.id)}>Paketbeleg öffnen</button>:<code>{c.id}</code>}</td></tr>)}</tbody>
   </table></div>}
  </>}
 </div>;
}
