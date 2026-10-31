import{useEffect,useState}from"react";
import{adminApi}from"./adminApi";
import{observerTraceCsv,type ObserverTraceReceipt}from"./observerTraceCsv";
import{download}from"./storage";

type TraceDetail={source:"admin_observer_metadata";trace_tag:number;window_hours:number;receipts:ObserverTraceReceipt[];truncated:boolean;next_before?:string};
function safeTime(value:string){const d=new Date(value);return Number.isNaN(d.getTime())?"Unbekannt":d.toLocaleString("de-DE")}
function signal(value:number|undefined,unit:string){return typeof value==="number"&&Number.isFinite(value)?value.toFixed(1)+" "+unit:"—"}

export function ObserverTraceDetail({tag,hours,onClose,onOpenObservation}:{tag:number;hours:number;onClose:()=>void;onOpenObservation?:(id:string)=>void}){
 const[rows,setRows]=useState<ObserverTraceReceipt[]>([]),[next,setNext]=useState<string>(),[state,setState]=useState("TRACE-Belege werden geladen."),[loading,setLoading]=useState(false);
 async function load(before?:string,append=false){
  setLoading(true);setState("TRACE-Belege werden geladen.");
  try{
   const suffix=before?"&before="+before:"";
   const result=await adminApi<TraceDetail>("observer/traces?tag="+tag+"&hours="+hours+suffix);
   if(result.source!=="admin_observer_metadata"||result.trace_tag!==tag||!Array.isArray(result.receipts)||typeof result.truncated!=="boolean")throw Error("Unvollständige TRACE-Antwort.");
   setRows(previous=>append?[...previous,...result.receipts]:result.receipts);
   setNext(result.truncated?result.next_before:undefined);
   setState(result.receipts.length?result.receipts.length+" Empfangsbelege geladen.":"Keine Empfangsbelege in diesem Zeitraum.");
  }catch(e){setState(e instanceof Error?e.message:"TRACE-Belege nicht verfügbar.")}
  finally{setLoading(false)}
 }
 useEffect(()=>{setRows([]);setNext(undefined);void load();},[tag,hours]);
 function exportCsv(){download("meshcore-trace-"+tag+"-"+hours+"h.csv",observerTraceCsv(tag,rows),"text/csv;charset=utf-8")}
 return <section className="panel" aria-label={"TRACE-Details "+tag}>
  <div className="actions"><button type="button" onClick={onClose}>TRACE-Details schließen</button><button type="button" disabled={!rows.length} onClick={exportCsv}>Geladene Belege als CSV</button></div>
  <h4>TRACE-Tag <code>{tag}</code></h4>
  <p className="caption">Nur gespeicherte öffentliche Empfangs- und Routingmetadaten der letzten {hours} Stunden. Ein gleicher Tag kann unabhängig wiederverwendet werden und ist kein Sender-, Zustell- oder Weiterleitungsnachweis.</p>
  <p role="status">{state}</p>
  {rows.length>0&&<div className="table-wrap"><table><thead><tr><th>Zeit</th><th>Observer/Region</th><th>Fingerabdruck</th><th>Hash/Hops</th><th>Pfad</th><th>RSSI/SNR</th><th>Detail</th></tr></thead><tbody>{rows.map(row=><tr key={row.id}><td>{safeTime(row.received_at)}</td><td>{row.observer_id}<br/>{row.region||"—"}</td><td><code>{row.packet_fingerprint}</code></td><td>{row.hash_size??"—"} Byte / {row.hop_count??"—"}</td><td>{row.path_hashes.length?row.path_hashes.join(" → "):"—"}</td><td>{signal(row.rssi,"dBm")} / {signal(row.snr,"dB")}</td><td>{onOpenObservation?<button type="button" onClick={()=>onOpenObservation(row.id)}>Paketbeleg öffnen</button>:"—"}</td></tr>)}</tbody></table></div>}
  {next&&<button type="button" disabled={loading} onClick={()=>void load(next,true)}>Ältere TRACE-Belege laden</button>}
  {rows.length>=50&&<p className="caption">Geladener, begrenzter Ausschnitt. Der CSV-Export enthält exakt die aktuell sichtbaren Belege.</p>}
 </section>
}
