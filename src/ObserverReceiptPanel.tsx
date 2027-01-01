import { useEffect, useMemo, useState } from "react";
import { adminApi } from "./adminApi";
import { strongestReceiptPerObserver } from "./litescopeObserverReceipts";
import {receiptTimeline}from"./receiptTimeline";
import {ObserverPacketGeoEvidence} from "./ObserverPacketGeoEvidence";
import {ObserverPathCandidates} from "./ObserverPathCandidates";
import {ObserverNodeDetail} from "./ObserverNodeDetail";
import {ObserverDetail} from "./ObserverDetail";
import {observerLinkTarget,verifiedAdvertNodeTarget,type ObserverLinkTarget} from "./observerCrossLinks";
import {download} from "./storage";
import {packetPathResolutionCsv,type PacketPathResolution} from "./packetPathResolutionCsv";

type Receipt = {
  id:string;observer_id:string;region:string;received_at:string;
  reported_at?:string;offset_ms:number;rssi?:number;snr?:number;raw_bytes:number;
};
type ReceiptComparison = {
  anchor_id:string;packet_fingerprint:string;anchor_received_at:string;
  time_window_seconds:number;observer_count:number;receipt_count:number;
  truncated:boolean;receipts:Receipt[];evidence:string;
  packet_version?:number;packet_type?:number;route_type?:number;transport_code1?:string;transport_code2?:string;scope_state:string;hash_size?:number;hop_count?:number;trace_tag?:number;path_hashes:string[];path_resolutions:PacketPathResolution[];path_resolution_limited:boolean;advert_node_id?:string;advert_role?:number;advert_verified?:boolean;advert_name?:string;advert_lat?:number;advert_lon?:number;
};
const displaySignal=(n:number|undefined, unit:string) =>
  typeof n==="number" && Number.isFinite(n) ? `${n.toFixed(1)} ${unit}`:"—";

