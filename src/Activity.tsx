import type { LocalEvent } from "./node";
import { eventProvenance } from "./provenance";
export function Activity({ events }: { events: LocalEvent[] }) {
  const end = Date.now(),
    start = end - 3600_000;
  const recent = events.filter(
    (e) => Date.parse(e.at) >= start && Date.parse(e.at) <= end,
  );
  const bins = Array.from(
    { length: 12 },
    (_, i) =>
      recent.filter(
        (e) => Math.floor((Date.parse(e.at) - start) / 300000) === i,
      ).length,
  );
  const max = Math.max(1, ...bins),
    signals = recent.filter((e) => e.snr !== undefined);
  if (!recent.length)
    return (
      <article className="panel">
        <h2>Empfang in der letzten Stunde</h2>
        <p>
          Noch keine Empfangsereignisse in diesem Zeitfenster. Die Statistik
          füllt sich mit den verfügbaren lokalen Daten.
        </p>
      </article>
    );
  return (
    <article className="panel">
      <h2>Empfang in der letzten Stunde</h2>
      <p className="caption">
        Quelle: lokale Ereignisliste · 5-Minuten-Intervalle · {recent.length}{" "}
        Ereignisse · {recent.filter(e=>eventProvenance(e)==="imported").length} importiert (nicht live verifiziert)
      </p>
      <div
        className="activity-bars"
        role="img"
        aria-label={"Ereignisse je fünf Minuten: " + bins.join(", ")}
      >
        {bins.map((n, i) => (
          <div key={i}>
            <span
              style={{ height: Math.max(2, (n / max) * 90) }}
              title={`${n} Ereignisse`}
            />
            <small>{n}</small>
          </div>
        ))}
      </div>
      <p>
        Gemessener SNR:{" "}
        {signals.length
          ? `${Math.min(...signals.map((e) => e.snr!))} bis ${Math.max(...signals.map((e) => e.snr!))} dB`
          : "keine Messwerte"}{" "}
        · {signals.length} Werte
      </p>
    </article>
  );
}
