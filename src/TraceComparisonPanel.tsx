import type { Test } from "./node";
import { compareTraces } from "./traceComparison";
import {csvField,download} from "./storage";

export function TraceComparisonPanel({ selected }: { selected: Test[] }) {
  if (selected.length < 2) return null;
  if (selected.length !== 2) {
    return <p className="caption">Wähle genau zwei Tests, damit die SNR-Differenzen eindeutig zugeordnet werden können.</p>;
  }
  const [left,right] = [...selected].sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
  const comparison = compareTraces(left,right);
  const exportComparison=()=>{
    const rows=["Hop;Hash;Früher_dB;Später_dB;Änderung_dB",...comparison.hops.map(h=>[String(h.hop),h.hash,String(h.before),String(h.after),String(h.delta)].map(csvField).join(";"))];
    rows.push(["Eigener Node","",String(left.reply?.lastSnr??""),String(right.reply?.lastSnr??""),String(comparison.lastSnrChange??"")].map(csvField).join(";"));
    download(`trace-vergleich-${left.id}-${right.id}.csv`,rows.join("\r\n"),"text/csv;charset=utf-8");
  };
  return <section aria-label="Trace-Vergleich" className="route-preview">
    <h3>Trace-Vergleich</h3>
    <p>Früher: {new Date(left.at).toLocaleString("de-DE")} · Später: {new Date(right.at).toLocaleString("de-DE")}</p>
    <p role="status">{comparison.reason}</p>
    {comparison.sourceWarning && <p>Mindestens eine Quelle ist importiert oder unterscheidet sich. Importierte Messwerte wurden nicht live verifiziert.</p>}
    {comparison.comparable && <div className="table-wrap">
      <button type="button" onClick={exportComparison}>Vergleich als CSV exportieren</button>
      <table>
        <thead><tr><th scope="col" role="columnheader">Hop</th><th scope="col" role="columnheader">Hash</th><th scope="col" role="columnheader">Früher (dB)</th><th scope="col" role="columnheader">Später (dB)</th><th scope="col" role="columnheader">Änderung (dB)</th></tr></thead>
        <tbody>{comparison.hops.map(h=><tr key={h.hop}>
          <td>{h.hop}</td><td><code>{h.hash}</code></td><td>{h.before}</td><td>{h.after}</td>
          <td>{h.delta>0?"+":""}{h.delta}</td>
        </tr>)}</tbody>
      </table>
      <p>Änderung des zuletzt empfangenen SNR-Werts am eigenen Node: {(comparison.lastSnrChange ?? 0)>0?"+":""}{comparison.lastSnrChange} dB.</p>
      <p className="caption">Zwei Einzelmessungen belegen keine dauerhafte Signalverbesserung oder -verschlechterung.</p>
    </div>}
  </section>;
}
