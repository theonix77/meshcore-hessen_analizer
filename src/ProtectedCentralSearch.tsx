import {useEffect,useRef,useState,type FormEvent} from "react";
import {adminApi} from "./adminApi";
import {compareDecimalReceiptIds} from "./decimalReceiptId";
import {ObserverReceiptPanel} from "./ObserverReceiptPanel";
import {ObserverDetail} from "./ObserverDetail";
import {ObserverNodeDetail} from "./ObserverNodeDetail";

type SearchRow={id:string;observer_id:string;region:string;received_at:string;packet_fingerprint:string;advert_verified?:boolean;advert_search_node_id?:string;advert_name?:string};
type SearchPage={observations:SearchRow[];has_more:boolean;next_cursor:string};
type Detail={kind:"packet"|"node";id:string}|{kind:"observer";id:string;region:string};
type SearchQuery={term:string;hours:number};
const observerID=/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const regionID=/^[A-Za-z0-9._-]{0,32}$/;
const nodeID=/^[a-f0-9]{64}$/;
function validReceipt(v:unknown):v is string{
 return typeof v==="string"&&/^[1-9][0-9]{0,19}$/.test(v)&&compareDecimalReceiptIds(v,"18446744073709551615")<=0;
}
function object(v:unknown):v is Record<string,unknown>{return !!v&&typeof v==="object"&&!Array.isArray(v);}
export function validateCentralSearchPage(v:unknown,before=""):SearchPage{
 if(!object(v)||!Array.isArray(v.observations)||v.observations.length>25||typeof v.has_more!=="boolean"||
  typeof v.next_cursor!=="string"||(v.has_more&&!validReceipt(v.next_cursor)))throw Error("Unvollständige zentrale Suchantwort.");
 const rows:SearchRow[]=[];
 for(const raw of v.observations){
  if(!object(raw)||!validReceipt(raw.id)||typeof raw.observer_id!=="string"||!raw.observer_id||raw.observer_id.length>128||
   typeof raw.region!=="string"||raw.region.length>32||typeof raw.received_at!=="string"||!Number.isFinite(Date.parse(raw.received_at))||
   typeof raw.packet_fingerprint!=="string"||!/^[a-f0-9]{16}$/i.test(raw.packet_fingerprint))throw Error("Ungültiger Empfangsbeleg in der Suchantwort.");
  const previous=rows.at(-1)?.id??before;
  if(previous&&compareDecimalReceiptIds(raw.id,previous)>=0)throw Error("Widersprüchliche Reihenfolge der Suchbelege.");
  const node=raw.advert_verified===true&&typeof raw.advert_search_node_id==="string"&&nodeID.test(raw.advert_search_node_id);
  rows.push({id:raw.id,observer_id:raw.observer_id,region:raw.region,received_at:raw.received_at,packet_fingerprint:raw.packet_fingerprint,
   ...(node?{advert_verified:true,advert_search_node_id:raw.advert_search_node_id as string,advert_name:typeof raw.advert_name==="string"?raw.advert_name:undefined}:{})});
 }
 if(v.has_more&&(rows.length!==25||v.next_cursor!==rows.at(-1)?.id))throw Error("Ungültiger Seitencursor der Suchantwort.");
 if(!v.has_more&&v.next_cursor!=="")throw Error("Unerwarteter Seitencursor der Suchantwort.");
 return {observations:rows,has_more:v.has_more,next_cursor:v.next_cursor};
}

/** This panel is only mounted inside the authenticated admin Observer view. It
 * reuses the bounded MariaDB metadata search, never browser-local content. */
