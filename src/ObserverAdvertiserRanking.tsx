import{useEffect,useRef,useState}from "react";
import{adminApi}from "./adminApi";
import{csvField,download}from "./storage";
import "./ObserverRegionDirectory.css";

type Order="flood"|"direct"|"total";
type Advertiser={id:string;name?:string;role:number;flood:number;direct:number;observers:number;regions:number};
type Ranking={source:"admin_observer_metadata";hours:number;sort:Order;region?:string;since:string;until:string;rows:Advertiser[];truncated:boolean};
const roleNames:Record<number,string>={0:"Ohne Rolle",1:"Chat",2:"Repeater",3:"Raum",4:"Sensor",255:"Unbekannt"};
const rateLabel=(n:number,hours:number)=>(24*n/hours).toLocaleString("de-DE",{minimumFractionDigits:2,maximumFractionDigits:2});
const count=(n:unknown)=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0;
const rankValue=(p:Advertiser,sort:Order)=>sort==="total"?p.flood+p.direct:p[sort];
export function validateAdvertiserRanking(r:Ranking,hours:number,sort:Order,region?:string){
 if(!r||r.source!=="admin_observer_metadata"||r.hours!==hours||r.sort!==sort||r.region!==region||!Number.isFinite(Date.parse(r.since))||!Number.isFinite(Date.parse(r.until))||Date.parse(r.until)<=Date.parse(r.since)||typeof r.truncated!=="boolean"||!Array.isArray(r.rows)||r.rows.length>20||(r.truncated&&r.rows.length!==20))throw Error("Ungültige ADVERT-Rangliste.");
 const seen=new Set<string>();
 for(const [i,p]of r.rows.entries()){
  if(!p||!(/^[a-f0-9]{64}$/).test(p.id)||seen.has(p.id)||!count(p.role)||p.role>255||!count(p.flood)||!count(p.direct)||!count(p.observers)||!count(p.regions)||rankValue(p,sort)<=0||p.observers>p.flood+p.direct||p.regions>p.flood+p.direct||(p.name!==undefined&&typeof p.name!=="string")||(i>0&&rankValue(r.rows[i-1],sort)<rankValue(p,sort)))throw Error("Ungültiger ADVERT-Beleg.");
  seen.add(p.id);
 }
 return r;
}
export function advertiserCsv(r:Ranking){
 const rows:(string|number)[][]=[["Node-Pseudonym","Öffentlicher ADVERT-Name","Rolle","Flood-Empfänge","Direkt-Empfänge","Observer","Empfangsregionen mit Code","Flood-Empfänge pro 24 h","Direkt-Empfänge pro 24 h","Sortierung","Empfangsregion-Filter","Ab UTC","Bis UTC"]];
 for(const p of r.rows)rows.push([p.id,p.name??"",p.role,p.flood,p.direct,p.observers,p.regions,(24*p.flood/r.hours).toFixed(2),(24*p.direct/r.hours).toFixed(2),r.sort,r.region??"",r.since,r.until]);
 if(r.truncated)rows.push(["Weitere Nodes nicht exportiert","","","","","","","","",r.sort,r.since,r.until]);
 return rows.map(p=>p.map(v=>csvField(String(v))).join(";")).join("\r\n");
}
export function ObserverAdvertiserRanking({hours,onOpenNode}:{hours:number;onOpenNode:(id:string)=>void}){
 const[opened,setOpened]=useState(false),[order,setOrder]=useState<Order>("flood"),[regionInput,setRegionInput]=useState(""),[region,setRegion]=useState<string>(),[data,setData]=useState<Ranking>(),[status,setStatus]=useState("");
 const request=useRef<AbortController|null>(null);
 async function load(sort:Order){request.current?.abort();const controller=new AbortController();request.current=controller;setData(undefined);setStatus("ADVERT-Rangliste wird geladen.");try{const q=new URLSearchParams({hours:String(hours),sort});if(region!==undefined)q.set("region",region);const result=validateAdvertiserRanking(await adminApi<Ranking>("observer/advertisers?"+q,{signal:controller.signal}),hours,sort,region);if(!controller.signal.aborted){setData(result);setStatus(result.rows.length?"ADVERT-Rangliste geladen.":"Keine verifizierten ADVERT-Empfänge dieser Routingart.");}}catch(e){if(!controller.signal.aborted)setStatus(e instanceof Error?e.message:"ADVERT-Rangliste nicht verfügbar.");}}
 useEffect(()=>{if(opened)void load(order);return()=>request.current?.abort();},[opened,order,hours,region]);
 return <section aria-label="ADVERT-Rangliste" className="panel"><h4>ADVERT-Rangliste</h4><p className="caption">Die 20 häufigsten signaturgeprüften ADVERT-Identitäten für die gewählte Routingart im gesamten Zeitraum. Empfänge können denselben Frame mehrfach enthalten; die Rate pro 24 Stunden ist keine tatsächliche Senderate. Keine Auswertung privater Nachrichten oder Absendernamen.</p>
 {!opened?<button type="button" onClick={()=>setOpened(true)}>ADVERT-Rangliste öffnen</button>:<><div className="actions"><button type="button" aria-pressed={order==="flood"} onClick={()=>setOrder("flood")}>Flood</button><button type="button" aria-pressed={order==="direct"} onClick={()=>setOrder("direct")}>Direkt</button><button type="button" aria-pressed={order==="total"} onClick={()=>setOrder("total")}>Gesamt</button><button type="button" onClick={()=>void load(order)}>Rangliste aktualisieren</button><button type="button" onClick={()=>setOpened(false)}>Rangliste schließen</button></div><div className="filters"><label>Empfangsregion (optional)<input maxLength={32} value={regionInput} onChange={e=>setRegionInput(e.target.value)}/></label><button type="button" disabled={!/^[A-Za-z0-9_.:-]{1,32}$/.test(regionInput)} onClick={()=>setRegion(regionInput)}>Regionsfilter anwenden</button><button type="button" disabled={region===undefined} onClick={()=>{setRegion(undefined);setRegionInput("")}}>Alle Regionen</button></div>{region!==undefined&&<p className="caption">Aktiver Regionsfilter: {region}</p>}<p role="status">{status}</p>
 {data&&<><div className="table-wrap region-directory-results"><table role="table" aria-label="Häufigste ADVERT-Identitäten"><thead role="rowgroup"><tr role="row">{["Node","Flood / Rate je 24 h","Direkt / Rate je 24 h","Observer / Regionen","Detail"].map(h=><th key={h} scope="col">{h}</th>)}</tr></thead><tbody role="rowgroup">{data.rows.map(p=><tr key={p.id} role="row"><td data-label="Node">{p.name&&<strong>{p.name}</strong>}<code>{p.id}</code><small>{roleNames[p.role]??"Rollen-Code "+p.role}</small></td><td data-label="Flood / Rate je 24 h">{p.flood} / {rateLabel(p.flood,hours)}</td><td data-label="Direkt / Rate je 24 h">{p.direct} / {rateLabel(p.direct,hours)}</td><td data-label="Observer / Regionen">{p.observers} / {p.regions}</td><td data-label="Detail"><button type="button" onClick={()=>onOpenNode(p.id)}>Node-Verlauf öffnen</button></td></tr>)}</tbody></table></div>{data.truncated&&<p className="caption">Weitere Nodes vorhanden; die Rangliste und ihr Export sind auf die ersten 20 begrenzt.</p>}<button type="button" disabled={!data.rows.length} onClick={()=>download("observer-advert-rangliste.csv",advertiserCsv(data),"text/csv;charset=utf-8")}>ADVERT-Rangliste als CSV</button></>}
 </>}
 </section>;
}