export function ObserverReceiptPanel({observationId,onClose,hours=24,onOpenObservation}:{
  observationId:string;onClose:()=>void;hours?:number;onOpenObservation?:(id:string)=>void;
}) {
  const [result,setResult]=useState<ReceiptComparison>();
  const [showRepeats,setShowRepeats]=useState(false);
  const [selectedNode,setSelectedNode]=useState<string|null>(null);
  const [selectedObserver,setSelectedObserver]=useState<ObserverLinkTarget|null>(null);
  const [status,setStatus]=useState("Empfangsdaten werden zugeordnet.");
  useEffect(()=>{
    let cancelled=false;
    setResult(undefined);
    setStatus("Empfangsdaten werden zugeordnet.");
    void adminApi<ReceiptComparison>(`observer/receipts?id=${observationId}`)
      .then(value=>{
        if(cancelled)return;
        if(!value || value.anchor_id!==observationId ||
          !Array.isArray(value.receipts) ||
          typeof value.observer_count!=="number" ||
          typeof value.receipt_count!=="number" ||
          !Array.isArray(value.path_resolutions) ||
          !value.path_resolutions.every(row=>row&&typeof row.hash==="string"&&typeof row.state==="string"&&Array.isArray(row.matches))) {
          throw Error("Unvollständiger Empfangsvergleich.");
        }
        setResult(value);
        setStatus(value.receipt_count
          ? "Empfangsdaten aus der geschützten Datenbank geladen."
          : "Keine zugehörigen Beobachtungen gefunden.");
      })
      .catch(err=>{
        if(!cancelled)setStatus(err instanceof Error ? err.message : "Empfangsvergleich nicht verfügbar.");
      });
    return()=>{cancelled=true;};
  },[observationId]);
  const displayed=useMemo(()=>result?(showRepeats?result.receipts:strongestReceiptPerObserver(result.receipts)):[],[result,showRepeats]);
  const timeline=useMemo(()=>receiptTimeline(displayed),[displayed]);
  return <section className="panel" aria-label="Paket-Empfangsvergleich">
    <div className="actions">
      <h4>Observer-Empfangsvergleich für Beobachtung #{observationId}</h4>
      <button type="button" onClick={onClose}>Vergleich schließen</button>
    </div>
    <p role="status">{status}</p>
    {result && <>
      <p>Gleicher Paketfingerabdruck <code>{result.packet_fingerprint}</code>:
        {" "}{result.receipt_count} Beobachtungen von {result.observer_count} Observern
        innerhalb von ±{result.time_window_seconds} Sekunden.</p>
      <h5>Öffentliche Paketdetails</h5><dl><dt>Header</dt><dd>Version {result.packet_version??"?"} · Pakettyp {result.packet_type??"?"} · Route {result.route_type??"?"}</dd><dt>{result.packet_type===9?"TRACE-Zielpfad (nicht als durchlaufen belegt)":"Routingpfad"}</dt><dd>{result.hop_count??"?"} {result.packet_type===9?"Zielposition(en)":"Hop(s)"} mit {result.hash_size??"?"} Byte Hashbreite · {result.path_hashes?.length?result.path_hashes.join(" → "):"keine Hashfolge"}</dd><dt>Transport/Scope</dt><dd>{result.transport_code1?<><code>{result.transport_code1}/{result.transport_code2}</code> · {result.scope_state}</>:"nicht transportiert"}</dd>{result.trace_tag!==undefined&&<><dt>Trace-Tag</dt><dd><code>{result.trace_tag}</code></dd></>}{result.advert_node_id&&<><dt>ADVERT-Knoten</dt><dd>{result.advert_name&&<>{result.advert_name} · </>}<code>{result.advert_node_id}</code> · Rolle {result.advert_role??"?"} · Signatur {result.advert_verified?"gültig":"nicht belegt"}{verifiedAdvertNodeTarget(result)&&<> · <button type="button" onClick={()=>setSelectedNode(verifiedAdvertNodeTarget(result))}>Node-Dashboard öffnen</button></>}</dd></>}{result.advert_lat!==undefined&&result.advert_lon!==undefined&&<><dt>Öffentliche ADVERT-Koordinate</dt><dd>{result.advert_lat.toFixed(6)}, {result.advert_lon.toFixed(6)}</dd></>}</dl>
      <h5>Hashauflösung des beobachteten Routingpfads</h5>
      <p className="caption">Abgleich mit signaturgeprüften öffentlichen ADVERT-Schlüsselpräfixen, die spätestens beim Paketempfang gespeichert waren (maximal 30 Tage zurück). Ein kürzerer Schlüsselpräfix bleibt ein möglicher Kandidat, beweist den längeren Routinghash aber nicht. SHA-256-Node-Kennungen sind keine öffentlichen Schlüssel.</p>
      {result.path_resolution_limited&&<p role="status">Der verifizierte Node-Katalog überschreitet 5.000 Identitäten. Deshalb wird kein Pfadhash als eindeutig ausgegeben.</p>}
      {result.path_resolutions.length?<><div className="table-wrap"><table aria-label="Hashauflösung des Paketroutingpfads"><thead><tr><th>Pfadhash</th><th>Zuordnung</th><th>Verifizierte Kandidaten</th></tr></thead><tbody>{result.path_resolutions.map((row,index)=><tr key={row.hash+index}><td><code>{row.hash}</code></td><td>{row.state==="unique"?"Ein vollständiger Präfixtreffer im geprüften Katalog, kein Sendernachweis":row.state==="ambiguous"?"Mehrdeutig":row.state==="limited"?"Katalog begrenzt – nicht eindeutig":row.state==="insufficient_prefix"?"Präfixbeleg unvollständig – keine eindeutige Zuordnung":row.state==="invalid"?"Ungültig":"Kein verifizierter Kandidat"}</td><td>{row.matches.length?row.matches.map(match=><div key={match.id}>{match.name&&<>{match.name} · </>}<code>{match.id.slice(0,16)}…</code>{match.prefix_evidence==="short_prefix_possible"&&<span> · nur möglicher Kandidat (signierter Präfix zu kurz)</span>}{row.state==="unique"&&<><br/><button type="button" onClick={()=>setSelectedNode(match.id)}>Node-Dashboard</button></>}</div>):"—"}</td></tr>)}</tbody></table></div><button type="button" onClick={()=>download("observer-paket-pfadauflösung-"+observationId+".csv",packetPathResolutionCsv(result.path_resolutions,result.path_resolution_limited),"text/csv;charset=utf-8")}>Hashauflösung als CSV</button></>:<p className="empty">Keine öffentliche Pfadfolge für eine Hashauflösung vorhanden.</p>}
      {result.packet_type!==9&&<ObserverPacketGeoEvidence key={observationId} rows={result.path_resolutions} limited={result.path_resolution_limited} anchor={result.anchor_received_at} onOpenNode={setSelectedNode} onOpenObservation={onOpenObservation}/>}
      <p className="caption">{result.evidence}</p>
      <div className="observer-summary-kpis"><div><small>Observer</small><strong>{result.observer_count}</strong></div><div><small>Empfangszeilen</small><strong>{result.receipt_count}</strong></div><div><small>Zeitspanne erster–letzter Empfang</small><strong>{timeline.spread_ms.toLocaleString("de-DE")} ms</strong></div><div><small>Maximale gemeldete Hops</small><strong>{result.hop_count??0}</strong></div></div>
      <h5>Zeitliche Empfangsfolge</h5>{timeline.rows.length?<div className="receipt-timeline" role="img" aria-label={`Empfangsfolge über ${timeline.spread_ms} Millisekunden`}>{timeline.rows.map(row=><div key={row.id} className="receipt-timeline-row"><strong>{row.observer_id}</strong><div><span style={{marginLeft:`${timeline.spread_ms?Math.min(96,96*row.delta_ms/timeline.spread_ms):0}%`}}/></div><small>+{row.delta_ms} ms</small></div>)}</div>:<p className="empty">Keine gültigen Empfangszeitstempel.</p>}
      <label><input type="checkbox" checked={showRepeats} onChange={event=>setShowRepeats(event.target.checked)}/> Wiederholte Empfangszeilen desselben Observers anzeigen</label>
      <p className="caption">Standardmäßig wird nach dem liteScope-Verfahren je Observer der stärkste Empfang gezeigt: höchste SNR, danach RSSI, danach neuester Zeitstempel. Die Gesamtzahlen bleiben unverändert.</p>
      {result.truncated && <p role="status">
        Nur die ersten {result.receipts.length} Empfangszeilen sichtbar.
        Die Observerzahl berücksichtigt alle zugehörigen Datenbankbeobachtungen.
      </p>}
      <div className="table-wrap">
        <table aria-label="Einzelne Observer-Empfangsnachweise">
          <thead><tr>
            <th>Observer</th><th>Region</th><th>Empfangen</th>
            <th>Zeitabweichung</th><th>RSSI</th><th>SNR</th>
          </tr></thead>
          <tbody>{displayed.map(row=><tr key={row.id}>
            <td>{observerLinkTarget(row)?<button type="button" onClick={()=>setSelectedObserver(observerLinkTarget(row))}>{row.observer_id}</button>:row.observer_id}</td>
            <td>{row.region||"—"}</td>
            <td>{new Date(row.received_at).toLocaleString("de-DE")}</td>
            <td>{row.offset_ms>0?"+":""}{row.offset_ms} ms</td>
            <td>{displaySignal(row.rssi,"dBm")}</td>
            <td>{displaySignal(row.snr,"dB")}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <ObserverPathCandidates key={observationId} observationId={observationId} anchorPath={result.path_hashes??[]} onOpenObservation={onOpenObservation}/>
      {selectedNode&&<ObserverNodeDetail id={selectedNode} hours={hours} onClose={()=>setSelectedNode(null)} onOpenObservation={onOpenObservation}/>}
      {selectedObserver&&<ObserverDetail observerId={selectedObserver.observerId} region={selectedObserver.region} hours={hours} onClose={()=>setSelectedObserver(null)} onOpenNode={setSelectedNode} onOpenObservation={onOpenObservation}/>}
      {result.observer_count<2 && <p className="caption">
        Bisher wurde nur ein Observer im Vergleichszeitraum erfasst.
        Daraus lässt sich keine fehlgeschlagene Weiterleitung ableiten.
      </p>}
    </>}
  </section>;
}
