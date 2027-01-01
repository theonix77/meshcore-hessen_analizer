import{useEffect,useRef,useState}from "react";
import{adminApi}from "./adminApi";
import{csvField,download}from "./storage";
import{ObserverDetail}from "./ObserverDetail";
import{ObserverNodeDetail}from "./ObserverNodeDetail";
import "./ObserverRegionDirectory.css";

type Stat={key:string;receipts:number;observers:number;verified_nodes:number;first_seen:string;last_seen:string;average_rssi?:number;average_snr?:number;receipt_id:string};
type SignalBucket={lower:number;upper:number;count:number};
type Distribution={samples:number;missing_or_invalid:number;minimum?:number;maximum?:number;mean?:number;buckets:SignalBucket[]};
type Hourly={hour:string;receipts:number;unique_frames:number;observers:number};
type Directory={source:"admin_observer_metadata";hours:number;since:string;until:string;region?:string;regions:Stat[];observers:Stat[];nodes:Stat[];regions_truncated:boolean;observers_truncated:boolean;nodes_truncated:boolean;rssi_distribution?:Distribution;snr_distribution?:Distribution;hourly?:Hourly[]};
const count=(value:unknown)=>typeof value==="number"&&Number.isSafeInteger(value)&&value>=0;
const time=(x:string)=>new Date(x).toLocaleString("de-DE");
const signal=(x:number|undefined,unit:string)=>x===undefined?"—":x.toFixed(1)+" "+unit;
const regionPattern=/^[A-Za-z0-9_.:-]{0,32}$/;
const observerPattern=/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const nodePattern=/^[a-f0-9]{64}$/;
export function validateRegionDirectory(value:Directory,hours:number,region?:string):Directory{
 if(!value||value.source!=="admin_observer_metadata"||value.hours!==hours||value.region!==region||
 !Number.isFinite(Date.parse(value.since))||!Number.isFinite(Date.parse(value.until))||Date.parse(value.since)>=Date.parse(value.until))throw Error("Ungültige Regionsantwort.");
 for(const [key,pattern]of [["regions",regionPattern],["observers",observerPattern],["nodes",nodePattern]] as const){
  const rows=value[key];
  if(!Array.isArray(rows)||rows.length>100||typeof value[`${key}_truncated`]!=="boolean"||
   rows.some(row=>!row||typeof row.key!=="string"||!pattern.test(row.key)||!count(row.receipts)||row.receipts===0||!count(row.observers)||!count(row.verified_nodes)||row.observers>row.receipts||row.verified_nodes>row.receipts||
    !Number.isFinite(Date.parse(row.first_seen))||!Number.isFinite(Date.parse(row.last_seen))||Date.parse(row.first_seen)>Date.parse(row.last_seen)||
    typeof row.receipt_id!=="string"||!/^[1-9][0-9]{0,19}$/.test(row.receipt_id)||(row.receipt_id.length===20&&row.receipt_id>"18446744073709551615")||
    [row.average_rssi,row.average_snr].some(n=>n!==undefined&&(typeof n!=="number"||!Number.isFinite(n)))))throw Error("Ungültige Regionsbelege.");
 }
 if(region===undefined&&(value.observers.length||value.nodes.length||value.rssi_distribution||value.snr_distribution||value.hourly))throw Error("Unerwartete Regionsdetails.");
 if(region!==undefined){
  for(const [d,lo,hi,step]of [[value.rssi_distribution,-180,20,10],[value.snr_distribution,-80,80,5]] as const){
   if(!d||!count(d.samples)||!count(d.missing_or_invalid)||!Array.isArray(d.buckets)||d.buckets.length>(hi-lo)/step+1||
    d.buckets.some((b,i)=>!b||!Number.isInteger(b.lower)||b.lower<lo||b.lower>hi||b.lower%step!==0||b.upper!==b.lower+step||!count(b.count)||b.count===0||(i>0&&d.buckets[i-1].lower>=b.lower))||
    d.buckets.reduce((sum,b)=>sum+b.count,0)!==d.samples||
    (d.samples>0? [d.minimum,d.maximum,d.mean].some(n=>typeof n!=="number"||!Number.isFinite(n)||n<lo||n>hi)||d.minimum!>d.mean!||d.mean!>d.maximum!: [d.minimum,d.maximum,d.mean].some(n=>n!==undefined)))throw Error("Ungültige regionale Signalverteilung.");
  }
  const points=value.hourly??[];
  if(!Array.isArray(points)||points.length>hours+1||points.some((p,i)=>!p||!Number.isFinite(Date.parse(p.hour))||!count(p.receipts)||!count(p.unique_frames)||!count(p.observers)||p.unique_frames>p.receipts||p.observers>p.receipts||(i>0&&points[i-1].hour>=p.hour)))throw Error("Ungültige regionale Zeitreihe.");
 }
 return value;
}
export function regionDirectoryCsv(data:Directory){
 const rows:(string|number)[][]=[["Bereich","Regionsfilter","Kennung","Empfänge","Observer","Signaturgeprüfte Nodes","Erster Empfang","Letzter Empfang","RSSI dBm","SNR dB","Paketbeleg-ID","Auswahl begrenzt","Zeitraum ab","Zeitraum bis"]];
 for(const kind of ["regions","observers","nodes"] as const){
  for(const row of data[kind])rows.push([kind,data.region??"",row.key,row.receipts,row.observers,row.verified_nodes,row.first_seen,row.last_seen,row.average_rssi??"",row.average_snr??"",row.receipt_id,String(data[`${kind}_truncated`]),data.since,data.until]);
  if(data[`${kind}_truncated`])rows.push([kind,data.region??"","WEITERE GRUPPEN NICHT EXPORTIERT","","","","","","","","","true",data.since,data.until]);
 }
 return rows.map(row=>row.map(v=>csvField(String(v))).join(";")).join("\r\n");
}
export function regionSignalCsv(data:Directory){
 const rows:(string|number)[][]=[["Bereich","Empfangsregion","Stunde UTC","Untergrenze inkl.","Obergrenze exkl.","Messwerte/Empfänge","Fehlend/ungültig","Min","Max","Mittelwert","Eindeutige Frames in Stunde","Observer","Ab UTC","Bis UTC"]];
 for(const [name,d]of [["RSSI",data.rssi_distribution],["SNR",data.snr_distribution]] as const){
  if(!d)continue;
  rows.push([name+" Zusammenfassung",data.region??"","","","",d.samples,d.missing_or_invalid,d.minimum??"",d.maximum??"",d.mean??"","","",data.since,data.until]);
  for(const b of d.buckets)rows.push([name,data.region??"","",b.lower,b.upper,b.count,"","","","","","",data.since,data.until]);
 }
 for(const p of data.hourly??[])rows.push(["Empfangszeitreihe",data.region??"",p.hour,"","",p.receipts,"","","","",p.unique_frames,p.observers,data.since,data.until]);
 return rows.map(row=>row.map(v=>csvField(String(v))).join(";")).join("\r\n");
}
function RegionSignals({data}:{data:Directory}){
 const max=Math.max(1,...(data.hourly??[]).map(p=>p.receipts));
 return <section aria-label="Regionale Empfangssignal- und Zeitstatistik">
  <h5>Empfangssignalverteilung</h5><p className="caption">Nur gespeicherte Messwerte am jeweiligen Observer. Nullwerte bleiben gültige Meldungen; fehlende oder außerhalb der Ingest-Grenzen liegende Werte werden separat gezählt. Keine Ende-zu-Ende-SNR, keine Zustellquote.</p>
  {([["RSSI","dBm",data.rssi_distribution],["SNR","dB",data.snr_distribution]] as const).map(([name,unit,d])=>d&&<section key={name}>
   <h6>{name} ({unit})</h6><p>{d.samples} Messwerte · {d.missing_or_invalid} fehlend/ungültig · Min {signal(d.minimum,unit)} · Mittel {signal(d.mean,unit)} · Max {signal(d.maximum,unit)}</p>
   <div className="region-signal-bars" role="img" aria-label={name+"-Verteilung: "+d.buckets.map(b=>b.lower+" bis unter "+b.upper+" "+unit+": "+b.count).join(", ")}>{d.buckets.map(b=><div key={b.lower}><span>{b.lower} bis unter {b.upper}</span><div aria-hidden="true"><i style={{width:100*b.count/Math.max(1,...d.buckets.map(v=>v.count))+"%"}}/></div><strong>{b.count}</strong></div>)}</div>
  </section>)}
  <h5>Empfänge nach UTC-Stunde</h5><p className="caption">Nur Stunden mit gespeicherten Empfängen; erste und letzte Stunde können unvollständig sein. Ein Frame kann in mehreren Stunden erscheinen. Fehlende Stunden sind kein Ausfallnachweis.</p>
  <div className="region-signal-bars" role="img" aria-label={(data.hourly??[]).map(p=>p.hour+": "+p.receipts+" Empfänge").join(", ")||"Keine Stundenbelege"}>{(data.hourly??[]).map(p=><div key={p.hour}><span>{time(p.hour)}</span><div aria-hidden="true"><i style={{width:100*p.receipts/max+"%"}}/></div><strong>{p.receipts}</strong></div>)}</div>
  <button type="button" onClick={()=>download("observer-regionssignal.csv",regionSignalCsv(data),"text/csv;charset=utf-8")}>Regionale Signal- und Zeitstatistik als CSV</button>
 </section>;
}
export function ObserverRegionDirectory({hours,onOpenObservation}:{hours:number;onOpenObservation?:(id:string)=>void}){
 const[data,setData]=useState<Directory>(),[selectedRegion,setSelectedRegion]=useState<string>(),[status,setStatus]=useState(""),[busy,setBusy]=useState(false),[selectedObserver,setSelectedObserver]=useState<string>(),[selectedNode,setSelectedNode]=useState<string>();
 const request=useRef<AbortController|null>(null);
 async function load(region?:string){
  request.current?.abort();const controller=new AbortController();request.current=controller;
  setSelectedRegion(region);setSelectedNode(undefined);setSelectedObserver(undefined);setData(undefined);setBusy(true);setStatus("Regionsdaten werden geladen.");
  try{
   const q=new URLSearchParams({hours:String(hours)});if(region!==undefined)q.set("region",region);
   const result=validateRegionDirectory(await adminApi<Directory>("observer/region-directory?"+q,{signal:controller.signal}),hours,region);
   if(request.current!==controller||controller.signal.aborted)return;
   setData(result);setStatus("Gespeicherte Empfangsregionen geladen.");
  }catch(e){if(!controller.signal.aborted)setStatus(e instanceof Error?e.message:"Regionsdaten nicht verfügbar.");}
  finally{if(request.current===controller){request.current=null;setBusy(false);}}
 }
 useEffect(()=>{void load();return()=>{request.current?.abort();request.current=null;};},[hours]);
 function table(kind:"regions"|"observers"|"nodes",title:string){
  const rows=data?.[kind]??[];
  return <section><h5>{title}</h5>{data?.[`${kind}_truncated`]&&<p role="status">Mehr als 100 Gruppen; Tabelle und CSV enthalten nur die 100 häufigsten.</p>}
   {!rows.length?<p className="empty">Keine gespeicherten Belege für diese Auswahl.</p>:<div className="table-wrap region-directory-results"><table role="table" aria-label={title}><thead role="rowgroup"><tr role="row">{["Kennung","Empfänge","Observer","Geprüfte Nodes","Ø RSSI / SNR","Letzter Empfang","Aktion"].map(x=><th role="columnheader" scope="col" key={x}>{x}</th>)}</tr></thead><tbody role="rowgroup">{rows.map(row=><tr role="row" key={row.key}>
    <td role="cell" data-label="Kennung"><code>{row.key||"Ohne Regionscode"}</code></td><td role="cell" data-label="Empfänge">{row.receipts}</td><td role="cell" data-label="Observer">{row.observers}</td><td role="cell" data-label="Geprüfte Nodes">{row.verified_nodes}</td>
    <td role="cell" data-label="Ø RSSI / SNR">{signal(row.average_rssi,"dBm")} / {signal(row.average_snr,"dB")}</td><td role="cell" data-label="Letzter Empfang">{time(row.last_seen)}</td><td role="cell" data-label="Aktion"><div className="actions">
     {kind==="regions"?<button type="button" onClick={()=>void load(row.key)}>Region {row.key||"ohne Code"} öffnen</button>:kind==="observers"?<button type="button" onClick={()=>{setSelectedNode(undefined);setSelectedObserver(row.key)}}>Observer {row.key} öffnen</button>:<button type="button" onClick={()=>{setSelectedObserver(undefined);setSelectedNode(row.key)}}>Node-Detail öffnen</button>}
     {onOpenObservation&&<button type="button" onClick={()=>onOpenObservation(row.receipt_id)}>Paketbeleg öffnen</button>}
    </div></td></tr>)}</tbody></table></div>}
  </section>;
 }
 return <section className="panel" aria-label="Empfangsregionsverzeichnis"><h4>Empfangsregionsverzeichnis</h4>
  <p className="caption">Empfangsregionen sind gespeicherte Zuordnungen von Empfangsbelegen. Sie sind keine geografischen Grenzen, IATA-Zuordnungen, Funkreichweiten oder bestätigten Senderstandorte. Gezählt werden Empfänge und bei Nodes ausschließlich signaturgeprüfte öffentliche ADVERT-Identitäten.</p>
  <div className="actions">{selectedRegion!==undefined&&<button type="button" disabled={busy} onClick={()=>void load()}>Alle Empfangsregionen</button>}<button type="button" disabled={busy} onClick={()=>void load(selectedRegion)}>Regionsdaten aktualisieren</button><button type="button" disabled={!data?.regions.length||busy} onClick={()=>data&&download("observer-empfangsregionen.csv",regionDirectoryCsv(data),"text/csv;charset=utf-8")}>Regionsauswertung als CSV</button></div>
  <p role="status">{status}</p>
  {data&&<><p className="caption">Ab {time(data.since)} bis {time(data.until)}. Beleg- und Detailansichten verwenden den ausgewählten rollierenden Zeitraum; spätere Abfragen können neue Empfänge enthalten.</p>
   {table("regions",selectedRegion===undefined?"Empfangsregionen":"Ausgewählte Empfangsregion")}
   {selectedRegion!==undefined&&<><RegionSignals data={data}/>{table("observers","Observer dieser Empfangsregion")}{table("nodes","Signaturgeprüfte Nodes dieser Empfangsregion")}
    {selectedObserver&&<ObserverDetail observerId={selectedObserver} region={selectedRegion} hours={hours} onClose={()=>setSelectedObserver(undefined)} onOpenObservation={onOpenObservation} onOpenNode={id=>{setSelectedObserver(undefined);setSelectedNode(id)}}/>}
    {selectedNode&&<><p className="caption">Node-Detail umfasst alle gespeicherten Empfangsregionen im ausgewählten Zeitraum.</p><ObserverNodeDetail id={selectedNode} hours={hours} onClose={()=>setSelectedNode(undefined)} onOpenNode={setSelectedNode} onOpenObservation={onOpenObservation}/></>}
   </>}
  </>}
 </section>;
}
