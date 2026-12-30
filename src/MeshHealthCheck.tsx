import React, { useState, useEffect } from "react";

type HealthCheckResult = {
  status: "ok" | "warning" | "error";
  message: string;
  timestamp: string;
};

export function MeshHealthCheckPanel({ events }: { events: any[] }) {
  const [results, setResults] = useState<HealthCheckResult[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (events.length > 0) {
      setLoading(true);
      // Simulate health check processing
      const checkResults: HealthCheckResult[] = events.slice(0, 5).map(e => ({
        status: e.snr > -10 ? "ok" : e.snr > -20 ? "warning" : "error",
        message: `Empfangsanalyse: SNR ${e.snr} dB, RSSI ${e.rssi} dBm`,
        timestamp: e.at,
      }));
      setResults(checkResults);
      setLoading(false);
    } else {
      setResults([]);
    }
  }, [events]);

  if (loading) return <div className="panel health-check">
    <h2>Mesh Health Check</h2>
    <p className="caption">Gesundheitssanalysen wird geladen.</p>
  </div>;

  return (
    <div className="panel health-check">
      <h2>Mesh Health Check</h2>
      <p className="caption">Autorisierten Testkanal, Zielobserver, Empfangsvergleich und Pfadkorrelation mit historischem MIT-Code.</p>
      {results.length === 0 ? (
        <p className="empty">Keine empfangenen Ereignisse für eine Gesundheitssanalysen verfügbar.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Zeit</th><th>Status</th><th>Analysen</th></tr></thead>
            <tbody>{results.map((r, i) => <tr key={i}>
              <td>{new Date(r.timestamp).toLocaleString("de-DE")}</td>
              <td>{r.status === "ok" ? "● Ok" : r.status === "warning" ? "◌ Warnung" : "× Fehler"}</td>
              <td>{r.message}</td>
            </tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
