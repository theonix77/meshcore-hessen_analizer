import{useEffect,useRef,useState,type FormEvent}from "react";
import{adminApi}from "./adminApi";
import{csvField}from "./storage";
import{compareDecimalReceiptIds}from "./decimalReceiptId";
import "./ObserverRouteSearch.css";

type RegionCount={region:string;receipts:number};
type Span={path:string[];receipts:number;regions:RegionCount[];latest_receipt:string;last_seen:string};
type Result={spans:Span[];examined_receipts:number;invalid_candidates:number;receipt_limit_reached:boolean;result_limit_reached:boolean};
type Query={from:string;to:string;regions:string;shared:boolean;hours:number};
const hash=/^(?:[0-9a-f]{2}){1,3}$/;
const obj=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==="object"&&!Array.isArray(x);
const count=(n:unknown):n is number=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0&&n<=5000;
export function validateObservedRouteSearch(raw:unknown,q:Pick<Query,"from"|"to"|"shared">):Result{
 if(!obj(raw)||!Array.isArray(raw.spans)||raw.spans.length>100||!count(raw.examined_receipts)||!count(raw.invalid_candidates)||
  raw.invalid_candidates>raw.examined_receipts||typeof raw.receipt_limit_reached!=="boolean"||typeof raw.result_limit_reached!=="boolean")throw Error("Unvollständige Pfadsuche.");
 const spans:Span[]=[],seen=new Set<string>();
 let receipts=0;
 for(const x of raw.spans){
  if(!obj(x)||!Array.isArray(x.path)||x.path.length<2||x.path.length*q.from.length/2>64||
   !x.path.every(h=>typeof h==="string"&&hash.test(h)&&h.length===q.from.length)||x.path[0]!==q.from||x.path.at(-1)!==q.to||
   !count(x.receipts)||x.receipts===0||!Array.isArray(x.regions)||x.regions.length>5000||
   typeof x.latest_receipt!=="string"||!/^[1-9][0-9]{0,19}$/.test(x.latest_receipt)||compareDecimalReceiptIds(x.latest_receipt,"18446744073709551615")>0||
   typeof x.last_seen!=="string"||!Number.isFinite(Date.parse(x.last_seen)))throw Error("Ungültiger beobachteter Pfad.");
  const key=x.path.join(">");
  if(seen.has(key))throw Error("Doppelte Pfadgruppe.");
  seen.add(key);
  const regions:RegionCount[]=[],regionKeys=new Set<string>();
  for(const reg of x.regions){
   if(!obj(reg)||typeof reg.region!=="string"||reg.region.length>32||!count(reg.receipts)||reg.receipts===0||regionKeys.has(reg.region.toLowerCase()))throw Error("Ungültige Empfangsregion.");
   regionKeys.add(reg.region.toLowerCase());regions.push({region:reg.region,receipts:reg.receipts});
  }
  if(regions.reduce((sum,r)=>sum+r.receipts,0)!==x.receipts||(q.shared&&regions.filter(r=>r.region.trim()).length<2))throw Error("Widersprüchliche Empfangsregionen.");
  receipts+=x.receipts;
  spans.push({path:x.path as string[],receipts:x.receipts,regions,latest_receipt:x.latest_receipt,last_seen:x.last_seen});
 }
 if(receipts+raw.invalid_candidates>raw.examined_receipts)throw Error("Widersprüchliche Belegzahlen.");
 return {spans,examined_receipts:raw.examined_receipts,invalid_candidates:raw.invalid_candidates,receipt_limit_reached:raw.receipt_limit_reached,result_limit_reached:raw.result_limit_reached};
}
export function observedRouteSearchCsv(result:Result,query:Query){
 const rows=[["von","nach","zeitraum_h","regionsfilter","nur_mehrere_regionen","pfadabschnitt","empfangsregion","belege_region","belege_gesamt","letzter_empfang","neuester_beleg","gepruefte_kandidaten","ungueltige_kandidaten","beleggrenze","ergebnisgrenze"],
  ...result.spans.flatMap(x=>x.regions.map(r=>[query.from,query.to,query.hours,query.regions,query.shared,x.path.join(">"),r.region,r.receipts,x.receipts,x.last_seen,x.latest_receipt,result.examined_receipts,result.invalid_candidates,result.receipt_limit_reached,result.result_limit_reached]))];
 return rows.map(row=>row.map(v=>csvField(String(v))).join(";")).join("\r\n");
}
export function ObserverRouteSearch({hours,onOpenObservation}:{hours:number;onOpenObservation?:(id:string)=>void}){
 const[from,setFrom]=useState(""),[to,setTo]=useState(""),[regions,setRegions]=useState(""),[shared,setShared]=useState(false);
 const[result,setResult]=useState<Result>(),[submitted,setSubmitted]=useState<Query>(),[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const request=useRef<AbortController|null>(null);
 useEffect(()=>{setResult(undefined);setSubmitted(undefined);setBusy(false);setNotice("");return()=>{request.current?.abort();request.current=null;};},[hours]);
 async function search(e:FormEvent){
  e.preventDefault();
  const a=from.trim().toLowerCase(),b=to.trim().toLowerCase(),selected=regions.trim();
  const tokens=selected?selected.split(",").map(x=>x.trim()):[];
  if(!hash.test(a)||!hash.test(b)||a.length!==b.length||tokens.length>10||tokens.some(x=>!/^[A-Za-z0-9_.:-]{1,32}$/.test(x))||new Set(tokens.map(x=>x.toLowerCase())).size!==tokens.length){
   setNotice("Gleich breite Pfadhashes (1–3 Byte) und höchstens zehn unterschiedliche Empfangsregionen eingeben.");return;
  }
  request.current?.abort();const controller=new AbortController();request.current=controller;
  const query={from:a,to:b,regions:tokens.join(","),shared,hours};
  setBusy(true);setResult(undefined);setSubmitted(query);setNotice("Gespeicherte geordnete Pfade werden gesucht.");
  try{
   const q=new URLSearchParams({from:a,to:b,regions:query.regions,hours:String(hours),...(shared?{shared_only:"1"}:{})});
   const data=validateObservedRouteSearch(await adminApi<unknown>("observer/route-search?"+q,{signal:controller.signal}),query);
   if(request.current!==controller||controller.signal.aborted)return;
   setResult(data);setNotice(data.spans.length?"Beobachtete Pfadabschnitte geladen.":"Keine passenden geordneten Pfadabschnitte in den geprüften Belegen.");
  }catch(e){if(request.current===controller&&!controller.signal.aborted)setNotice(e instanceof Error?e.message:"Pfadsuche fehlgeschlagen.");}
  finally{if(request.current===controller){request.current=null;setBusy(false);}}
 }
 function save(){if(!result||!submitted)return;const url=URL.createObjectURL(new Blob([observedRouteSearchCsv(result,submitted)],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="observer-pfadabschnitte.csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 return <section className="panel" aria-label="Gerichtete beobachtete Pfadsuche">
  <h4>Gerichtete Pfadsuche</h4>
  <p className="caption">Suche nach geordneten Hashpositionen in tatsächlich empfangenen Pfadfolgen, nicht nach eindeutigen Repeatern. Pro Empfangsbeleg zählt der kürzeste passende zusammenhängende Abschnitt; bei Gleichstand der erste. TRACE-Zielpfade sind ausgeschlossen, da sie nicht den tatsächlich durchlaufenen Pfad belegen. Keine zusammengesetzten oder erfundenen Routen.</p>
  <form className="admin-form" onSubmit={search}>
   <label>Start-Pfadhash<input required maxLength={6} value={from} onChange={e=>setFrom(e.target.value)}/></label>
   <label>Ziel-Pfadhash<input required maxLength={6} value={to} onChange={e=>setTo(e.target.value)}/></label>
   <label>Empfangsregionen (optional, kommagetrennt)<input maxLength={329} value={regions} onChange={e=>setRegions(e.target.value)}/></label>
   <label className="route-search-checkbox"><input type="checkbox" checked={shared} onChange={e=>setShared(e.target.checked)}/> Nur in mindestens zwei Empfangsregionen belegte Abschnitte</label>
   <button type="submit" className="primary" disabled={busy}>Pfadabschnitte suchen</button>
  </form>
  {notice&&<p role="status">{notice}</p>}
  {result&&submitted&&<>
   <p>{result.spans.length} Pfadgruppen für {submitted.from} → {submitted.to} · {result.examined_receipts} geprüfte Kandidaten · {submitted.hours} h</p>
   <p className="caption">Regionen bezeichnen Empfangsmeldungen desselben Hashabschnitts, nicht die tatsächliche geografische Route oder ein gemeinsames Funkereignis.</p>
   {result.receipt_limit_reached&&<p role="status">Mehr als 5.000 Kandidaten: nur die neuesten 5.000 geprüft. Suche eingrenzen.</p>}
   {result.result_limit_reached&&<p role="status">Mehr als 100 Pfadgruppen: nur die ersten 100 nach Länge und Belegzahl angezeigt.</p>}
   {result.invalid_candidates>0&&<p>{result.invalid_candidates} unbrauchbare gespeicherte Kandidaten wurden nicht ausgewertet.</p>}
   <button type="button" disabled={!result.spans.length} onClick={save}>Pfadabschnitte als CSV exportieren</button>
   <div className="table-wrap route-search-results"><table role="table" aria-label="Beobachtete gerichtete Pfadabschnitte"><thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Hashabschnitt</th><th role="columnheader" scope="col">Empfangsregionen / Belege</th><th role="columnheader" scope="col">Empfangsbelege gesamt</th><th role="columnheader" scope="col">Neuester Empfang</th></tr></thead><tbody role="rowgroup">
    {result.spans.map(x=><tr role="row" key={x.path.join(">")}><td role="cell" data-label="Hashabschnitt"><code>{x.path.join(" → ")}</code></td><td role="cell" data-label="Empfangsregionen / Belege">{x.regions.map(r=>(r.region||"Region unbekannt")+": "+r.receipts).join(" · ")}</td><td role="cell" data-label="Empfangsbelege gesamt">{x.receipts}</td><td role="cell" data-label="Neuester Empfang">{new Date(x.last_seen).toLocaleString("de-DE")}{onOpenObservation&&<><br/><button type="button" aria-label={"Pfadbeleg #"+x.latest_receipt+" öffnen"} onClick={()=>onOpenObservation(x.latest_receipt)}>Empfang öffnen</button></>}</td></tr>)}
   </tbody></table></div>
  </>}
 </section>;
}
