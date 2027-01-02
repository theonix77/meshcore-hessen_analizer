import{useEffect,useRef,useState}from "react";
import{adminApi}from "./adminApi";
import{csvField,download}from "./storage";
import{ObserverDetail}from "./ObserverDetail";
import{ObserverNodeDetail}from "./ObserverNodeDetail";
import "./ObserverRegionDirectory.css";

type Stat={key:string;receipts:number;observers:number;verified_nodes:number;first_seen:string;last_seen:string;average_rssi?:number;average_snr?:number;receipt_id:string};
type SignalBucket={lower:number;upper:number;count:number};
type Distribution={samples:number;missing_or_invalid:number;minimum?:number;maximum?:number;mean?:number;buckets:SignalBucket[]};
type Hourly={hour:string;receipts:number;unique_frames:number;observers:number;rssi_samples:number;snr_samples:number;average_rssi?:number;average_snr?:number};
type PathCount={value:number;receipts:number};
type PathCategories={hashed:number;empty:number;trace:number;unclassified:number};
type PathHour=PathCategories&{hour:string;multi_byte:number};
type PathDistribution=PathCategories&{widths:PathCount[];lengths:PathCount[];hourly:PathHour[]};
type TrafficPoint={region:string;hour:string;receipts:number};
type TrafficOverview={total:number;unique_frames:number;observers:number;region_groups:number;hourly:Hourly[];regions:TrafficPoint[]};
type NodeRole={role:number;nodes:number};
type ObserverRankRegions={observer_id:string;regions:{region:string;receipts:number}[];truncated:boolean};
type Directory={source:"admin_observer_metadata";hours:number;since:string;until:string;region?:string;regions:Stat[];observers:Stat[];nodes:Stat[];regions_truncated:boolean;observers_truncated:boolean;nodes_truncated:boolean;rssi_distribution?:Distribution;snr_distribution?:Distribution;hourly?:Hourly[];path_distribution?:PathDistribution;traffic_overview?:TrafficOverview;node_roles:NodeRole[];observer_regions?:ObserverRankRegions[]};
const count=(value:unknown)=>typeof value==="number"&&Number.isSafeInteger(value)&&value>=0;
const time=(x:string)=>new Date(x).toLocaleString("de-DE");
const utcHour=(x:string)=>new Date(x).toLocaleString("de-DE",{timeZone:"UTC",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"});
const decimal=(x:number,digits=1)=>x.toLocaleString("de-DE",{minimumFractionDigits:digits,maximumFractionDigits:digits});
const signal=(x:number|undefined,unit:string)=>x===undefined?"—":decimal(x)+" "+unit;
const regionPattern=/^[A-Za-z0-9_.:-]{0,32}$/;
const observerPattern=/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const nodePattern=/^[a-f0-9]{64}$/;
export function validateRegionDirectory(value:Directory,hours:number,region?:string):Directory{
 if(!value||value.source!=="admin_observer_metadata"||value.hours!==hours||value.region!==region||
 !Number.isFinite(Date.parse(value.since))||!Number.isFinite(Date.parse(value.until))||Date.parse(value.since)>=Date.parse(value.until)||Math.abs(Date.parse(value.until)-Date.parse(value.since)-hours*3600000)>1000)throw Error("Ungültige Regionsantwort.");
 for(const [key,pattern]of [["regions",regionPattern],["observers",observerPattern],["nodes",nodePattern]] as const){
  const rows=value[key];
  if(!Array.isArray(rows)||rows.length>100||typeof value[`${key}_truncated`]!=="boolean"||
   rows.some(row=>!row||typeof row.key!=="string"||!pattern.test(row.key)||!count(row.receipts)||row.receipts===0||!count(row.observers)||!count(row.verified_nodes)||row.observers>row.receipts||row.verified_nodes>row.receipts||
    !Number.isFinite(Date.parse(row.first_seen))||!Number.isFinite(Date.parse(row.last_seen))||Date.parse(row.first_seen)>Date.parse(row.last_seen)||
    typeof row.receipt_id!=="string"||!/^[1-9][0-9]{0,19}$/.test(row.receipt_id)||(row.receipt_id.length===20&&row.receipt_id>"18446744073709551615")||
    [row.average_rssi,row.average_snr].some(n=>n!==undefined&&(typeof n!=="number"||!Number.isFinite(n)))))throw Error("Ungültige Regionsbelege.");
 }
 if(region===undefined&&(value.nodes.length||value.hourly||value.path_distribution))throw Error("Unerwartete Regionsdetails.");
  for(const [d,lo,hi,step]of [[value.rssi_distribution,-180,20,10],[value.snr_distribution,-80,80,5]] as const){
   if(!d||!count(d.samples)||!count(d.missing_or_invalid)||!Array.isArray(d.buckets)||d.buckets.length>(hi-lo)/step+1||
    d.buckets.some((b,i)=>!b||!Number.isInteger(b.lower)||b.lower<lo||b.lower>hi||b.lower%step!==0||b.upper!==b.lower+step||!count(b.count)||b.count===0||(i>0&&d.buckets[i-1].lower>=b.lower))||
    d.buckets.reduce((sum,b)=>sum+b.count,0)!==d.samples||
    (d.samples>0? [d.minimum,d.maximum,d.mean].some(n=>typeof n!=="number"||!Number.isFinite(n)||n<lo||n>hi)||d.minimum!>d.mean!||d.mean!>d.maximum!: [d.minimum,d.maximum,d.mean].some(n=>n!==undefined)))throw Error("Ungültige regionale Signalverteilung.");
  }

 if(!Array.isArray(value.node_roles)||value.node_roles.length>256||value.node_roles.some((r,i)=>!r||!count(r.role)||r.role>255||!count(r.nodes)||r.nodes===0||(i>0&&value.node_roles[i-1].role>=r.role)))throw Error("Ungültige Node-Rollenverteilung.");
 const nodeRoleTotal=value.node_roles.reduce((n,r)=>n+r.nodes,0);
 const validHour=(hour:string)=>/^\d{4}-\d{2}-\d{2}T\d{2}:00:00Z$/.test(hour)&&Number.isFinite(Date.parse(hour))&&Date.parse(hour)>=Math.floor(Date.parse(value.since)/3600000)*3600000&&Date.parse(hour)<=Date.parse(value.until);
 const validSignalPoint=(p:Hourly)=>[[p.rssi_samples,p.average_rssi,-180,20],[p.snr_samples,p.average_snr,-80,80]].every(([n,mean,lo,hi])=>count(n)&&Number(n)<=p.receipts&&(n===0?mean===undefined:typeof mean==="number"&&Number.isFinite(mean)&&mean>=Number(lo)&&mean<=Number(hi)));
 const validateSignalSums=(points:Hourly[])=>{
  const total=points.reduce((n,p)=>n+p.receipts,0);
  for(const [metric,d] of [["rssi_samples",value.rssi_distribution],["snr_samples",value.snr_distribution]] as const)if(!d||d.samples+d.missing_or_invalid!==total||points.reduce((n,p)=>n+p[metric],0)!==d.samples)throw Error("Abweichende Signalstichproben.");
 };
 if(region===undefined){
  const choices=value.observer_regions??[];
  if(!Array.isArray(choices)||choices.length!==value.observers.length)throw Error("Ungültige Observer-Regionsauswahl.");
  const seenObservers=new Set<string>();
  for(const entry of choices){const row=value.observers.find(o=>o.key===entry.observer_id);if(!row||seenObservers.has(entry.observer_id)||typeof entry.truncated!=="boolean"||!Array.isArray(entry.regions)||entry.regions.length===0||entry.regions.length>20||(entry.truncated&&entry.regions.length!==20))throw Error("Ungültige Observer-Regionsbelege.");seenObservers.add(entry.observer_id);
   const keys=new Set<string>();let sum=0;for(const choice of entry.regions){if(!choice||typeof choice.region!=="string"||!regionPattern.test(choice.region)||keys.has(choice.region)||!count(choice.receipts)||choice.receipts===0)throw Error("Ungültige Regionsbelege.");keys.add(choice.region);sum+=choice.receipts;}if(sum>row.receipts||(!entry.truncated&&sum!==row.receipts))throw Error("Abweichende Observer-Empfangssumme.");}
  const traffic=value.traffic_overview;
  if(!traffic||!count(traffic.total)||!count(traffic.unique_frames)||traffic.unique_frames>traffic.total||!count(traffic.observers)||traffic.observers>traffic.total||!count(traffic.region_groups)||traffic.region_groups>traffic.total||traffic.region_groups<value.regions.length||(!value.regions_truncated&&traffic.region_groups!==value.regions.length)||!Array.isArray(traffic.hourly)||traffic.hourly.length>hours+1||!Array.isArray(traffic.regions)||traffic.regions.length>100*(hours+1))throw Error("Ungültige regionsübergreifende Verkehrsstatistik.");
  if(traffic.hourly.some((p,i)=>!p||!validHour(p.hour)||!count(p.receipts)||p.receipts===0||!count(p.unique_frames)||!count(p.observers)||!validSignalPoint(p)||p.unique_frames>p.receipts||p.unique_frames>traffic.unique_frames||p.observers>p.receipts||p.observers>traffic.observers||(i>0&&traffic.hourly[i-1].hour>=p.hour))||traffic.hourly.reduce((n,p)=>n+p.receipts,0)!==traffic.total)throw Error("Ungültige Gesamtzeitreihe.");
  validateSignalSums(traffic.hourly);
  const observerTotal=value.observers.reduce((n,r)=>n+r.receipts,0);
  if(value.observers.some(r=>r.observers!==1)||observerTotal>traffic.total||value.observers.length>traffic.observers||(!value.observers_truncated&&(observerTotal!==traffic.total||value.observers.length!==traffic.observers)))throw Error("Abweichende Observer-Ranglistensummen.");
  if(nodeRoleTotal>traffic.total)throw Error("Abweichende Node-Rollenverteilung.");
  const regionTotals=new Map(value.regions.map(r=>[r.key,r.receipts])),hourTotals=new Map(traffic.hourly.map(p=>[p.hour,p.receipts])),seen=new Set<string>(),byRegion=new Map<string,number>(),byHour=new Map<string,number>();
  for(const p of traffic.regions){
   if(!p||!regionTotals.has(p.region)||!hourTotals.has(p.hour)||!count(p.receipts)||p.receipts===0)throw Error("Ungültige regionale Zeitreihe.");
   const key=p.region+"|"+p.hour;if(seen.has(key))throw Error("Doppelte regionale Stunde.");seen.add(key);
   byRegion.set(p.region,(byRegion.get(p.region)??0)+p.receipts);byHour.set(p.hour,(byHour.get(p.hour)??0)+p.receipts);
  }
  for(const [key,n]of regionTotals)if(byRegion.get(key)!==n)throw Error("Abweichende regionale Summen.");
  for(const [hour,n]of hourTotals){const regional=byHour.get(hour)??0;if(regional>n||(!value.regions_truncated&&regional!==n))throw Error("Abweichende Stundensummen.");}
 }
 if(region!==undefined){
  if(value.traffic_overview!==undefined||value.observer_regions!==undefined)throw Error("Unerwartete Gesamtverkehrsstatistik.");
  const points=value.hourly??[];
  if(!Array.isArray(points)||points.length>hours+1||points.some((p,i)=>!p||!validHour(p.hour)||!count(p.receipts)||!count(p.unique_frames)||!count(p.observers)||!validSignalPoint(p)||p.unique_frames>p.receipts||p.observers>p.receipts||(i>0&&points[i-1].hour>=p.hour)))throw Error("Ungültige regionale Zeitreihe.");
  validateSignalSums(points);
  if(nodeRoleTotal!==value.regions.reduce((n,r)=>n+r.verified_nodes,0))throw Error("Abweichende regionale Node-Zahl.");
  const p=value.path_distribution;
  const validCats=(x:PathCategories)=>!!x&&[x.hashed,x.empty,x.trace,x.unclassified].every(count);
  const sumCats=(x:PathCategories)=>x.hashed+x.empty+x.trace+x.unclassified;
  const validBins=(rows:PathCount[],lo:number,hi:number)=>Array.isArray(rows)&&rows.length<=hi-lo+1&&rows.every((b,i)=>!!b&&Number.isInteger(b.value)&&b.value>=lo&&b.value<=hi&&count(b.receipts)&&b.receipts>0&&(i===0||rows[i-1].value<b.value));
  if(!p||!validCats(p)||!validBins(p.widths,1,3)||!validBins(p.lengths,0,63)||p.widths.reduce((sum,b)=>sum+b.receipts,0)!==p.hashed||p.lengths.reduce((sum,b)=>sum+b.receipts,0)!==p.hashed+p.empty||
   !Array.isArray(p.hourly)||p.hourly.length!==points.length||p.hourly.some((row,i)=>!validCats(row)||row.hour!==points[i].hour||!count(row.multi_byte)||row.multi_byte>row.hashed||sumCats(row)!==points[i].receipts)||
   p.hourly.reduce((sum,row)=>sum+sumCats(row),0)!==sumCats(p))throw Error("Ungültige regionale Pfadstatistik.");
 }
 return value;
}
export function regionDirectoryCsv(data:Directory){
 const rows:(string|number)[][]=[["Bereich","Regionsfilter","Kennung","Empfänge","Observer","Signaturgeprüfte Nodes","Erster Empfang","Letzter Empfang","RSSI dBm","SNR dB","Paketbeleg-ID","Auswahl begrenzt","Zeitraum ab","Zeitraum bis"]];
 for(const kind of ["regions","observers","nodes"] as const){
  for(const row of data[kind])rows.push([kind,data.region??"",row.key,row.receipts,row.observers,row.verified_nodes,row.first_seen,row.last_seen,row.average_rssi??"",row.average_snr??"",row.receipt_id,String(data[`${kind}_truncated`]),data.since,data.until]);
  if(data[`${kind}_truncated`])rows.push([kind,data.region??"","WEITERE GRUPPEN NICHT EXPORTIERT","","","","","","","","","true",data.since,data.until]);
 }
 for(const group of data.observer_regions??[]){for(const p of group.regions)rows.push(["Observer-Regionsbeleg",p.region,group.observer_id,p.receipts,"","","","","","","",String(group.truncated),data.since,data.until]);if(group.truncated)rows.push(["Observer-Regionsbeleg","",group.observer_id,"","","","","","","","","true",data.since,data.until]);}
 return rows.map(row=>row.map(v=>csvField(String(v))).join(";")).join("\r\n");
}
export function regionSignalCsv(data:Directory){
 const rows:(string|number)[][]=[["Bereich","Empfangsregion","Stunde UTC","Untergrenze inkl.","Obergrenze exkl.","Messwerte/Empfänge","Fehlend/ungültig","Min","Max","Mittelwert","Eindeutige Frames in Stunde","Observer","RSSI-Messwerte","Ø RSSI dBm","SNR-Messwerte","Ø SNR dB","Ab UTC","Bis UTC"]];
 for(const [name,d]of [["RSSI",data.rssi_distribution],["SNR",data.snr_distribution]] as const){
  if(!d)continue;
  rows.push([name+" Zusammenfassung",data.region??"","","","",d.samples,d.missing_or_invalid,d.minimum??"",d.maximum??"",d.mean??"","","","","","","",data.since,data.until]);
  for(const b of d.buckets)rows.push([name,data.region??"","",b.lower,b.upper,b.count,"","","","","","","","","","",data.since,data.until]);
 }
 for(const p of data.hourly??data.traffic_overview?.hourly??[])rows.push(["Empfangszeitreihe",data.region??"",p.hour,"","",p.receipts,"","","","",p.unique_frames,p.observers,p.rssi_samples,p.average_rssi??"",p.snr_samples,p.average_snr??"",data.since,data.until]);
 return rows.map(row=>row.map(v=>csvField(String(v))).join(";")).join("\r\n");
}
export function regionPathCsv(data:Directory){
 const p=data.path_distribution;
 const rows:(string|number)[][]=[["Empfangsregion","Bereich","Wert","Empfänge","Pfad leer","TRACE","Nicht klassifizierbar","Mehrbytepfade","Ab UTC","Bis UTC"]];
 if(p){
  rows.push([data.region??"","Kategorien","",p.hashed,p.empty,p.trace,p.unclassified,p.widths.filter(x=>x.value>1).reduce((sum,x)=>sum+x.receipts,0),data.since,data.until]);
  for(const [kind,bins]of [["Hashbreite",p.widths],["Pfadpositionen",p.lengths]] as const)for(const b of bins)rows.push([data.region??"",kind,b.value,b.receipts,"","","","",data.since,data.until]);
  for(const h of p.hourly)rows.push([data.region??"","UTC-Stunde",h.hour,h.hashed,h.empty,h.trace,h.unclassified,h.multi_byte,data.since,data.until]);
 }
 return rows.map(row=>row.map(v=>csvField(String(v))).join(";")).join("\r\n");
}
export function regionTrafficCsv(data:Directory){
 const rows:(string|number)[][]=[["Bereich","Empfangsregion","Stunde UTC","Empfänge","Eindeutige Frames","Observer","Empfangsregionsgruppen","Ab UTC","Bis UTC"]];
 const traffic=data.traffic_overview;
 if(traffic){
  rows.push(["Gesamtzeitraum","", "",traffic.total,traffic.unique_frames,traffic.observers,traffic.region_groups,data.since,data.until]);
  for(const p of traffic.hourly)rows.push(["Alle Regionen","",p.hour,p.receipts,p.unique_frames,p.observers,"",data.since,data.until]);
  for(const p of traffic.regions)rows.push(["Empfangsregion",p.region,p.hour,p.receipts,"","","",data.since,data.until]);
  if(data.regions_truncated)rows.push(["Weitere Regionen nicht einzeln aufgeschlüsselt","","","","","","",data.since,data.until]);
 }
 return rows.map(row=>row.map(v=>csvField(String(v))).join(";")).join("\r\n");
}
function RegionTraffic({data}:{data:Directory}){
 const [chosen,setChosen]=useState<string[]>([]);const t=data.traffic_overview;if(!t)return null;
 const active=chosen.length?chosen:data.regions.slice(0,3).map(r=>r.key);
 const values=new Map(t.regions.map(p=>[p.region+"|"+p.hour,p.receipts]));
 const max=Math.max(1,...t.hourly.map(p=>p.receipts));
 const peak=t.hourly.reduce<Hourly|undefined>((best,p)=>!best||p.receipts>best.receipts?p:best,undefined);
 const hours=Array.from({length:Math.floor(Date.parse(data.until)/3600000)-Math.floor(Date.parse(data.since)/3600000)+1},(_,i)=>new Date((Math.floor(Date.parse(data.since)/3600000)+i)*3600000).toISOString().replace(".000Z","Z"));
 const byHour=new Map(t.hourly.map(p=>[p.hour,p]));
 const days=[...new Set(hours.map(h=>h.slice(0,10)))];
 return <section aria-label="Regionsübergreifender Verkehr">
  <h5>Regionsübergreifender Verkehr</h5><p className="caption">Empfänge aller Observer nach UTC-Stunde, keine eindeutigen Aussendungen. Frame-Fingerabdrücke, Observer und Empfangsregionsgruppen werden über den gesamten Zeitraum jeweils nur einmal gezählt (einschließlich der Gruppe ohne Regionscode). Nicht gespeicherte Stunden sind keine Nullmessungen. Die erste und letzte Stunde können unvollständig sein.</p>
  <div className="observer-summary-kpis"><div><small>Empfänge aller Regionen</small><strong>{t.total}</strong></div><div><small>Unterschiedliche Frame-Fingerabdrücke</small><strong>{t.unique_frames}</strong></div><div><small>Observer im Zeitraum</small><strong>{t.observers}</strong></div><div><small>Empfangsregionsgruppen</small><strong>{t.region_groups}</strong></div><div><small>Erfasste Stunden</small><strong>{t.hourly.length} / {hours.length}</strong></div><div><small>Stärkste belegte Stunde</small><strong>{peak?.receipts??"—"}</strong>{peak&&<small>{peak.hour.slice(0,16).replace("T"," ")} UTC</small>}</div></div>
  {data.regions_truncated&&<p className="caption">Gesamtsummen aus allen Regionen; nur die 100 häufigsten Regionen sind einzeln auswählbar.</p>}
  {data.regions.length>0&&<fieldset className="region-traffic-select"><legend>Vergleichsregionen (1 bis 3)</legend>{data.regions.map(r=><label key={r.key}><input type="checkbox" checked={active.includes(r.key)} disabled={(!active.includes(r.key)&&active.length>=3)||(active.includes(r.key)&&active.length===1)} onChange={()=>{const next=active.includes(r.key)?active.filter(k=>k!==r.key):[...active,r.key];setChosen(next.length?next:active)}}/>{r.key||"Ohne Code"} ({decimal(100*r.receipts/Math.max(1,t.total))} %)</label>)}</fieldset>}
  <h6>Gesamttrend und regionale Anteile</h6>
  <div className="region-signal-bars" role="img" aria-label={t.hourly.map(p=>p.hour+": "+p.receipts+" Empfänge").join(", ")||"Keine Stundenbelege"}>{t.hourly.map(p=><div key={p.hour}><span>{p.hour.slice(5,16).replace("T"," ")}</span><div aria-hidden="true"><i style={{width:100*p.receipts/max+"%"}}/></div><strong>{p.receipts}</strong></div>)}</div>
  <div className="table-wrap region-directory-results"><table role="table" aria-label="Regionale Stundenvergleiche"><thead role="rowgroup"><tr role="row"><th scope="col">UTC-Stunde</th><th scope="col">Alle</th>{active.map(k=><th key={k} scope="col">{k||"Ohne Code"}</th>)}</tr></thead><tbody role="rowgroup">{t.hourly.map(p=><tr key={p.hour} role="row"><td data-label="UTC-Stunde">{p.hour.slice(0,16).replace("T"," ")}</td><td data-label="Alle">{p.receipts}</td>{active.map(k=><td key={k} data-label={k||"Ohne Code"}>{values.get(k+"|"+p.hour)??"—"}</td>)}</tr>)}</tbody></table></div>
  <h6>Stündliche Verkehrs-Heatmap (UTC)</h6><p className="caption">Punkt = keine gespeicherten Belege. Die Farbe zeigt die Empfangszahl relativ zur stärksten belegten Stunde.</p><div className="region-traffic-heatmap" tabIndex={0} role="region" aria-label="Stündliche Verkehrs-Heatmap"><table role="table"><thead role="rowgroup"><tr role="row"><th scope="col">Datum</th>{Array.from({length:24},(_,h)=><th key={h} scope="col">{String(h).padStart(2,"0")}</th>)}</tr></thead><tbody role="rowgroup">{days.map(day=><tr role="row" key={day}><th scope="row">{day.slice(5)}</th>{Array.from({length:24},(_,h)=>{const hour=day+"T"+String(h).padStart(2,"0")+":00:00Z",p=byHour.get(hour);return <td role="cell" data-hour={String(h).padStart(2,"0")} key={h} title={hour+": "+(p?p.receipts+" Empfänge":"keine Belege")} aria-label={hour+": "+(p?p.receipts+" Empfänge":"keine Belege")} style={p?{backgroundColor:"color-mix(in srgb,var(--accent-ink) "+Math.max(8,35*p.receipts/max)+"%,var(--button))"}:undefined}>{p?p.receipts:"·"}</td>})}</tr>)}</tbody></table></div>
  <button type="button" onClick={()=>download("observer-regionsverkehr.csv",regionTrafficCsv(data),"text/csv;charset=utf-8")}>Regionsverkehr als CSV</button>
 </section>;
}
function RegionPaths({data}:{data:Directory}){
 const p=data.path_distribution;if(!p)return null;
 const multi=p.widths.filter(b=>b.value>1).reduce((sum,b)=>sum+b.receipts,0);
 const max=Math.max(1,...p.lengths.map(b=>b.receipts));
 return <section aria-label="Regionale Pfadstatistik"><h5>Hashbreiten und Pfadpositionen</h5>
  <p className="caption">Nur gespeicherte v1-Header mit konsistenten Pfaddimensionen. Direktpfade enthalten verbleibende, Flood-Pfade angehängte Positionen; sie beweisen keine zurückgelegte Entfernung. TRACE-Ziele und SNR-Fortschritt zählen separat. Leere Pfade gehen nicht in die Hashbreitenstatistik ein.</p>
  <div className="observer-summary-kpis"><div><small>Mit Hashpfad</small><strong>{p.hashed}</strong></div><div><small>Leerer Pfad</small><strong>{p.empty}</strong></div><div><small>TRACE</small><strong>{p.trace}</strong></div><div><small>Nicht klassifizierbar</small><strong>{p.unclassified}</strong></div><div><small>Mehrbyte-Anteil unter Hashpfaden</small><strong>{p.hashed?decimal(100*multi/p.hashed)+" %":"—"}</strong></div></div>
  <h6>Hashbreiten</h6><div className="region-signal-bars" role="img" aria-label={p.widths.map(b=>b.value+" Byte: "+b.receipts+" Empfänge").join(", ")||"Keine Hashbreitenbelege"}>{p.widths.map(b=><div key={b.value}><span>{b.value} Byte</span><div aria-hidden="true"><i style={{width:100*b.receipts/Math.max(1,p.hashed)+"%"}}/></div><strong>{b.receipts}</strong></div>)}</div>
  <h6>Pfadpositionen je Empfang</h6><div className="region-signal-bars" role="img" aria-label={p.lengths.map(b=>b.value+" Positionen: "+b.receipts+" Empfänge").join(", ")||"Keine Pfadbelege"}>{p.lengths.map(b=><div key={b.value}><span>{b.value} Positionen</span><div aria-hidden="true"><i style={{width:100*b.receipts/max+"%"}}/></div><strong>{b.receipts}</strong></div>)}</div>
  <h6>Mehrbyte-Anteil nach UTC-Stunde</h6><div className="region-signal-bars" role="img" aria-label={p.hourly.map(h=>h.hour+": "+h.multi_byte+" von "+h.hashed+" Hashpfaden").join(", ")||"Keine Stundenbelege"}>{p.hourly.map(h=><div key={h.hour}><span>{utcHour(h.hour)}</span><div aria-hidden="true"><i style={{width:(h.hashed?100*h.multi_byte/h.hashed:0)+"%"}}/></div><strong>{h.hashed?decimal(100*h.multi_byte/h.hashed)+" %":"—"}</strong></div>)}</div>
  <button type="button" onClick={()=>download("observer-regionspfade.csv",regionPathCsv(data),"text/csv;charset=utf-8")}>Regionale Pfadstatistik als CSV</button>
 </section>;
}
const nodeRoleNames:Record<number,string>={0:"Ohne Rolle",1:"Chat",2:"Repeater",3:"Raum",4:"Sensor",255:"Unbekannt"};
export function regionNodeRoleCsv(data:Directory){
 const rows:(string|number)[][]=[["Empfangsregion","Rollen-Code","Rolle","Signaturgeprüfte Node-Identitäten","Ab UTC","Bis UTC"]];
 for(const r of data.node_roles)rows.push([data.region??"",r.role,nodeRoleNames[r.role]??"Unbekannter Rollen-Code",r.nodes,data.since,data.until]);
 return rows.map(p=>p.map(v=>csvField(String(v))).join(";")).join("\r\n");
}
function RegionNodeRoles({data}:{data:Directory}){
 const total=data.node_roles.reduce((n,r)=>n+r.nodes,0),max=Math.max(1,...data.node_roles.map(r=>r.nodes));
 return <section aria-label="Node-Rollenverteilung"><h5>Node-Rollenverteilung</h5><p className="caption">Jede signaturgeprüfte Node-Identität zählt einmal mit der Rolle ihres letzten empfangenen ADVERTs im ausgewählten Zeitraum und Regionsfilter. Kein Nachweis eines aktiven Geräts im Funknetz.</p><p>{total} unterschiedliche signaturgeprüfte Node-Identitäten</p>{total>0?<div className="region-signal-bars" role="img" aria-label={data.node_roles.map(r=>(nodeRoleNames[r.role]??"Code "+r.role)+": "+r.nodes).join(", ")}>{data.node_roles.map(r=><div key={r.role}><span>{nodeRoleNames[r.role]??"Code "+r.role}</span><div aria-hidden="true"><i style={{width:100*r.nodes/max+"%"}}/></div><strong>{r.nodes}</strong></div>)}</div>:<p className="empty">Keine verifizierten ADVERT-Identitäten im Zeitraum.</p>}<button type="button" disabled={!total} onClick={()=>download("observer-node-rollen.csv",regionNodeRoleCsv(data),"text/csv;charset=utf-8")}>Node-Rollen als CSV</button></section>;
}
function SignalTrend({points,metric,since,until}:{points:Hourly[];metric:"rssi"|"snr";since:string;until:string}){
 const key=metric==="rssi"?"average_rssi":"average_snr";
 const unit=metric==="rssi"?"dBm":"dB";
 const values=points.flatMap(p=>p[key]===undefined?[]:[{hour:p.hour,value:p[key]!}]);
 const name=metric.toUpperCase()+"-Mittelwert nach UTC-Stunde";
 if(!values.length)return <p className="empty">Keine {metric.toUpperCase()}-Mittelwerte im Zeitraum.</p>;
 const min=Math.floor(Math.min(...values.map(v=>v.value))/5)*5,max=Math.max(min+5,Math.ceil(Math.max(...values.map(v=>v.value))/5)*5);
 const start=Math.floor(Date.parse(since)/3600000)*3600000,end=Math.floor(Date.parse(until)/3600000)*3600000;
 const x=(t:string)=>45+530*(Date.parse(t)-start)/Math.max(3600000,end-start);
 const y=(n:number)=>118-95*(n-min)/(max-min);
 return <figure className="region-signal-trend"><figcaption>{name} ({unit})</figcaption><svg viewBox="0 0 590 150" role="img" aria-label={name+": "+values.map(v=>v.hour+" "+decimal(v.value)+" "+unit).join(", ")}>
  {[min,(min+max)/2,max].map(v=><g key={v}><line x1="45" x2="575" y1={y(v)} y2={y(v)} stroke="var(--outline)"/><text x="40" y={y(v)+4} textAnchor="end" fill="currentColor" fontSize="11">{decimal(v,Number.isInteger(v)?0:1)}</text></g>)}
  {values.slice(1).map((v,i)=>Date.parse(v.hour)-Date.parse(values[i].hour)===3600000?<line key={v.hour} x1={x(values[i].hour)} x2={x(v.hour)} y1={y(values[i].value)} y2={y(v.value)} stroke="var(--accent-ink)" strokeWidth="2"/>:null)}
  {values.map(v=><circle key={v.hour} cx={x(v.hour)} cy={y(v.value)} r="3" fill="var(--accent-ink)"><title>{v.hour}: {decimal(v.value)} {unit}</title></circle>)}
  <text x="45" y="139" fill="currentColor" fontSize="10">{new Date(start).toISOString().slice(5,16).replace("T"," ")}</text><text x="575" y="139" textAnchor="end" fill="currentColor" fontSize="10">{new Date(end).toISOString().slice(5,16).replace("T"," ")} UTC</text>
 </svg></figure>;
}
function RegionSignals({data}:{data:Directory}){
 const points=data.hourly??data.traffic_overview?.hourly??[];
 const max=Math.max(1,...points.map(p=>p.receipts));
 return <section aria-label={data.region===undefined?"Gesamte Empfangssignal- und Zeitstatistik":"Regionale Empfangssignal- und Zeitstatistik"}>
  <h5>Empfangssignalverteilung</h5><p className="caption">Nur gespeicherte Messwerte am jeweiligen Observer. Nullwerte bleiben gültige Meldungen; fehlende oder außerhalb der Ingest-Grenzen liegende Werte werden separat gezählt. Keine Ende-zu-Ende-SNR, keine Zustellquote.</p>
  {([["RSSI","dBm",data.rssi_distribution],["SNR","dB",data.snr_distribution]] as const).map(([name,unit,d])=>d&&<section key={name}>
   <h6>{name} ({unit})</h6><p>{d.samples} Messwerte · {d.missing_or_invalid} fehlend/ungültig · {d.samples+d.missing_or_invalid?decimal(100*d.samples/(d.samples+d.missing_or_invalid))+" % verfügbar":"—"} · Min {signal(d.minimum,unit)} · Mittel {signal(d.mean,unit)} · Max {signal(d.maximum,unit)}</p>
   <div className="region-signal-bars" role="img" aria-label={name+"-Verteilung: "+d.buckets.map(b=>b.lower+" bis unter "+b.upper+" "+unit+": "+b.count).join(", ")}>{d.buckets.map(b=><div key={b.lower}><span>{b.lower} bis unter {b.upper}</span><div aria-hidden="true"><i style={{width:100*b.count/Math.max(1,...d.buckets.map(v=>v.count))+"%"}}/></div><strong>{b.count}</strong></div>)}</div>
  </section>)}
  <h5>Empfänge nach UTC-Stunde</h5><p className="caption">Nur Stunden mit gespeicherten Empfängen; erste und letzte Stunde können unvollständig sein. Ein Frame kann in mehreren Stunden erscheinen. Fehlende Stunden sind kein Ausfallnachweis.</p>
  <div className="region-signal-bars" role="img" aria-label={points.map(p=>p.hour+": "+p.receipts+" Empfänge").join(", ")||"Keine Stundenbelege"}>{points.map(p=><div key={p.hour}><span>{utcHour(p.hour)}</span><div aria-hidden="true"><i style={{width:100*p.receipts/max+"%"}}/></div><strong>{p.receipts}</strong></div>)}</div>
  <div className="region-signal-trends"><SignalTrend points={points} metric="rssi" since={data.since} until={data.until}/><SignalTrend points={points} metric="snr" since={data.since} until={data.until}/></div><h6>Signalverlauf und Messwertverfügbarkeit je UTC-Stunde</h6><div className="table-wrap region-directory-results"><table role="table" aria-label="Stündlicher RSSI- und SNR-Verlauf"><thead role="rowgroup"><tr role="row">{["UTC-Stunde","Empfänge","RSSI-Messwerte / Mittelwert","SNR-Messwerte / Mittelwert"].map(h=><th key={h} scope="col">{h}</th>)}</tr></thead><tbody role="rowgroup">{points.map(p=><tr key={p.hour} role="row"><td data-label="UTC-Stunde">{utcHour(p.hour)}</td><td data-label="Empfänge">{p.receipts}</td><td data-label="RSSI-Messwerte / Mittelwert">{p.rssi_samples} / {signal(p.average_rssi,"dBm")}</td><td data-label="SNR-Messwerte / Mittelwert">{p.snr_samples} / {signal(p.average_snr,"dB")}</td></tr>)}</tbody></table></div>
  <button type="button" onClick={()=>download("observer-regionssignal.csv",regionSignalCsv(data),"text/csv;charset=utf-8")}>{data.region===undefined?"Gesamte":"Regionale"} Signal- und Zeitstatistik als CSV</button>
 </section>;
}
export function ObserverRegionDirectory({hours,onOpenObservation}:{hours:number;onOpenObservation?:(id:string)=>void}){
 const[data,setData]=useState<Directory>(),[selectedRegion,setSelectedRegion]=useState<string>(),[status,setStatus]=useState(""),[busy,setBusy]=useState(false),[selectedObserver,setSelectedObserver]=useState<string>(),[selectedObserverRegion,setSelectedObserverRegion]=useState<string>(),[selectedNode,setSelectedNode]=useState<string>();
 const request=useRef<AbortController|null>(null);
 async function load(region?:string){
  request.current?.abort();const controller=new AbortController();request.current=controller;
  setSelectedRegion(region);setSelectedNode(undefined);setSelectedObserver(undefined);setSelectedObserverRegion(undefined);setData(undefined);setBusy(true);setStatus("Regionsdaten werden geladen.");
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
     {kind==="regions"?<button type="button" onClick={()=>void load(row.key)}>Region {row.key||"ohne Code"} öffnen</button>:kind==="observers"?<button type="button" onClick={()=>{setSelectedNode(undefined);setSelectedObserver(row.key);setSelectedObserverRegion(selectedRegion)}}>Observer {row.key} öffnen</button>:<button type="button" onClick={()=>{setSelectedObserver(undefined);setSelectedObserverRegion(undefined);setSelectedNode(row.key)}}>Node-Detail öffnen</button>}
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
   <RegionNodeRoles data={data}/>
   {selectedRegion===undefined&&<><RegionTraffic key={data.until} data={data}/><RegionSignals data={data}/><p className="caption">Die Observer-Rangfolge wird über alle Empfangsregionen nach exakter Observer-Kennung gebildet. Für Einzelbelege wird eine tatsächlich gespeicherte Empfangsregion ausgewählt.</p>{table("observers","Observer-Rangliste über alle Empfangsregionen")}</>}
   {selectedRegion!==undefined&&<><RegionSignals data={data}/><RegionPaths data={data}/>{table("observers","Observer dieser Empfangsregion")}{table("nodes","Signaturgeprüfte Nodes dieser Empfangsregion")}
    
   </>}
   {selectedObserver&&selectedRegion===undefined&&<section aria-label="Empfangsregionen des ausgewählten Observers"><h5>Empfangsregionen von <code>{selectedObserver}</code></h5><p className="caption">Die Auswahl enthält die gespeicherten Regionen des Observers, nicht vermutete Standorte.</p>{data.observer_regions?.find(g=>g.observer_id===selectedObserver)?.truncated&&<p role="status">Mehr als 20 Regionen vorhanden; nur die häufigsten sind dargestellt.</p>}<div className="actions">{data.observer_regions?.find(g=>g.observer_id===selectedObserver)?.regions.map(p=><button type="button" aria-pressed={p.region===selectedObserverRegion} key={p.region} onClick={()=>setSelectedObserverRegion(p.region)}>{p.region||"Ohne Regionscode"} · {p.receipts} Empfänge öffnen</button>)}</div></section>}
   {selectedObserver&&selectedObserverRegion!==undefined&&<ObserverDetail observerId={selectedObserver} region={selectedObserverRegion} hours={hours} onClose={()=>{setSelectedObserver(undefined);setSelectedObserverRegion(undefined)}} onOpenObservation={onOpenObservation} onOpenNode={id=>{setSelectedObserver(undefined);setSelectedObserverRegion(undefined);setSelectedNode(id)}}/>}
   {selectedNode&&<><p className="caption">Node-Detail umfasst alle gespeicherten Empfangsregionen im ausgewählten Zeitraum.</p><ObserverNodeDetail id={selectedNode} hours={hours} onClose={()=>setSelectedNode(undefined)} onOpenNode={setSelectedNode} onOpenObservation={onOpenObservation}/></>}
  </>}
 </section>;
}
