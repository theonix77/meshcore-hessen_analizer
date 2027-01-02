import {useState} from "react";
import type {HealthCheck} from "./ObserverHealthChecks";
import type {Test} from "./node";
import {diagnoseRoutingHealth,localRoutingTraceCandidates,routingHealthDiagnosisText} from "./routingHealthDiagnosis";
import {download} from "./storage";

export function RoutingHealthDiagnosisPanel({check,tests,onClose}:{check:HealthCheck;tests:Test[];onClose:()=>void}){
 const candidates=localRoutingTraceCandidates(check,tests);
 const [selected,setSelected]=useState<Test>();
 const report=diagnoseRoutingHealth(check,tests,selected);
 return <section className="panel" aria-label="Routingdiagnose für die gewählte Zielgruppe">
  <div className="admin-heading"><h3>Routingdiagnose für die gewählte Zielgruppe</h3><button type="button" onClick={onClose}>Routingdiagnose schließen</button></div>
  <p>Warum fehlt bei einem ausgewählten Ziel ein Empfangsbeleg? Zentrale Empfangsdaten und ein optional bewusst zugeordneter lokaler Trace werden getrennt bewertet.</p>
  {candidates.length>0?<label>Lokalen Trace bewusst gegenüberstellen
   <select aria-label="Lokalen Trace für Routingdiagnose wählen" value={selected&&candidates.includes(selected)?String(candidates.indexOf(selected)):""} onChange={e=>setSelected(e.target.value===""?undefined:candidates[Number(e.target.value)])}>
    <option value="">Ohne lokalen Trace</option>{candidates.map((t,i)=><option key={i} value={i}>{new Date(t.at).toLocaleString("de-DE")} · {t.status}</option>)}
   </select></label>:<p className="caption">Kein lokaler Trace mit passendem Tag im Testfenster verfügbar. Historische Importe werden nicht als lokale Funkantwort zugeordnet.</p>}
  <p className="caption">Ein gleicher Tag kann wiederverwendet werden. Die Auswahl ist eine bewusste Gegenüberstellung, kein Identitäts- oder Zustellnachweis.</p>
  <div className="table-wrap"><table aria-label="Empfangsbefund der Zielgruppe"><thead><tr><th>Ziel-Observer</th><th>Beobachtet</th><th>Nicht beobachtet</th><th>Nicht bestimmbar</th><th>Weitere empfangende Observer</th></tr></thead><tbody><tr><td>{report.targets.total}</td><td>{report.targets.observed}</td><td>{report.targets.notObserved}</td><td>{report.targets.undetermined}</td><td>{report.otherObserved}</td></tr></tbody></table></div>
  <h4>Beobachtungsbefund</h4><ul>{report.findings.map(value=><li key={value}>{value}</li>)}</ul>
  {report.trace.hops!==undefined&&<p>Lokaler Trace: {report.trace.hops} geplante Hops · Empfangs-SNR am eigenen Node {report.trace.receiveSnr?.toLocaleString("de-DE")} dB.</p>}
  <h4>Gezielte nächste Prüfungen</h4><ol>{report.checks.map(value=><li key={value}>{value}</li>)}</ol>
  <p className="caption">{report.limitation}</p>
  <div className="actions"><button type="button" onClick={()=>download("routing-empfangsdiagnose.txt",routingHealthDiagnosisText(report),"text/plain;charset=utf-8")}>Aggregierten Diagnosebericht als TXT exportieren</button>
   <button type="button" onClick={()=>download("routing-empfangsdiagnose.json",JSON.stringify(report,null,2))}>Aggregierten Diagnosebericht als JSON exportieren</button></div>
 </section>;
}
