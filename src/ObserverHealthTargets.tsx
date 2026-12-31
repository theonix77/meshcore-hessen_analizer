import {useEffect,useState} from "react";
import {adminApi} from "./adminApi";
import {ObserverGeoTargets} from "./ObserverGeoTargets";
import {rankActivityTargets} from "./observerTargetRanking";

type Target={observer_id:string;observations:number;last_seen:string;broker_sources:number};
type Catalog={source:string;window_hours:number;region:string;targets:Target[];interpretation:string};

/** Explicit opt-in: recent MQTT activity never silently becomes test coverage. */
export function ObserverHealthTargets({onSelect}:{onSelect:(ids:string[])=>void}){
 const[hours,setHours]=useState(24),[region,setRegion]=useState("");
 const[checked,setChecked]=useState<string[]>([]);
 const[search,setSearch]=useState("");
 const[sort,setSort]=useState("recent");
 const[geoOpen,setGeoOpen]=useState(false);
 const[data,setData]=useState<Catalog|null>(null),[error,setError]=useState("");
 useEffect(()=>{
  let active=true;
  const params=new URLSearchParams({hours:String(hours)});
  if(region)params.set("region",region);
  setData(null);setChecked([]);
  void adminApi<Catalog>("observer/health-targets?"+params.toString())
   .then(x=>{if(active){if(!Array.isArray(x?.targets)||!x.targets.every(row=>row&&typeof row.observer_id==="string"&&Number.isFinite(row.observations)&&typeof row.last_seen==="string")){setData(null);setError("Unvollständige Observer-Zielliste vom Backend.");return;}setData(x);setError("");}})
   .catch(e=>{if(active){setData(null);setError(e instanceof Error?e.message:String(e));}});
  return()=>{active=false};
 },[hours,region]);
 const candidates=data?.targets.slice(0,50)??[];
 const visible=candidates.filter(x=>x.observer_id.toLowerCase().includes(search.trim().toLowerCase())).sort((a,b)=>sort==="count"?b.observations-a.observations||a.observer_id.localeCompare(b.observer_id):sort==="name"?a.observer_id.localeCompare(b.observer_id):Date.parse(b.last_seen)-Date.parse(a.last_seen));
 const ranked=rankActivityTargets(visible);
 const known=new Set(candidates.map(x=>x.observer_id));
 const selected=checked.filter(x=>known.has(x));
 const toggle=(id:string,value:boolean)=>setChecked(old=>value?[...old.filter(x=>x!==id),id].slice(0,10):old.filter(x=>x!==id));
 return <div className="panel" aria-label="Observer für Health-Check auswählen">
  <h4>Zuletzt aktive Observer als Testziele</h4>
  <p className="caption">Nur gespeicherte MQTT-Empfänge. Aktivität bedeutet weder „online“ noch Funkreichweite. Die Übernahme erfolgt ausschließlich auf Klick.</p>
  <div className="filters">
   <label>Beobachtungszeitraum<select value={hours} onChange={e=>setHours(Number(e.target.value))}>
    <option value={1}>1 Stunde</option><option value={6}>6 Stunden</option><option value={24}>24 Stunden</option><option value={168}>7 Tage</option>
   </select></label>
   <label>Region aus MQTT (optional)<input maxLength={32} pattern="[A-Za-z0-9._-]*" value={region} onChange={e=>setRegion(e.target.value)}/></label>
  </div>
  {error&&<p role="status">{error}</p>}
  {data&&<><p className="caption">{data.targets.length} zuletzt beobachtete {data.targets.length===1?"Kennung":"Kennungen"} im gewählten Zeitfenster (höchstens 50 angezeigt). {data.interpretation}</p>
   {candidates.length>0?<><button type="button" aria-expanded={geoOpen} onClick={()=>setGeoOpen(v=>!v)}>{geoOpen?"Geografische Auswahl schließen":"Geografische Zielauswahl öffnen"}</button>
   {geoOpen&&<ObserverGeoTargets candidateIds={candidates.map(x=>x.observer_id)} candidateActivity={candidates} windowHours={hours} onSelect={ids=>setChecked(ids.filter(id=>known.has(id)).slice(0,10))}/>}
   <div className="filters"><label>Observer-Kennung suchen<input value={search} onChange={e=>setSearch(e.target.value)}/></label><label>Sortierung<select value={sort} onChange={e=>setSort(e.target.value)}><option value="recent">Zuletzt beobachtet</option><option value="count">Meiste Empfänge</option><option value="name">Kennung</option></select></label></div><p role="status">{visible.length} sichtbare Kandidaten · {selected.length} ausgewählt · {selected.filter(id=>!visible.some(x=>x.observer_id===id)).length} durch Suche ausgeblendet</p><div className="actions"><button type="button" onClick={()=>setChecked(ranked)} disabled={!ranked.length}>Bis zu zehn aktivste sichtbare Observer markieren</button><button type="button" onClick={()=>setChecked([])} disabled={!selected.length}>Zielauswahl zurücksetzen</button></div><p className="caption">Die Aktivitätsauswahl ersetzt die Markierung anhand der Empfangszahl im gewählten Zeitfenster und Suchfilter. Keine Aussage über Funkreichweite, keine automatische Übernahme oder Testauslösung.</p><div className="table-wrap"><table className="health-targets-table" aria-label="Aktive Observer-Kandidaten">
    <thead><tr><th>Testziel</th><th>Observer</th><th>Empfänge</th><th>Zuletzt beobachtet</th></tr></thead>
    <tbody>{visible.map(x=><tr key={x.observer_id}><td><input type="checkbox" aria-label={`Observer ${x.observer_id} als Testziel`} checked={selected.includes(x.observer_id)} disabled={!selected.includes(x.observer_id)&&selected.length>=10} onChange={e=>toggle(x.observer_id,e.target.checked)}/></td><td>{x.observer_id}</td><td>{x.observations}</td><td>{new Date(x.last_seen).toLocaleString("de-DE")}</td></tr>)}</tbody>
   </table></div>
   <button type="button" disabled={selected.length===0} onClick={()=>onSelect(selected)}>{selected.length===0?"Zielgruppe übernehmen":selected.length===1?"Diesen ausgewählten Observer als Zielgruppe übernehmen":`Diese ${selected.length} ausgewählten Observer als Zielgruppe übernehmen`}</button>
   </>:<p className="empty">Keine zuletzt empfangenden Observer in diesem Zeitraum oder dieser Region.</p>}
  </>}
 </div>;
}
