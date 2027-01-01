import { useEffect, useMemo, useState } from "react";
import { adminApi } from "./adminApi";
import { observerCsv } from "./observerCsv";
import { ObserverDetail } from "./ObserverDetail";
import {ObserverNodeDetail} from "./ObserverNodeDetail";
import {ObserverComparison}from"./ObserverComparison";
import{observerAuditCsv,type AuditPathProfile,type AuditRepeatCandidate,type AuditTraceProfile}from"./observerAuditCsv";
import {ObserverTraceDetail} from "./ObserverTraceDetail";
import "./ObserverSummary.css";
import {ObserverRfFleet} from "./ObserverRfFleet";
import {ObserverScopeAudit} from "./ObserverScopeAudit";
import {ObserverRegionDirectory} from "./ObserverRegionDirectory";

type ObserverNode = {
  observer_id:string;region:string;count:number;last_seen:string;
  avg_rssi?:number;avg_snr?:number;
  reception_state:"empfang_aktuell"|"empfang_veraltet"|"keine_juengere_beobachtung";
  clock_samples:number;average_clock_offset_ms?:number;
};
type ObserverHour = {
  hour:string;count:number;avg_rssi?:number;avg_snr?:number;
};
type PacketGroup = {packet_type?:number;route_type?:number;count:number};
type SharedObservation = {
  packet_fingerprint:string;time_bucket:string;observers:number;receipts:number;latest_observation_id:string;
};
type Diagnostic={code:string;severity:"info"|"warning";count:number;message:string;evidence:string};
type ScopeProfile={latest_observation_id:string;scope_state:string;transport_code1?:string;route_type?:number;count:number;observers:number;average_rssi?:number;average_snr?:number};
type ObserverPacketProfile={observer_id:string;region:string;packet_type?:number;route_type?:number;count:number;average_rssi?:number;average_snr?:number};
type SummaryCatalogLimits={observers:boolean;packet_types:boolean;path_profiles:boolean;observer_packet_profiles:boolean;scope_profiles:boolean};
type Summary = {
  source:"admin_observer_metadata";window_hours:number;measured_until:string;
  total_observations:number;unique_observers:number;catalog_limits?:SummaryCatalogLimits;
  observers:ObserverNode[];hourly:ObserverHour[];
  packet_types:PacketGroup[];shared_observations:SharedObservation[];diagnostics:Diagnostic[];scope_profiles:ScopeProfile[];observer_packet_profiles:ObserverPacketProfile[];path_profiles:AuditPathProfile[];repeat_candidates:AuditRepeatCandidate[];repeat_candidates_truncated?:boolean;trace_profiles:AuditTraceProfile[];trace_profiles_truncated?:boolean;shared_observations_truncated?:boolean;
};
const hoursOptions = [1,6,24,168] as const;
function safeTime(utc:string):string {
  const date=new Date(utc);
  return Number.isNaN(date.getTime()) ? "Unbekannt" : date.toLocaleString("de-DE");
}
function signal(value?:number,unit=""):string {
  return typeof value==="number" && Number.isFinite(value) ?
    `${value.toFixed(1)} ${unit}`:"—";
}

