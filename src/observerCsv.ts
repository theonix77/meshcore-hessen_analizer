// Browser-local, explicitly requested export of already authorized,
// aggregated Observer reception metadata. No packet contents or MQTT topics.
export interface ObserverCsvRow {
  observer_id: string;
  region: string;
  count: number;
  last_seen: string;
  avg_rssi?: number;
  avg_snr?: number;
}

// Protect spreadsheet programs from formula injection even if an upstream
// MQTT observer identifier or region was supplied by an untrusted publisher.
function cell(value: string | number | undefined): string {
  let raw = value === undefined ? "" : String(value);
  if (/^\s*[=+@-]/.test(raw) && typeof value === "string") raw = "'" + raw;
  return '"' + raw.replace(/"/g, '""') + '"';
}
export function observerCsv(rows: readonly ObserverCsvRow[]): string {
  const lines = [[
    "Observer", "Region", "Empfangsereignisse",
    "Durchschnitt RSSI (dBm)", "Durchschnitt SNR (dB)", "Letzter Empfang (UTC)",
  ].map(cell).join(";")];
  for (const row of rows.slice(0, 100)) {
    lines.push([
      row.observer_id.slice(0, 128), row.region.slice(0, 32),
      Number.isFinite(row.count) ? row.count : 0,
      row.avg_rssi, row.avg_snr, row.last_seen,
    ].map(cell).join(";"));
  }
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}
