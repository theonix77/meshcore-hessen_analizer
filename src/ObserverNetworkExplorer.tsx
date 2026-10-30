import {useEffect,useMemo,useState} from "react";
import {adminApi} from "./adminApi";
import {ObserverNodeDetail}from"./ObserverNodeDetail";
import {LiteScopeHashMatrix} from "./LiteScopeHashMatrixPanel";
import {verifiedAdvertStations} from "./verifiedAdvertStations";
import {ObserverNetworkMap}from"./ObserverNetworkMap";
import {networkCsv}from"./observerNetworkCsv";
import {sortObserverNodes,type ObserverNodeSort}from"./observerNodeSort";
import {advertClockDriftLevel,formatAdvertClockDrift}from"./advertClockDrift";
type NodeRow={id:string;prefix:string;role:number;observations:number;observers:number;flood_adverts:number;direct_adverts:number;last_seen:string;average_rssi?:number;average_snr?:number;name?:string;latitude?:number;longitude?:number;clock_drift_seconds?:number;clock_checked_at?:string};
type Edge={from:string;to:string;observations:number;last_seen:string;evidence:string};
type Collision={prefix:string;nodes:number;node_ids:string[]};
type NetworkStatus={observations:number;observers:number;broker_sources:number;recent_observers_5m:number;recent_advert_nodes_30m:number;first_reception?:string;last_reception?:string;evidence:string};
type Network={source:string;window_hours:number;nodes:NodeRow[];edges:Edge[];collisions:Collision[];truncated:boolean;status:NetworkStatus};
const roles:Record<number,string>={0:"Ohne Rolle",1:"Chat",2:"Repeater",3:"Raum",4:"Sensor"};
export function ObserverNetworkExplorer({localRepeaterKeys=[],onChooseRepeater}:{localRepeaterKeys?:string[];onChooseRepeater?:(key:string)=>void}){
 const[hours,setHours]=useState(24),[search,setSearch]=useState(""),[role,setRole]=useState(""),[sort,setSort]=useState<ObserverNodeSort>("last_seen"),[direction,setDirection]=useState<"asc"|"desc">("desc"),[data,setData]=useState<Network>(),[status,setStatus]=useState("Netzanalyse wird geladen."),[selected,setSelected]=useState("");
 useEffect(()=>{
 let disposed=false;
 setData(undefined);setSelected("");
 const query=new URLSearchParams({hours:String(hours),search,role});
 void adminApi<Network>(`observer/network?${query}`).then(x=>{
  if(disposed)return;
  if(!x||x.source!=="authorized_observer_public_metadata"||!Array.isArray(x.nodes)||!Array.isArray(x.edges)||!Array.isArray(x.collisions)||
   typeof x.truncated!=="boolean"||!x.status||typeof x.status.evidence!=="string"||
   typeof x.status.observations!=="number"||typeof x.status.observers!=="number"||
   typeof x.status.recent_observers_5m!=="number"||
   typeof x.status.recent_advert_nodes_30m!=="number"||
   typeof x.status.broker_sources!=="number"||x.window_hours!==hours){
    throw Error("Unvollständige öffentliche ADVERT-Netzantwort vom geschützten Backend.");
  }
  setData(x);setStatus("Nur autorisierte, gespeicherte ADVERT- und Pfadmetadaten; keine Rohpakete.");
 }).catch(e=>{
  if(!disposed){setData(undefined);setStatus(e instanceof Error?e.message:String(e))}
 });
 return()=>{disposed=true};
},[hours,search,role]);
 const sortedNodes=useMemo(()=>sortObserverNodes(data?.nodes??[],sort,direction),[data,sort,direction]);
 const verifiedStations=useMemo(()=>verifiedAdvertStations(data?.nodes??[]),[data]);
 const csv=useMemo(()=>networkCsv(sortedNodes),[sortedNodes]);
 const graph=useMemo(()=>{const edges=(data?.edges??[]).slice(0,24),ids=[...new Set(edges.flatMap(e=>[e.from,e.to]))].slice(0,24);return{edges:edges.filter(e=>ids.includes(e.from)&&ids.includes(e.to)),nodes:ids.map((id,i)=>({id,x:300+230*Math.cos(2*Math.PI*i/Math.max(1,ids.length)),y:210+160*Math.sin(2*Math.PI*i/Math.max(1,ids.length))}))}},[data]);
 function save(){const u=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=u;a.download=`observer-nodes-${hours}h.csv`;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
 return <section className="panel" aria-label="Zentraler Node- und Routing-Explorer"><h3>Node-, Repeater- und Pfadanalyse</h3><p className="caption">Knoten sind pseudonymisierte, öffentlich ausgesendete ADVERT-Kennungen. Flood/Direkt zählt die tatsächlich empfangenen öffentlichen ADVERT-Routingarten einschließlich ihrer Transportvarianten. Die Uhrabweichung vergleicht den signierten Gerätezeitstempel eines Repeater-/Raum-ADVERTs mit dessen Server-Empfangszeit; sie ist kein Online-Nachweis. Aufeinanderfolgende Pfad-Hashes sind eine beobachtete Paketpfadfolge, kein Beleg einer direkten Funkverbindung oder erfolgreichen Weiterleitung.</p><div className="filters"><label>Zeitraum<select value={hours} onChange={e=>setHours(Number(e.target.value))}><option value="1">1 Stunde</option><option value="24">24 Stunden</option><option value="168">7 Tage</option><option value="720">30 Tage</option></select></label><label>Node/Hash suchen<input maxLength={64} value={search} onChange={e=>setSearch(e.target.value.toLowerCase())}/></label><label>Rolle<select value={role} onChange={e=>setRole(e.target.value)}><option value="">Alle</option>{Object.entries(roles).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label><label>Sortieren<select value={sort} onChange={e=>setSort(e.target.value as ObserverNodeSort)}><option value="last_seen">Zuletzt empfangen</option><option value="name">Name</option><option value="role">Rolle</option><option value="observations">Empfänge</option><option value="observers">Observerzahl</option><option value="rssi">RSSI</option><option value="snr">SNR</option></select></label><label>Reihenfolge<select value={direction} onChange={e=>setDirection(e.target.value as "asc"|"desc")}><option value="desc">Absteigend</option><option value="asc">Aufsteigend</option></select></label></div><p role="status">{status}</p>{data&&<><p className="caption">{data.status.evidence}</p><div className="observer-summary-kpis"><div><small>Empfangsbeobachtungen</small><strong>{data.status.observations}</strong></div><div><small>Observer im Zeitraum</small><strong>{data.status.observers}</strong></div><div><small>Observer mit Empfang ≤5 Min.</small><strong>{data.status.recent_observers_5m}</strong></div><div><small>ADVERT-Nodes mit Empfang ≤30 Min.</small><strong>{data.status.recent_advert_nodes_30m}</strong></div><div><small>Gefilterte ADVERT-Nodes</small><strong>{data.nodes.length}</strong></div><div><small>Pfadfolgen</small><strong>{data.edges.length}</strong></div><div><small>Brokerquellen</small><strong>{data.status.broker_sources}</strong></div><div><small>Mehrdeutige Präfixe</small><strong>{data.collisions.length}</strong></div></div>
 {graph.nodes.length>1&&<><h4>Belegbasierte Pfadtopologie</h4><svg viewBox="0 0 600 420" role="img" aria-label="Topologie beobachteter aufeinanderfolgender Pfad-Hashes" style={{maxWidth:"100%",background:"var(--surface)",borderRadius:"12px"}}>{graph.edges.map((e,i)=>{const a=graph.nodes.find(n=>n.id===e.from)!,b=graph.nodes.find(n=>n.id===e.to)!;return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="currentColor" opacity="0.35" strokeWidth={Math.min(8,1+Math.log2(e.observations+1))}/>})}{graph.nodes.map(n=><g key={n.id}><circle cx={n.x} cy={n.y} r="18" fill="#50d926"/><text x={n.x} y={n.y+34} textAnchor="middle" fill="currentColor" fontSize="12">{n.id}</text></g>)}</svg><p className="caption">Die Anordnung dient nur der lesbaren Topologie. Sie enthält keine geografischen Positionen, Distanzen oder behaupteten Funkstrecken.</p></>}
 <LiteScopeHashMatrix stations={verifiedStations} source="verified-observer" limited={data.truncated}
  onInspectNode={setSelected} onChooseRepeater={onChooseRepeater}
  canChooseRepeater={key=>localRepeaterKeys.some(local=>local.length===64&&local.toLowerCase()===key.toLowerCase())}/>
 <h4>Verifizierte öffentliche ADVERT-Standorte</h4><ObserverNetworkMap nodes={data.nodes} onSelect={setSelected}/><button type="button" disabled={!data.nodes.length} onClick={save}>Gefilterte Node-Statistik als CSV</button><div className="table-wrap"><table aria-label="Bekannte Observer-Nodes"><thead><tr><th>Name / Knotenkennung</th><th>Hashpräfix</th><th>Rolle</th><th>Empfänge / Observer</th><th>ADVERT-Routen</th><th>Signal</th><th>ADVERT-Uhr</th><th>Zuletzt</th><th>Details</th></tr></thead><tbody>{sortedNodes.map(n=><tr key={n.id+n.prefix}><td>{n.name&&<><strong>{n.name}</strong><br/></>}<code>{n.id}</code></td><td><code>{n.prefix}</code>{data.collisions.some(c=>c.prefix===n.prefix)&&<strong> · mehrdeutig</strong>}</td><td>{roles[n.role]??`Unbekannt (${n.role})`}</td><td>{n.observations} / {n.observers}</td><td>Flood {n.flood_adverts} · Direkt {n.direct_adverts}</td><td>RSSI {n.average_rssi?.toFixed(1)??"—"} · SNR {n.average_snr?.toFixed(1)??"—"}</td><td data-level={advertClockDriftLevel(n.clock_drift_seconds)}>{formatAdvertClockDrift(n.clock_drift_seconds)}{n.clock_checked_at&&<><br/><small>Empfangen {new Date(n.clock_checked_at).toLocaleString("de-DE")}</small></>}</td><td>{new Date(n.last_seen).toLocaleString("de-DE")}</td><td><button type="button" onClick={()=>setSelected(n.id)}>Verlauf</button></td></tr>)}</tbody></table></div>{selected&&<ObserverNodeDetail id={selected} hours={hours} onClose={()=>setSelected("")}/>}<h4>Beobachtete Pfadfolgen</h4><div className="table-wrap"><table><thead><tr><th>Von</th><th>Nach</th><th>Beobachtungen</th><th>Zuletzt</th></tr></thead><tbody>{data.edges.slice(0,200).map(e=><tr key={e.from+e.to}><td><code>{e.from}</code></td><td><code>{e.to}</code></td><td>{e.observations}</td><td>{new Date(e.last_seen).toLocaleString("de-DE")}</td></tr>)}</tbody></table></div>{data.truncated&&<p className="caption">Ergebnis aus Sicherheits-/Lastgründen begrenzt. Zeitraum oder Suche einschränken.</p>}</>}</section>;
}
