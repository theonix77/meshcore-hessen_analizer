/*
 * Adapted from liteScope frontend/src/utils/stats.ts::bucketize().
 * Copyright (c) 2026 riko.dev. MIT License.
 * Upstream: https://github.com/RikoDEV/litescope/blob/f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9/frontend/src/utils/stats.ts
 * License notice: third_party/litescope/LICENSE.md
 *
 * Defensive adaptation: ignore non-finite values and invalid ranges rather
 * than producing malformed/NaN buckets. No Observer data are required.
 */
import type { LocalEvent } from "./node";
import { eventProvenance } from "./provenance";

export interface SignalBucket { label: string; count: number; lower: number; upper: number; }
export type SignalKind = "snr" | "rssi";
export type SignalOrigin = "local" | "imported";

/** Equally sized histogram bins; values outside the range are clamped. */
export function bucketizeLiteScope(
  values: readonly number[], min: number, max: number, buckets: number,
): SignalBucket[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min ||
      !Number.isInteger(buckets) || buckets < 1 || buckets > 64) {
    throw Error("Ungültiger Signalbereich oder Anzahl der Klassen.");
  }
  const size = (max - min) / buckets;
  const counts = Array<number>(buckets).fill(0);
  for (const val of values) {
    if (!Number.isFinite(val)) continue;
    const ix = Math.min(buckets - 1, Math.max(0, Math.floor((val - min) / size)));
    counts[ix]++;
  }
  return counts.map((count, index) => {
    const lower = min + index * size;
    const upper = index === buckets - 1 ? max : lower + size;
    return { label: lower.toFixed(0), count, lower, upper };
  });
}

export interface SignalDistribution {
  kind: SignalKind;
  origin: SignalOrigin;
  included: number;
  excluded: number;
  buckets: SignalBucket[];
}

/**
 * Receive-signal quality is measured by the local Companion, NOT hop SNR.
 * Imported data stay separate and are never labeled as live reception.
 * No payload, path, key, private message or station ID leaves this helper.
 */
export function liteScopeSignalDistribution(
  events: readonly LocalEvent[], kind: SignalKind, origin: SignalOrigin,
): SignalDistribution {
  if (kind !== "snr" && kind !== "rssi") throw Error("Unbekannte Signalklasse.");
  const min = kind === "snr" ? -32 : -140;
  const max = kind === "snr" ? 32 : -20;
  const values: number[] = [];
  let excluded = 0;
  for (const event of events) {
    if (eventProvenance(event) !== origin) continue;
    const value = event[kind];
    if (typeof value !== "number" || !Number.isFinite(value) ||
      value < min || value > max) { excluded++; continue; }
    // Do not portray arbitrary imported numeric values as a real radio link.
    values.push(value);
  }
  return {
    kind, origin,
    included: values.length, excluded,
    buckets: bucketizeLiteScope(values, min, max, 12),
  };
}
