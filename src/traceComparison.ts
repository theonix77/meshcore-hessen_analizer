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

/**
 * A trace that was only queued/ACKed, or that contains an unrelated reply,
 * cannot contribute to a hop-to-hop SNR comparison.
 * Imported records may be compared as HISTORY with an explicit source warning,
 * but are never promoted to locally confirmed measurements.
 */
export function structurallyValidTrace(t:Test):boolean{
 const r=t.reply, width=t.hashWidth??1;
 if(t.status!=="Antwort empfangen"||!r||![1,2,4].includes(width)||
    t.route.length===0||t.route.length>16||r.auth!==0||
    r.flags!==Math.log2(width)||!Number.isInteger(r.tag)||
    r.tag<0||r.tag>0xffffffff||
    !Array.isArray(r.hashes)||!Array.isArray(r.snrs)||
    !Number.isFinite(r.lastSnr)||r.lastSnr<-32||r.lastSnr>31.75)return false;
 // Numeric IDs encode request tags and must match even after import.
 // Older imported textual IDs remain inspectable, with sourceWarning=true.
 if((/^\d+$/.test(t.id) && Number(t.id)!==r.tag) ||
    (traceEvidence(t)==="confirmed" && !/^\d+$/.test(t.id)))return false;
 const forward=t.route.map(k=>typeof k==="string"&&/^[0-9a-f]{64}$/i.test(k)
   ? k.slice(0,width*2).toLowerCase() : "");
 const hashes=[...forward,...forward.slice(0,-1).reverse()];
 return hashes.length===r.hashes.length&&hashes.length===r.snrs.length&&
   hashes.every((h,i)=>h.length===width*2&&
     typeof r.hashes[i]==="string"&&r.hashes[i].toLowerCase()===h &&
     typeof r.snrs[i]==="number"&&Number.isFinite(r.snrs[i])&&
     r.snrs[i]>=-32&&r.snrs[i]<=31.75);
}

export function compareTraces(before: Test, after: Test): TraceComparison {
  const sourceWarning = before.source !== after.source ||
    traceEvidence(before)!=="confirmed" || traceEvidence(after)!=="confirmed";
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
  if (!a || !b || !structurallyValidTrace(before) || !structurallyValidTrace(after))
    return reject("Mindestens ein Test hat keine bestätigte Trace-Antwort mit gültigem Tag, Pfad und SNR-Messwerten.");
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
