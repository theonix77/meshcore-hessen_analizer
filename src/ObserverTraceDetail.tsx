import{useEffect,useState}from"react";
import{adminApi}from"./adminApi";
import{observerTraceCsv,type ObserverTraceReceipt}from"./observerTraceCsv";
import{download}from"./storage";
import "./ObserverRegionDirectory.css";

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
   for(const row of result.receipts){
    const snrs=row.forwarded_snr_db;
    if(snrs!==undefined&&(!Array.isArray(snrs)||!Array.isArray(row.path_hashes)||snrs.length>row.path_hashes.length||snrs.length>63||snrs.some(v=>!Number.isFinite(v)||v< -32||v>31.75||!Number.isInteger(v*4))))throw Error("Ungültige TRACE-SNR-Antwort.");
   }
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
  <p className="caption">Nur gespeicherte öffentliche Empfangs- und Routingmetadaten der letzten {hours} Stunden. Der Zielpfad steht im TRACE-Payload, während die SNR-Werte aus dem fortgeschriebenen Paketpfad stammen. Sie sind den ersten Zielpositionen zugeordnet, nicht unabhängig authentifiziert und nicht mit dem RSSI/SNR dieses Observer-Empfangs gleichzusetzen. Ein gleicher Tag kann unabhängig wiederverwendet werden und ist kein Sender-, Zustell- oder Weiterleitungsnachweis.</p>
  <p role="status">{state}</p>
  {rows.length>0&&<div className="table-wrap region-directory-results"><table role="table"><thead role="rowgroup"><tr role="row"><th>Zeit</th><th>Observer/Region</th><th>Fingerabdruck</th><th>Hash/Zielanzahl</th><th>TRACE-Zielpfad</th><th>Übertragene Hop-SNR</th><th>Observer-RSSI/SNR</th><th>Detail</th></tr></thead><tbody role="rowgroup">{rows.map(row=><tr role="row" key={row.id}><td data-label="Zeit">{safeTime(row.received_at)}</td><td data-label="Observer/Region">{row.observer_id}<br/>{row.region||"—"}</td><td data-label="Fingerabdruck"><code>{row.packet_fingerprint}</code></td><td data-label="Hash/Zielanzahl">{row.hash_size??"—"} Byte / {row.hop_count??"—"}</td><td data-label="TRACE-Zielpfad">{row.path_hashes.length?row.path_hashes.join(" → "):"—"}</td><td data-label="Übertragene Hop-SNR">{row.forwarded_snr_db===undefined?"Nicht gespeichert":row.forwarded_snr_db.length?row.forwarded_snr_db.map((value,i)=><div key={i}><code>{row.path_hashes[i]}</code> · {value.toLocaleString("de-DE",{maximumFractionDigits:2})} dB</div>):"Noch keine Hop-SNR enthalten"}</td><td data-label="Observer-RSSI/SNR">{signal(row.rssi,"dBm")} / {signal(row.snr,"dB")}</td><td data-label="Detail">{onOpenObservation?<button type="button" onClick={()=>onOpenObservation(row.id)}>Paketbeleg öffnen</button>:"—"}</td></tr>)}</tbody></table></div>}
  {next&&<button type="button" disabled={loading} onClick={()=>void load(next,true)}>Ältere TRACE-Belege laden</button>}
  {rows.length>=50&&<p className="caption">Geladener, begrenzter Ausschnitt. Der CSV-Export enthält exakt die aktuell sichtbaren Belege.</p>}
 </section>
}
