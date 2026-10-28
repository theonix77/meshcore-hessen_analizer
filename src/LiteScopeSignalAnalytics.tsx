/*
 * liteScope Analytics RF distribution view adapted from its MIT-licensed
 * frontend/src/pages/Analytics.tsx and frontend/src/utils/stats.ts.
 * Copyright (c) 2026 riko.dev. MIT license.
 * Source commit: f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9
 * Licenses: third_party/litescope/LICENSE.md
 * Source-local data only: no Observer or MQTT service dependency.
 */
import { useMemo, useState } from "react";
import type { LocalEvent } from "./node";
import {
  liteScopeSignalDistribution,
  type SignalKind, type SignalOrigin,
} from "./litescopeStats";
import "./LiteScopeSignalAnalytics.css";

export function LiteScopeSignalAnalytics({ events }: { events: readonly LocalEvent[] }) {
  const [kind, setKind] = useState<SignalKind>("snr");
  const [origin, setOrigin] = useState<SignalOrigin>("local");
  const stats = useMemo(
    () => liteScopeSignalDistribution(events, kind, origin), [events, kind, origin],
  );
  const max = Math.max(1, ...stats.buckets.map(bucket => bucket.count));
  const unit = kind === "snr" ? "dB" : "dBm";
  return <article className="panel" aria-label="Empfangssignal-Statistik">
    <h2>Signalverteilung aus Empfangsereignissen</h2>
    <p className="caption">
      liteScope-Statistikmodul: ausschließlich RSSI/SNR aus den vorhandenen
      Ereignissen. SNR bedeutet hier Empfangs-SNR am eigenen Node, niemals
      bestätigter Hop-SNR. Importierte Aufzeichnungen bleiben getrennt und
      sind nicht als aktueller Funkempfang verifiziert.
    </p>
    <div className="litescope-signal-controls">
      <label>Messwert
        <select aria-label="Signalstatistik-Messwert" value={kind}
          onChange={event => setKind(event.target.value as SignalKind)}>
          <option value="snr">SNR (dB)</option>
          <option value="rssi">RSSI (dBm)</option>
        </select>
      </label>
      <label>Herkunft
        <select aria-label="Signalstatistik-Herkunft" value={origin}
          onChange={event => setOrigin(event.target.value as SignalOrigin)}>
          <option value="local">Lokaler Companion</option>
          <option value="imported">Importierte Aufzeichnungen (unverifiziert)</option>
        </select>
      </label>
    </div>
    <p role="status">
      {stats.included} gültige Messwerte · {stats.excluded} Ereignisse ohne
      passenden gültigen Signalwert
    </p>
    {stats.included ? <div className="litescope-signal-chart" role="img"
      aria-label={`Verteilung ${kind.toUpperCase()}: ${stats.buckets.map(
        bucket => bucket.label + " " + unit + "=" + bucket.count,
      ).join(", ")}`}>
      {stats.buckets.map(bucket => <div key={bucket.lower}
        className="litescope-signal-bar" title={`${bucket.lower} bis ${bucket.upper} ${unit}: ${bucket.count}`}>
        <span className="litescope-signal-count">{bucket.count}</span>
        <div className="litescope-signal-track" aria-hidden="true">
          <span style={{height:`${Math.max(0,bucket.count/max*100)}%`}} />
        </div>
        <small>{bucket.label}</small>
      </div>)}
    </div> : <p className="empty">Keine gültigen {kind.toUpperCase()}-Messwerte
      in dieser Datenherkunft vorhanden.</p>}
    <p className="caption">
      Werte außerhalb des plausiblen Anzeigeintervalls werden nicht für die
      Statistik verwendet. Eine Verteilung belegt keine Reichweite,
      erfolgreiche Zustellung oder tatsächliche Weiterleitung.
    </p>
  </article>;
}
