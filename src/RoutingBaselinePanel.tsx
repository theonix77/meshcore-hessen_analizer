import { useState } from "react";
import type { RoutingRecord } from "./routingFilters";
import { eventProvenance } from "./provenance";
import { download } from "./storage";
import { baselineLimit, compareRoutingBaselineBatch, compareRoutingBaseline, parseRoutingBaseline, routingModes, type RoutingBaseline, type RoutingBaselineDraft } from "./routingBaseline";

const initialDraft: RoutingBaselineDraft = { authorized: false, route: "", scope: "", comparePath: false, width: "1", hashes: "" };
const origin = { local: "Lokaler Empfang", imported: "Importiert (nicht live verifiziert)", derived: "Abgeleitet", unknown: "Herkunft unbekannt" };

export function RoutingBaselinePanel({ records }: { records: RoutingRecord[] }) {
  const [draft, setDraft] = useState(initialDraft);
  const [baseline, setBaseline] = useState<RoutingBaseline>();
  const [selected, setSelected] = useState("");
  const [batchIds, setBatchIds] = useState<string[]>([]);
  const [error, setError] = useState("");
  function edit(patch: Partial<RoutingBaselineDraft>) {
    setDraft(old => ({ ...old, ...patch }));
    setBaseline(undefined);
    setSelected("");
    setBatchIds([]);
    setError("");
  }
  const record = records.find(({ event }) => event.id === selected);
  const report = baseline && record ? compareRoutingBaseline(baseline, record.event) : undefined;
  const batch = baseline ? compareRoutingBaselineBatch(baseline, records.filter(({event}) => batchIds.includes(event.id)).map(({event}) => event)) : undefined;
  return <article className="panel" aria-label="Routing-Soll-Ist-Vergleich">
    <h2>Routing-Soll-Ist-Vergleich</h2>
    <p>Erfasse erwartete Headerwerte aus deiner eigenen oder ausdrücklich freigegebenen Konfiguration separat. Vergleiche anschließend ein bewusst ausgewähltes Paket am vorgesehenen Beobachtungspunkt. Die Angaben werden nur in dieser Ansicht gehalten und nicht an den Server übertragen.</p>
    <form onSubmit={event => {
      event.preventDefault();
      try {
        setBaseline(parseRoutingBaseline(draft));
        setSelected("");
        setBatchIds([]);
        setError("");
      } catch (e) {
        setBaseline(undefined);
        setError(e instanceof Error ? e.message : "Ungültige Sollangaben.");
      }
    }}>
      <div className="filters">
        <label>Erwartete Routingart
          <select value={draft.route} onChange={event => edit({ route: event.target.value })}>
            <option value="">Bitte auswählen</option>
            {routingModes.map(mode => <option key={mode} value={mode}>{mode}</option>)}
          </select>
        </label>
        {draft.route.startsWith("Transport-") && <label>Erwarteter Scope-Code (dezimal)
          <input value={draft.scope} inputMode="numeric" maxLength={5} onChange={event => edit({ scope: event.target.value })} />
        </label>}
        <label className="check"><input type="checkbox" checked={draft.comparePath} onChange={event => edit({ comparePath: event.target.checked })} /> Erwartete Pfad-Hashfolge vergleichen</label>
        {draft.comparePath && <>
          <label>Erwartete Hashbreite
            <select value={draft.width} onChange={event => edit({ width: event.target.value })}>
              {[1, 2, 3].map(width => <option key={width} value={width}>{width} Byte</option>)}
            </select>
          </label>
          <label>Erwartete Pfad-Hashes (Hex, durch Leerzeichen getrennt)
            <input value={draft.hashes} maxLength={200} onChange={event => edit({ hashes: event.target.value })} />
          </label>
          <p className="caption">Ein leeres Hashfeld steht hier für einen ausdrücklich erwarteten Pfad ohne Hashes.</p>
        </>}
      </div>
      <label className="check"><input type="checkbox" checked={draft.authorized} onChange={event => edit({ authorized: event.target.checked })} /> Ich bin zur Nutzung dieser separat erfassten Sollangaben berechtigt.</label>
      <button type="submit" disabled={!draft.authorized || !draft.route}>Sollangaben übernehmen</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {baseline && <>
      <p role="status">Sollangaben übernommen. Änderungen an den Angaben erfordern eine erneute Übernahme.</p>
      <label>Beobachtetes Paket auswählen
        <select value={record ? selected : ""} onChange={event => setSelected(event.target.value)}>
          <option value="">Bitte auswählen</option>
          {records.map(({ event, packet }, index) => <option key={event.id} value={event.id}>
            {index + 1} · {new Date(event.at).toLocaleString("de-DE")} · {packet.route} · {origin[eventProvenance(event)]}
          </option>)}
        </select>
      </label>
      {!records.length && <p className="empty">Keine passenden Paketbeobachtungen im aktuellen Routingfilter.</p>}
      {selected && !record && <p role="status">Das ausgewählte Paket ist im aktuellen Filter nicht mehr verfügbar.</p>}
      {record && !report && <p role="status">Für dieses Paket liegt kein vergleichbarer, validierter Header der Version 1 vor.</p>}
    </>}
    {baseline && batch && <>
      <h3>Mehrfachvergleich ausgewählter Pakete</h3>
      <p className="caption">Nur Pakete auswählen, für die dieselben Sollangaben gelten. Keine automatische Repeater-Zuordnung. Aus dem aktuellen Filter entfernte Pakete werden nicht ausgewertet.</p>
      <label>Pakete für Mehrfachvergleich (Mehrfachauswahl möglich)
        <select multiple size={6} value={batchIds.filter(id => records.some(({event}) => event.id === id))} onChange={event => setBatchIds(Array.from(event.currentTarget.selectedOptions, option => option.value))}>
          {records.map(({event,packet},index) => <option key={event.id} value={event.id}>{index+1} · {new Date(event.at).toLocaleString("de-DE")} · {packet.route} · {origin[eventProvenance(event)]}</option>)}
        </select>
      </label>
      <button type="button" onClick={() => setBatchIds([])}>Mehrfachauswahl zurücksetzen</button>
      <p role="status">Ausgewählt: {batch.selected} · Vergleichbar: {batch.comparable} · Übereinstimmend: {batch.matching} · Abweichend: {batch.conflicting} · Nicht eindeutig: {batch.inconclusive} · Ausgeschlossen: {batch.excluded}</p>
      <button type="button" disabled={!batch.selected} onClick={() => download("routing-mehrfachvergleich.json", JSON.stringify(batch,null,2))}>Mehrfachvergleich als JSON exportieren</button>
    </>}
    {report && <>
      <p className="caption">Datenherkunft: {origin[report.provenance]} · Beobachtungszeit {new Date(report.observedAt).toLocaleString("de-DE")}</p>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Merkmal</th><th>Soll</th><th>Beobachtet</th><th>Abgleich</th></tr></thead>
          <tbody>{report.rows.map(row => <tr key={row.field}><td>{row.field}</td><td>{row.expected}</td><td>{row.observed}</td><td>{row.status}</td></tr>)}</tbody>
        </table>
      </div>
      <button type="button" onClick={() => download("routing-soll-ist.json", JSON.stringify(report, null, 2))}>Vergleich als JSON exportieren</button>
    </>}
    <p className="caption">{baselineLimit}</p>
  </article>;
}
