import {useEffect,useState} from "react";
import {adminApi} from "./adminApi";

type Target={observer_id:string;observations:number;last_seen:string;broker_sources:number};
type Catalog={source:string;window_hours:number;region:string;targets:Target[];interpretation:string};

/** Explicit opt-in: recent MQTT activity never silently becomes test coverage. */
export function ObserverHealthTargets({onSelect}:{onSelect:(ids:string[])=>void}){
 const[hours,setHours]=useState(24),[region,setRegion]=useState("");
 const[data,setData]=useState<Catalog|null>(null),[error,setError]=useState("");
 useEffect(()=>{
  let active=true;
  const params=new URLSearchParams({hours:String(hours)});
  if(region)params.set("region",region);
  setData(null);
  void adminApi<Catalog>("observer/health-targets?"+params.toString())
   .then(x=>{if(active){setData(x);setError("");}})
   .catch(e=>{if(active){setData(null);setError(e instanceof Error?e.message:String(e));}});
  return()=>{active=false};
 },[hours,region]);
 const selected=data?.targets.slice(0,10)??[];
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
  {data&&<><p className="caption">{data.targets.length} zuletzt beobachtete Kennungen im gewählten Zeitfenster (höchstens 50 angezeigt). {data.interpretation}</p>
   {selected.length>0?<><div className="table-wrap"><table aria-label="Aktive Observer-Kandidaten">
    <thead><tr><th>Observer</th><th>Empfänge</th><th>Zuletzt beobachtet</th></tr></thead>
    <tbody>{selected.map(x=><tr key={x.observer_id}><td>{x.observer_id}</td><td>{x.observations}</td><td>{new Date(x.last_seen).toLocaleString("de-DE")}</td></tr>)}</tbody>
   </table></div>
   <button type="button" onClick={()=>onSelect(selected.map(x=>x.observer_id))}>Diese {selected.length} Observer als Zielgruppe übernehmen</button>
   </>:<p className="empty">Keine zuletzt empfangenden Observer in diesem Zeitraum oder dieser Region.</p>}
  </>}
 </div>;
}
