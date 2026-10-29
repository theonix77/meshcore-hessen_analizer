import {useState} from "react";
import {adminApi} from "./adminApi";

type Candidate={
 id:number;observer_id:string;received_at:string;offset_ms:number;
 exact_frame:boolean;route_type?:number;path_hashes:string[];
};
type Result={
 anchor_id:number;available:boolean;window_seconds:number;candidate_count:number;
 truncated:boolean;candidates:Candidate[];evidence:string;
};

/** Deliberately user-triggered. Only existing protected database metadata
 * is read. An unchanged payload across different paths is NOT a proven link. */
export function ObserverPathCandidates({observationId}:{observationId:number}){
 const[data,setData]=useState<Result|null>(null);
 const[loading,setLoading]=useState(false);
 const[error,setError]=useState("");
 async function load(){
  if(loading)return;
  setLoading(true);setError("");setData(null);
  try{
   const x=await adminApi<Result>("observer/path-candidates?id="+observationId);
   if(!x||x.anchor_id!==observationId||!Array.isArray(x.candidates)||
    typeof x.available!=="boolean"||typeof x.candidate_count!=="number"||
    !x.candidates.every(y=>y&&Array.isArray(y.path_hashes)&&typeof y.observer_id==="string"))
    throw Error("Unvollständige Antwort zur Pfadvariantenanalyse.");
   setData(x);
  }catch(e){setError(e instanceof Error?e.message:String(e))}
  finally{setLoading(false)}
 }
 return <div className="panel" aria-label="Mögliche Paketpfadvarianten">
  <h5>Mögliche Pfadvarianten bei gleichem Paketinhalt</h5>
  <p className="caption">Der exakte Frame-Vergleich oben benötigt identische Rohpakete. Bei verändertem Routingpfad kann derselbe verschlüsselte Paketinhalt trotzdem vorkommen. Pfadkandidaten werden gesondert berechnet und sind kein Beweis einer Funkstrecke, Sendung oder Zustellung.</p>
  <button type="button" disabled={loading} onClick={()=>void load()}>{loading?"Pfadvarianten werden geprüft":"Pfadvarianten aus geschützten Empfangsdaten prüfen"}</button>
  {error&&<p role="status">{error}</p>}
  {data&&<><p role="status">{data.available?data.candidate_count+" zusätzliche Paketbeobachtung(en) mit gleicher pfadunabhängiger Kennung innerhalb von ±"+data.window_seconds+" Sekunden.":"Für diese Beobachtung ist keine pfadunabhängige Kennung gespeichert."}</p>
   <p className="caption">{data.evidence}</p>
   {data.truncated&&<p role="status">Nur die ersten {data.candidates.length} Kandidaten werden angezeigt. Die Suche ist serverseitig begrenzt.</p>}
   {data.candidates.length>0&&<div className="table-wrap"><table aria-label="Beobachtete Pfadkandidaten">
    <thead><tr><th>Observer</th><th>Empfangszeit</th><th>Zeitversatz zum Anker</th><th>Frame</th><th>Öffentliche Pfadfolge</th></tr></thead>
    <tbody>{data.candidates.map(c=><tr key={c.id}><td>{c.observer_id}</td><td>{new Date(c.received_at).toLocaleString("de-DE")}</td><td>{c.offset_ms>0?"+":""}{c.offset_ms} ms</td><td>{c.exact_frame?"Exakter Frame":"Gleicher Inhalt, abweichender Frame"}</td><td>{c.path_hashes.length?c.path_hashes.join(" → "):"keine Hashfolge"}</td></tr>)}</tbody>
   </table></div>}
  </>}
 </div>;
}