export function ProtectedCentralSearch(){
 const[open,setOpen]=useState(false);
 return <><button type="button" aria-expanded={open} onClick={()=>setOpen(x=>!x)}>{open?"Zentrale Schnellsuche schließen":"Zentrale Schnellsuche öffnen"}</button>
 {open&&<SearchPanel/>}</>;
}
function SearchPanel(){
 const[term,setTerm]=useState(""),[hours,setHours]=useState(24),[submitted,setSubmitted]=useState<SearchQuery|null>(null);
 const[rows,setRows]=useState<SearchRow[]>([]),[cursor,setCursor]=useState(""),[busy,setBusy]=useState(false),[status,setStatus]=useState("");
 const[detail,setDetail]=useState<Detail|null>(null);
 const request=useRef<AbortController|null>(null),detailAnchor=useRef<HTMLDivElement>(null);
 useEffect(()=>()=>{request.current?.abort();request.current=null;},[]);
 useEffect(()=>{if(detail)detailAnchor.current?.scrollIntoView({block:"start"});},[detail]);
 async function search(query:SearchQuery,before=""){
  request.current?.abort();
  const controller=new AbortController();request.current=controller;
  setBusy(true);setStatus("Suchbelege werden geladen.");
  if(!before){setSubmitted(query);setRows([]);setCursor("");setDetail(null);}
  try{
   const q=new URLSearchParams({hours:String(query.hours),limit:"25",search:query.term,search_only:"1"});
   if(before)q.set("before",before);
   const page=validateCentralSearchPage(await adminApi<unknown>("observer/observations?"+q,{signal:controller.signal}),before);
   if(request.current!==controller||controller.signal.aborted)return;
   setRows(old=>before?[...old,...page.observations]:page.observations);
   setCursor(page.has_more?page.next_cursor:"");
   setStatus(page.observations.length?(page.has_more?"Weitere gespeicherte Belege verfügbar.":"Ende der Suchbelege erreicht."):"Keine weiteren gespeicherten Belege im gewählten Zeitraum.");
  }catch(e){if(request.current===controller&&!controller.signal.aborted)setStatus(e instanceof Error?e.message:String(e));}
  finally{if(request.current===controller){request.current=null;setBusy(false);}}
 }
 function submit(e:FormEvent){
  e.preventDefault();const value=term.trim();
  if(!value||new TextEncoder().encode(value).length>64||/[\x00-\x1f\x7f]/.test(value)){
   setStatus("Bitte einen Suchbegriff mit höchstens 64 UTF-8-Bytes ohne Steuerzeichen eingeben.");return;
  }
  void search({term:value,hours});
 }
 const openPacket=(id:string)=>{if(validReceipt(id))setDetail({kind:"packet",id});};
 const openNode=(id:string)=>{if(nodeID.test(id))setDetail({kind:"node",id});};
 return <section className="panel central-search-panel" aria-label="Geschützte zentrale Schnellsuche">
  <h4>Zentrale Schnellsuche</h4>
  <form className="admin-form central-search-form" onSubmit={submit}>
   <label>Suchbegriff<input value={term} maxLength={64} required onChange={e=>setTerm(e.target.value)} placeholder="Paketfingerabdruck, Observer, Region oder verifizierter Node-Name"/></label>
   <label>Suchzeitraum<select value={hours} onChange={e=>setHours(Number(e.target.value))}><option value={1}>1 Stunde</option><option value={24}>24 Stunden</option><option value={168}>7 Tage</option><option value={720}>30 Tage</option></select></label>
   <button type="submit" className="primary" disabled={!term.trim()}>Empfangsbelege suchen</button>
  </form>
  <p className="caption">Serverseitige Suche ausschließlich in gespeicherten Empfangsmetadaten; Namen nur aus signaturgeprüften ADVERTs. Die Ergebnisse sind Empfangsbelege, keine eindeutigen Funkstrecken oder Zustellnachweise.</p>
  {status&&<p role="status">{status}</p>}
  {submitted&&<p>{rows.length} geladene Belege für „{submitted.term}“ · {submitted.hours} h</p>}
  {rows.length>0&&<div className="table-wrap"><table className="central-search-table" aria-label="Zentrale Suchbelege"><thead><tr><th>Empfangen</th><th>Paketbeleg</th><th>Observer / Region</th><th>Signaturgeprüfter Node</th></tr></thead><tbody>
  {rows.map(row=><tr key={row.id}><td>{new Date(row.received_at).toLocaleString("de-DE")}</td>
   <td><code>{row.packet_fingerprint}</code><br/><button type="button" onClick={()=>openPacket(row.id)} aria-label={"Suchbeleg #"+row.id+" öffnen"}>Paketdetails</button></td>
   <td>{row.observer_id}{row.region&&" · "+row.region}<br/>{observerID.test(row.observer_id)&&regionID.test(row.region)&&<button type="button" onClick={()=>setDetail({kind:"observer",id:row.observer_id,region:row.region})} aria-label={"Observer "+row.observer_id+" aus Suchbeleg #"+row.id+" öffnen"}>Observer-Details</button>}</td>
   <td>{row.advert_search_node_id?<>{row.advert_name&&<>{row.advert_name}<br/></>}<code>{row.advert_search_node_id.slice(0,16)}…</code><br/><button type="button" onClick={()=>openNode(row.advert_search_node_id!)} aria-label={"Node aus Suchbeleg #"+row.id+" öffnen"}>Node-Details</button></>:"—"}</td></tr>)}
  </tbody></table></div>}
  {cursor&&submitted&&<button type="button" disabled={busy} onClick={()=>void search(submitted,cursor)}>Weitere Suchbelege laden</button>}
  {detail&&submitted&&<div ref={detailAnchor}>
   {detail.kind==="packet"&&<ObserverReceiptPanel observationId={detail.id} hours={submitted.hours} onClose={()=>setDetail(null)} onOpenObservation={openPacket}/>}
   {detail.kind==="observer"&&<ObserverDetail observerId={detail.id} region={detail.region} hours={submitted.hours} onClose={()=>setDetail(null)} onOpenNode={openNode} onOpenObservation={openPacket}/>}
   {detail.kind==="node"&&<ObserverNodeDetail id={detail.id} hours={submitted.hours} onClose={()=>setDetail(null)} onOpenNode={openNode} onOpenObservation={openPacket}/>}
  </div>}
 </section>;
}
