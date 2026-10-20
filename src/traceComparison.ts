import type { Test } from "./node";
import { traceEvidence } from "./provenance";

export type HopDelta = {
  hop: number;
  hash: string;
  before: number;
  after: number;
  delta: number;
};
export type TraceComparison = {
  comparable: boolean;
  reason: string;
  hops: HopDelta[];
  lastSnrChange?: number;
  sourceWarning: boolean;
};

export function compareTraces(before: Test, after: Test): TraceComparison {
  const sourceWarning = before.source !== after.source ||
    traceEvidence(before)==="imported" || traceEvidence(after)==="imported";
  const reject = (reason: string): TraceComparison =>
    ({ comparable: false, reason, hops: [], sourceWarning });

  if (before.route.length === 0 || before.route.join(",") !== after.route.join(",")) {
    return reject("Nur Tests mit genau derselben geordneten Repeaterroute vergleichen.");
  }
  if ((before.hashWidth ?? 1) !== (after.hashWidth ?? 1)) {
    return reject("Unterschiedliche Hashbreiten – die Antworten sind nicht direkt vergleichbar.");
  }
  const a = before.reply;
  const b = after.reply;
  if (!a || !b) return reject("Mindestens ein Test hat keine bestätigte Trace-Antwort mit Messwerten.");
  if (a.hashes.length !== b.hashes.length || a.snrs.length !== a.hashes.length ||
    b.snrs.length !== b.hashes.length || a.hashes.some((hash, i) => hash !== b.hashes[i])) {
    return reject("Die gemeldeten Tracepfade stimmen nicht überein; keine SNR-Differenz berechnet.");
  }
  if (a.snrs.some(n => !Number.isFinite(n)) || b.snrs.some(n => !Number.isFinite(n)) ||
      !Number.isFinite(a.lastSnr) || !Number.isFinite(b.lastSnr)) {
    return reject("Unvollständige oder ungültige Signalwerte.");
  }
  return {
    comparable: true,
    reason: "Die Hop-SNR-Werte stammen aus zwei passenden Trace-Antworten; es ist kein Nachweis einer dauerhaften Verbindungsänderung.",
    hops: a.snrs.map((snr, i) => ({
      hop: i + 1,
      hash: a.hashes[i],
      before: snr,
      after: b.snrs[i],
      delta: Number((b.snrs[i] - snr).toFixed(2)),
    })),
    lastSnrChange: Number((b.lastSnr - a.lastSnr).toFixed(2)),
    sourceWarning,
  };
}
