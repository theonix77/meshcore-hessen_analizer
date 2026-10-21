import type { LocalEvent } from "./node";

/**
 * Deliberate allowlist for human-triggered exports and technical display.
 * Never spread raw LocalEvent or Packet: future firmware decoders might add
 * message plaintext, payload bytes, identity keys or other sensitive fields.
 */
const safeEventType = (v: string) =>
  ["Empfang","Advert","Trace","Verbindung","Bestätigung","Nachricht","Import","Protokollfehler"].includes(v) ? v : "Unbekannt";
const safeEventSource = (v: string) =>
  v==="Lokaler Companion" || v==="Lokale Aufzeichnung (nicht live verifiziert)" ||
  /^[a-f0-9]{64}$/i.test(v) ? v : "Herkunft nicht verifiziert";
const safeFirmware = (v?: string) =>
  v && /^v?\\d+\\.\\d+\\.\\d+(?:[+.-][0-9A-Za-z.-]+)?$/.test(v) ? v : undefined;

export function publicEventMetadata(e: LocalEvent) {
  const firmware = safeFirmware(e.firmware);
  return {
    at: e.at,
    type: safeEventType(e.type),
    source: safeEventSource(e.source),
    provenance: e.provenance ?? "unknown",
    timeBasis: e.timeBasis ?? "unknown",
    ...(firmware !== undefined ? { firmware } : {}),
    ...(e.protocolVersion !== undefined ? { protocolVersion: e.protocolVersion } : {}),
    ...(e.snr !== undefined ? { snr: e.snr } : {}),
    ...(e.rssi !== undefined ? { rssi: e.rssi } : {}),
    // Free-form texts (including imported fields) are not exported.
    detail: "Technische Metadaten ohne Nachrichtentexte",
    ...(e.packet ? { packet: {
      route: e.packet.route,
      type: e.packet.type,
      version: e.packet.version,
      width: e.packet.width,
      hashes: [...e.packet.hashes],
      scopes: [...e.packet.scopes],
      payloadBytes: e.packet.payloadBytes,
    }} : {}),
  };
}