/** Authorized MariaDB-only aggregate UI; no observer/public data upload. */
export function ObserverSummary({onOpenObservation,initialRfAndScope=false}:{onOpenObservation?:(id:string)=>void;initialRfAndScope?:boolean}={}) {
  const [hours,setHours]=useState<number>(24);
  const [summary,setSummary]=useState<Summary>();
  const [state,setState]=useState("Auswertung wird geladen.");
  const [filter,setFilter]=useState("");
  const [region,setRegion]=useState("");
  const [selected,setSelected]=useState<{id:string;region:string}>();
  const [selectedTrace,setSelectedTrace]=useState<number>();
  const [selectedNode,setSelectedNode]=useState<string>();
  const [scopeStateFilter,setScopeStateFilter]=useState("");
  const [scopeSearch,setScopeSearch]=useState("");
  const [pathWidthFilter,setPathWidthFilter]=useState("");
  const [rfOpen,setRfOpen]=useState(initialRfAndScope);
  const [scopeAuditOpen,setScopeAuditOpen]=useState(initialRfAndScope);
  const [regionDirectoryOpen,setRegionDirectoryOpen]=useState(false);
  useEffect(()=>{
    let disposed=false;
    const refresh=()=>{
      void adminApi<Summary>(`observer/summary?hours=${hours}`).then(next=>{
        if(disposed) return;
        if (!next || next.source!=="admin_observer_metadata" ||
            !Array.isArray(next.observers) || !Array.isArray(next.hourly) ||
            !Array.isArray(next.packet_types) || !Array.isArray(next.shared_observations) ||
            !Array.isArray(next.diagnostics) || !Array.isArray(next.scope_profiles) ||
            !Array.isArray(next.observer_packet_profiles) || !Array.isArray(next.path_profiles) ||
            !Array.isArray(next.repeat_candidates) || !Array.isArray(next.trace_profiles) ||
            typeof next.total_observations!=="number" ||
            typeof next.unique_observers!=="number") {
          throw new Error("Unvollständige Observer-Statistik vom Backend.");
        }
        setSummary(next);
        setState(`Stand: ${safeTime(next.measured_until)} · nur gespeicherte Beobachtungen`);
      }).catch(err=>{
        if(!disposed) setState(`Auswertung nicht verfügbar: ${err instanceof Error?err.message:"Verbindung gestört"}`);
      });
    };
    refresh();
    const id=window.setInterval(refresh,30_000);
    return ()=>{disposed=true;window.clearInterval(id);};
  },[hours]);

  const knownRegions=useMemo(()=>[...new Set((summary?.observers??[])
    .map(node=>node.region).filter(Boolean))].sort(),[summary]);
  const shown=useMemo(()=> (summary?.observers??[]).filter(node=>
    (!region || node.region===region) &&
    (!filter || node.observer_id.toLocaleLowerCase("de-DE").includes(filter.toLocaleLowerCase("de-DE")))
  ),[summary,region,filter]);
  const scopeStates=useMemo(()=>[...new Set((summary?.scope_profiles??[]).map(item=>item.scope_state))].sort(),[summary]);
  const filteredScopes=useMemo(()=>(summary?.scope_profiles??[]).filter(item=>(!scopeStateFilter||item.scope_state===scopeStateFilter) && (!scopeSearch.trim() || [item.scope_state,item.transport_code1,String(item.route_type??"")].some(value=>value?.toLocaleLowerCase("de-DE").includes(scopeSearch.trim().toLocaleLowerCase("de-DE"))))),[summary,scopeStateFilter,scopeSearch]);
  const filteredPaths=useMemo(()=>(summary?.path_profiles??[]).filter(item=>!pathWidthFilter||
    (pathWidthFilter==="unknown"?item.hash_size==null:String(item.hash_size)===pathWidthFilter)),[summary,pathWidthFilter]);
  const maxCount=Math.max(1,...(summary?.hourly??[]).map(row=>row.count));
  const exportVisibleObservers = () => {
    const data=observerCsv(shown);
    const file=new Blob([data],{type:"text/csv;charset=utf-8"});
    const url=URL.createObjectURL(file);
    try {
      const link=document.createElement("a");
      link.href=url;
      link.download=`observer-empfangsstatistik-${hours}h.csv`;
      link.click();
    } finally {
      window.setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
  };
  const downloadCsv = () => {
    if (!summary) return;
    const csv = observerCsv(shown);
    const blob = new Blob([csv], {type:"text/csv;charset=utf-8"});
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "observer-aggregate-" + hours + "h.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url),1000);
  };
  const downloadAuditCsv = () => {
    if (!summary) return;
    const csv=observerAuditCsv({...summary,scope_profiles:filteredScopes,path_profiles:filteredPaths});
    const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
    const link=document.createElement("a");link.href=url;link.download=`observer-routing-audit-${hours}h.csv`;link.click();
    window.setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  return <section className="observer-summary panel" aria-label="Observer-Netzwerkanalyse">
    <h3>Observer-Netzwerkanalyse</h3>
    <p className="caption">
      Geschützte, aggregierte Empfangsbeobachtungen aus MariaDB. Die Statistik
      beweist weder Funkreichweite noch Weiterleitung noch Zustellung.
      Ein einzelner Observer kann nur Pakete aus seiner tatsächlichen Empfangslage melden.
    </p>
    <div className="observer-summary-controls">
      <label>Zeitraum
        <select aria-label="Observer-Statistik-Zeitraum"
          value={hours} onChange={event=>setHours(Number(event.target.value))}>
          {hoursOptions.map(h=><option key={h} value={h}>{h===1?"1 Stunde":`${h} Stunden`}</option>)}
        </select>
      </label>
      <label>Observer suchen
        <input aria-label="Observer-Statistik-Suche" value={filter}
          onChange={event=>setFilter(event.target.value)} placeholder="Kennung"/>
      </label>
      <label>Region
        <select aria-label="Observer-Statistik-Region" value={region}
          onChange={event=>setRegion(event.target.value)}>
          <option value="">Alle Regionen</option>
          {knownRegions.map(item=><option key={item} value={item}>{item}</option>)}
        </select>
      </label>
    </div>
    <p role="status">{state}</p>
    {summary && <>
      <div className="observer-summary-kpis">
        <div><small>Empfangsbeobachtungen</small><strong>{summary.total_observations.toLocaleString("de-DE")}</strong></div>
        <div><small>Unterschiedliche Observer</small><strong>{summary.unique_observers}</strong></div>
        <div><small>Mehrfach beobachtete Zeitgruppen</small><strong>{summary.shared_observations.length}</strong></div>
      </div>
      <button type="button" aria-expanded={scopeAuditOpen} onClick={()=>setScopeAuditOpen(v=>!v)}>{scopeAuditOpen?"Scope-Soll-Ist-Audit schließen":"Repeater-Scope-Soll-Ist-Audit öffnen"}</button>
      {scopeAuditOpen&&<ObserverScopeAudit onOpenObservation={onOpenObservation}/>}
      <h4>Belegbasierte Diagnose</h4>
      {summary.diagnostics.length?<ul>{summary.diagnostics.map(item=><li key={item.code}><strong>{item.severity==="warning"?"Hinweis":"Information"}: {item.message}</strong>{item.count>0?` (${item.count})`:""}<br/><span className="caption">{item.evidence}</span></li>)}</ul>:<p className="caption">Keine der geprüften datenbezogenen Auffälligkeiten im gewählten Zeitraum.</p>}
      <h4>Aktivität nach Stunde</h4>
      <div className="observer-summary-chart" role="img"
        aria-label={`Observer-Empfangsaktivität: ${summary.hourly.map(v=>v.hour+" "+v.count).join(", ")}`}>
        {summary.hourly.length ? summary.hourly.map(point=><div key={point.hour}
          className="observer-summary-bar" title={`${point.hour} – ${point.count} Beobachtungen, RSSI ${signal(point.avg_rssi,"dBm")}, SNR ${signal(point.avg_snr,"dB")}`}>
          <strong>{point.count}</strong>
          <div className="observer-summary-track" aria-hidden="true">
            <span style={{height:`${Math.max(2,100*point.count/maxCount)}%`}}/>
          </div>
          <small>{point.hour.slice(11,16)}</small>
        </div>):<p className="empty">Keine Empfangsdaten in diesem Zeitraum.</p>}
      </div>
      <button type="button" aria-expanded={regionDirectoryOpen} onClick={()=>setRegionDirectoryOpen(v=>!v)}>{regionDirectoryOpen?"Empfangsregionsverzeichnis schließen":"Empfangsregionsverzeichnis öffnen"}</button>
      {regionDirectoryOpen&&<ObserverRegionDirectory hours={hours} onOpenObservation={onOpenObservation}/>}
      <h4>Observer- und Signalübersicht</h4>
       {summary.catalog_limits?.observers&&<p role="status">Mehr als 100 Observer-/Regionsgruppen vorhanden. Tabelle und CSV enthalten nur die 100 häufigsten Gruppen; Filter ändern diesen serverseitigen Ausschnitt nicht.</p>}
      <button type="button" disabled={!shown.length} onClick={exportVisibleObservers}>Gefilterte Observer-Statistik als CSV exportieren</button>
      <p className="caption">Der Export enthält nur die angezeigten aggregierten Empfangsdaten, keine Rohpakete, Brokerzugänge oder MQTT-Topics.</p>
      <button type="button" onClick={downloadCsv}
        aria-label="Gefilterte Observer-Statistik lokal als CSV exportieren">
        Gefilterte Statistik als CSV speichern
      </button>
      <p className="caption">Export ausschließlich nach deiner Aktion und nur mit den aktuell gefilterten
        aggregierten Messwerten. Keine Rohpakete, MQTT-Topics, privaten Texte oder Schlüssel.</p>
      <div className="table-wrap"><table aria-label="Observer-Statistik">
        <thead><tr><th>Observer</th><th>Region</th><th>Empfangsstatus</th><th>Empfänge</th><th>Ø RSSI</th><th>Ø SNR</th><th>Uhrenabweichung</th><th>Zuletzt erfasst</th><th>Details</th></tr></thead>
        <tbody>{shown.map(row=><tr key={row.observer_id+":"+row.region}>
          <td>{row.observer_id}</td><td>{row.region||"—"}</td><td>{row.reception_state==="empfang_aktuell"?"Empfang aktuell":row.reception_state==="empfang_veraltet"?"Empfang veraltet":"Keine jüngere Beobachtung"}</td>
          <td>{row.count}</td><td>{signal(row.avg_rssi,"dBm")}</td>
          <td>{signal(row.avg_snr,"dB")}</td><td>{row.clock_samples?signal(row.average_clock_offset_ms,"ms"):`— (${row.clock_samples})`}</td><td>{safeTime(row.last_seen)}</td><td><button type="button" onClick={()=>{setSelectedNode(undefined);setSelected({id:row.observer_id,region:row.region})}}>Öffnen</button></td>
        </tr>)}</tbody>
      </table></div>
      {!shown.length && <p className="empty">Keine Observer für den gewählten Filter.</p>}
      {selected&&<ObserverDetail observerId={selected.id} region={selected.region} hours={hours} onClose={()=>{setSelected(undefined);setSelectedNode(undefined)}} onOpenNode={setSelectedNode} onOpenObservation={onOpenObservation}/>}
      {selectedNode&&<ObserverNodeDetail id={selectedNode} hours={hours} onClose={()=>setSelectedNode(undefined)} onOpenNode={setSelectedNode} onOpenObservation={onOpenObservation}/>}
      <ObserverComparison observerIds={summary.observers.map(item=>item.observer_id)} hours={hours} onOpenObservation={onOpenObservation}/>
      <button type="button" aria-expanded={rfOpen} onClick={()=>setRfOpen(v=>!v)}>{rfOpen?"RF-Auswertung schließen":"Funkparameter und TX-Airtime auswerten"}</button>
      {rfOpen&&<ObserverRfFleet observerIds={[...new Set(shown.map(x=>x.observer_id))]} onOpenObserver={id=>{if(shown.some(x=>x.observer_id===id)){setSelectedNode(undefined);setSelected({id,region});}}}/>}
      <h4>Paketprofile der gefilterten Observer</h4>{summary.catalog_limits?.observer_packet_profiles&&<p role="status">Mehr als 1.000 Observer-/Paketgruppen vorhanden. Diese Liste ist begrenzt; fehlende Profile dürfen nicht als fehlende Empfänge interpretiert werden.</p>}<div className="table-wrap"><table aria-label="Pakettypen je Observer"><thead><tr><th>Observer</th><th>Region</th><th>Pakettyp</th><th>Route</th><th>Empfänge</th><th>Ø RSSI/SNR</th></tr></thead><tbody>{summary.observer_packet_profiles.filter(row=>shown.some(node=>node.observer_id===row.observer_id&&node.region===row.region)).map((row,i)=><tr key={`${row.observer_id}-${row.region}-${row.packet_type}-${row.route_type}-${i}`}><td>{row.observer_id}</td><td>{row.region||"—"}</td><td>{row.packet_type??"Unbekannt"}</td><td>{row.route_type??"Unbekannt"}</td><td>{row.count}</td><td>{signal(row.average_rssi,"dBm")} / {signal(row.average_snr,"dB")}</td></tr>)}</tbody></table></div>
      <h4>Beobachtete Paket- und Routingtypen</h4>{summary.catalog_limits?.packet_types&&<p role="status">Mehr als 64 Paket-/Routinggruppen vorhanden. Die Tabelle zeigt nur die 64 häufigsten Gruppen.</p>}
      <div className="table-wrap"><table aria-label="Beobachtete Pakettypen">
        <thead><tr><th>Pakettyp-Code</th><th>Routingtyp-Code</th><th>Empfänge</th></tr></thead>
        <tbody>{summary.packet_types.map((row,i)=><tr key={i}>
          <td>{row.packet_type??"Unbekannt"}</td><td>{row.route_type??"Unbekannt"}</td><td>{row.count}</td>
        </tr>)}</tbody>
      </table></div>
      <h4>Route-/Scope-Profile</h4>{summary.catalog_limits?.scope_profiles&&<p role="status">Mehr als 128 Scope-Gruppen vorhanden. Tabelle und Audit-CSV enthalten nur die 128 häufigsten Gruppen.</p>}<p className="caption">Transportcodes sind öffentliche Paketmetadaten. „Nicht aufgelöst“ bedeutet nicht fehlerhaft, sondern dass ohne freigegebene Regionsschlüssel keine eindeutige Bezeichnung möglich ist.</p>
       <label>Scope-Zustand filtern <select aria-label="Scope-Zustand filtern" value={scopeStateFilter} onChange={event=>setScopeStateFilter(event.target.value)}><option value="">Alle geladenen Scope-Gruppen</option>{scopeStates.map(state=><option key={state} value={state}>{state||"Unbekannt"}</option>)}</select></label><label>Scope-Profile suchen <input aria-label="Scope-Profile suchen" value={scopeSearch} onChange={event=>setScopeSearch(event.target.value)} placeholder="Zustand, Transportcode oder Route"/></label><p className="caption" role="status">{filteredScopes.length} von {summary.scope_profiles.length} geladenen Scope-Gruppen. Suche und Zustandsfilter gelten auch für den Audit-CSV-Export.</p><div className="table-wrap"><table aria-label="Route- und Scope-Profile"><thead><tr><th>Scope-Zustand</th><th>Transportcode</th><th>Route</th><th>Empfänge</th><th>Observer</th><th>Ø RSSI/SNR</th><th>Paketbeleg</th></tr></thead><tbody>{filteredScopes.map((row,i)=><tr key={`${row.scope_state}-${row.transport_code1}-${row.route_type}-${i}`}><td>{row.scope_state}</td><td><code>{row.transport_code1||"—"}</code></td><td>{row.route_type??"Unbekannt"}</td><td>{row.count}</td><td>{row.observers}</td><td>{signal(row.average_rssi,"dBm")} / {signal(row.average_snr,"dB")}</td><td>{onOpenObservation&&<button type="button" onClick={()=>onOpenObservation(row.latest_observation_id)}>Scope-Beleg öffnen</button>}</td></tr>)}</tbody></table></div>
      <h4>Paketpfad-, Hashbreiten- und Scope-Audit</h4>{summary.catalog_limits?.path_profiles&&<p role="status">Mehr als 256 Paketpfad-/Hashbreitengruppen vorhanden. Tabelle und Audit-CSV enthalten nur die 256 häufigsten Gruppen.</p>}
      <p className="caption">Die Matrix zählt ausschließlich gespeicherte öffentliche Header- und Pfadmetadaten. Hopzahl und Hashbreite beschreiben den empfangenen Rahmen; bei TRACE zählt die Zielanzahl aus dem Payload, nicht durchlaufene Hops. Nichts davon belegt eine Weiterleitung. Die Filter wirken auf bereits geladene, gegebenenfalls serverseitig begrenzte Gruppen.</p>
       <label>Matrix-Hashbreite filtern <select aria-label="Matrix-Hashbreite filtern" value={pathWidthFilter} onChange={event=>setPathWidthFilter(event.target.value)}><option value="">Alle geladenen Hashbreiten</option><option value="1">1 Byte</option><option value="2">2 Byte</option><option value="3">3 Byte</option><option value="unknown">Unbekannt</option></select></label>
      <button type="button" onClick={downloadAuditCsv}>Routing-Audit als CSV exportieren</button>
       <p className="caption">Der Audit-Export berücksichtigt die aktiven Scope- und Matrixfilter; andere Analysegruppen bleiben enthalten. Serverseitige Datenbegrenzungen sind in der Datei markiert.</p>
      <div className="table-wrap"><table aria-label="Paketpfad- und Hashbreitenmatrix"><thead><tr><th>Hashbreite</th><th>Pfad-/Zielanzahl</th><th>Pakettyp</th><th>Route</th><th>Empfänge</th><th>Observer</th><th>Paketbeleg</th></tr></thead><tbody>{filteredPaths.map((row,i)=><tr key={`${row.hash_size}-${row.hop_count}-${row.packet_type}-${row.route_type}-${i}`}><td>{row.hash_size===undefined?"Unbekannt":row.hash_size+" Byte"}</td><td>{row.hop_count??"Unbekannt"}{row.packet_type===9?" (TRACE-Ziele)":""}</td><td>{row.packet_type??"Unbekannt"}</td><td>{row.route_type??"Unbekannt"}</td><td>{row.count}</td><td>{row.observers}</td><td>{onOpenObservation&&<button type="button" onClick={()=>onOpenObservation(row.latest_observation_id)}>Pfad-Beleg öffnen</button>}</td></tr>)}</tbody></table></div>
      <h4>TRACE-Tags und angeforderte Pfadvarianten</h4>
       {summary.trace_profiles_truncated&&<p role="status">Mehr als 100 TRACE-Gruppen vorhanden. Tabelle und Audit-CSV zeigen ausschließlich die 100 neuesten Gruppen im gewählten Zeitraum.</p>}
      <p className="caption">TRACE-Tags sind technische Korrelationswerte. Pfadvarianten und maximale Länge bezeichnen den im TRACE angeforderten Zielpfad, nicht die bereits durchlaufenen Hops. Gezählt werden ausschließlich gespeicherte Empfangsbelege; gleiche Tags beweisen weder denselben Sender noch eine erfolgreiche Ende-zu-Ende-Zustellung.</p>
      <div className="table-wrap"><table aria-label="TRACE-Tag-Katalog"><thead><tr><th>Tag</th><th>Zeitraum</th><th>Empfänge</th><th>Observer</th><th>Pfadvarianten</th><th>Max. Ziele</th><th>Ø RSSI/SNR</th><th>Paketbeleg</th></tr></thead><tbody>{summary.trace_profiles.map(row=><tr key={row.trace_tag}><td><code>{row.trace_tag}</code></td><td>{safeTime(row.first_seen)} – {safeTime(row.last_seen)}</td><td>{row.observations}</td><td>{row.observers}</td><td>{row.path_variants}</td><td>{row.max_hops??"—"}</td><td>{signal(row.average_rssi,"dBm")} / {signal(row.average_snr,"dB")}</td><td><button type="button" onClick={()=>setSelectedTrace(row.trace_tag)}>Tag-Details</button>{onOpenObservation&&<> <button type="button" onClick={()=>onOpenObservation(row.latest_observation_id)}>Letzten Empfang</button></>}</td></tr>)}</tbody></table></div>
      {selectedTrace!==undefined&&<ObserverTraceDetail tag={selectedTrace} hours={hours} onClose={()=>setSelectedTrace(undefined)} onOpenObservation={onOpenObservation}/>} 
      {!summary.trace_profiles.length&&<p className="empty">Keine TRACE-Tags im gewählten Zeitraum gespeichert.</p>}
      <h4>Konservative Wiederholungskandidaten</h4>
       {summary.repeat_candidates_truncated&&<p role="status">Mehr als 100 Wiederholungsgruppen vorhanden. Tabelle und Audit-CSV enthalten ausschließlich die 100 neuesten Gruppen im gewählten Zeitraum.</p>}
      <p className="caption">Gleicher vollständiger Frame-Fingerabdruck beim selben Observer im selben 30-Sekunden-Fenster. Das kann Wiederempfang, Brokerwiederholung oder Retransmission sein und ist kein Beweis für eine erneute Funksendung.</p>
      <div className="table-wrap"><table aria-label="Wiederholungskandidaten"><thead><tr><th>Observer</th><th>Fingerabdruck</th><th>Erster/letzter Empfang</th><th>Empfänge</th><th>Ø RSSI/SNR</th><th>Paketbeleg</th></tr></thead><tbody>{summary.repeat_candidates.map((row,i)=><tr key={row.observer_id+row.packet_fingerprint+row.first_seen+i}><td>{row.observer_id}</td><td><code>{row.packet_fingerprint}</code></td><td>{safeTime(row.first_seen)} / {safeTime(row.last_seen)}</td><td>{row.receipts}</td><td>{signal(row.average_rssi,"dBm")} / {signal(row.average_snr,"dB")}</td><td>{onOpenObservation&&<button type="button" onClick={()=>onOpenObservation(row.latest_observation_id)}>Gespeicherten Empfang öffnen</button>}</td></tr>)}</tbody></table></div>
      {!summary.repeat_candidates.length&&<p className="empty">Keine Wiederholungskandidaten im gewählten Zeitraum.</p>}
      <h4>Mehrbeobachter-Vergleiche</h4>
       {summary.shared_observations_truncated&&<p role="status">Mehr als 50 gemeinsame Empfangsgruppen vorhanden. Tabelle und Audit-CSV enthalten ausschließlich die 50 neuesten Gruppen im gewählten Zeitraum.</p>}
      <p className="caption">Nur übereinstimmende vollständige Paketfingerabdrücke im selben
        konservativen 30-Sekunden-Zeitfenster werden zusammengefasst.
        Dies belegt keine Zustellung, keinen Weiterleitungspfad und keine direkte Verbindung.</p>
      <div className="table-wrap"><table aria-label="Mehrbeobachter-Empfangsvergleich">
        <thead><tr><th>Zeitfenster</th><th>Fingerabdruck (gekürzt)</th><th>Observer</th><th>Beobachtungen</th><th>Paketbeleg</th></tr></thead>
        <tbody>{summary.shared_observations.map((row,i)=><tr key={row.packet_fingerprint+row.time_bucket+i}>
          <td>{safeTime(row.time_bucket)}</td><td><code>{row.packet_fingerprint}</code></td>
          <td>{row.observers}</td><td>{row.receipts}</td><td>{onOpenObservation&&<button type="button" onClick={()=>onOpenObservation(row.latest_observation_id)}>Empfangsbelege vergleichen</button>}</td>
        </tr>)}</tbody>
      </table></div>
      {!summary.shared_observations.length && <p className="empty">
        Keine im selben 30-Sekunden-Zeitfenster mehrfach beobachteten Pakete vorhanden.
      </p>}
    </>}
  </section>;
}
