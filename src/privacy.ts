import type { LocalEvent } from "./node";

/**
 * Deliberate allowlist for human-triggered exports and technical display.
 * Never spread raw LocalEvent or Packet: future firmware decoders might add
 * message plaintext, payload bytes, identity keys or other sensitive fields.
 */
const safeEventType = (v: string) =>
  ["Empfang","Advert","Trace","Verbindung","Bestätigung","Nachricht","Import","Protokollfehler","Steuerdaten","Kanal-Datagramm"].includes(v) ? v : "Unbekannt";
const safeEventSource = (v: string) =>
  v==="Lokaler Companion" || v==="Lokale Aufzeichnung (nicht live verifiziert)" ||
  /^[a-f0-9]{64}$/i.test(v) ? v : "Herkunft nicht verifiziert";
const safeFirmware = (v?: string) =>
  v && /^v?\d+\.\d+\.\d+(?:[+.-][0-9A-Za-z.-]+)?$/.test(v) ? v : undefined;

const routes = ["Transport-Flood","Flood","Direct","Transport-Direct"];
export function publicPacketMetadata(p: LocalEvent["packet"]) {
  if (!p || !routes.includes(p.route) || !Number.isInteger(p.type) ||
      p.type < 0 || p.type > 15 || !Number.isInteger(p.version) ||
      p.version < 1 || p.version > 4 || !Number.isInteger(p.width) ||
      p.width < 1 || p.width > 3 || !Number.isInteger(p.payloadBytes) ||
      p.payloadBytes < 0 || p.payloadBytes > 184 ||
      !Array.isArray(p.hashes) || (p.hashes.length > 63 || p.hashes.length * p.width > 64) ||
      p.hashes.some(h => typeof h !== "string" ||
         h.length !== p.width * 2 || !/^[0-9a-f]+$/i.test(h)) ||
      !Array.isArray(p.scopes) ||
      p.scopes.length !== (p.route.startsWith("Transport-") ? 2 : 0) ||
      p.scopes.some(n=> !Number.isInteger(n) || n < 0 || n > 65535))
    return undefined;
  const isTrace=p.type===9&&p.version===1;
  const t=p.traceTarget;
  const validTarget=isTrace&&t&&[1,2,4].includes(t.width)&&Array.isArray(t.hashes)&&t.hashes.length<=63&&t.hashes.length*t.width<=175&&t.hashes.every(h=>typeof h==="string"&&h.length===t.width*2&&/^[0-9a-f]+$/i.test(h));
  const snrs=t?.forwardedSnrDb;
  const validSnrs=validTarget&&p.route==="Direct"&&Array.isArray(snrs)&&snrs.length<=t!.hashes.length&&snrs.every(v=>Number.isFinite(v)&&v>=-32&&v<=31.75&&Number.isInteger(v*4));
  return {route:p.route,type:p.type,version:p.version,width:p.width,
    hashes:isTrace?[]:p.hashes.map(h=>h.toLowerCase()),
    ...(validTarget?{traceTarget:{width:t!.width,hashes:t!.hashes.map(h=>h.toLowerCase()),...(validSnrs?{forwardedSnrDb:[...snrs!]}:{})}}:{}),scopes:[...p.scopes],
    payloadBytes:p.payloadBytes};
}
/** Metadata-only allowlist; a future decoder can never export private bytes. */
export function publicDatagramMetadata(value: unknown) {
  if (!value || typeof value !== "object") return undefined;
  const v = value as Record<string, unknown>;
  const index = v.channelIndex, type = v.dataType, size = v.payloadBytes;
  if (!Number.isInteger(index) || (index as number)<0 || (index as number)>255 ||
      !Number.isInteger(type) || (type as number)<0 || (type as number)>65535 ||
      !Number.isInteger(size) || (size as number)<0 || (size as number)>165 ||
      (v.route !== "direct" && v.route !== "flood")) return undefined;
  if (v.route === "direct") {
    if (v.pathHashBytes!==undefined || v.pathHops!==undefined) return undefined;
    return {channelIndex:index as number,dataType:type as number,
      payloadBytes:size as number,route:"direct" as const};
  }
  if (!Number.isInteger(v.pathHashBytes) || !Number.isInteger(v.pathHops) ||
      (v.pathHashBytes as number)<1 || (v.pathHashBytes as number)>3 ||
      (v.pathHops as number)<0 || (v.pathHops as number)>63 ||
      (v.pathHashBytes as number)*(v.pathHops as number)>64) return undefined;
  return {channelIndex:index as number,dataType:type as number,
    payloadBytes:size as number,route:"flood" as const,
    pathHashBytes:v.pathHashBytes as number,pathHops:v.pathHops as number};
}
export function publicEventMetadata(e: LocalEvent) {
  const firmware = safeFirmware(e.firmware);
  const parsedTime = typeof e.at === "string" ? Date.parse(e.at) : NaN;
  const packet = publicPacketMetadata(e.packet);
  const datagram = publicDatagramMetadata(e.datagram);
  return {
    at: Number.isFinite(parsedTime) ? new Date(parsedTime).toISOString() : "1970-01-01T00:00:00.000Z",
    type: safeEventType(e.type),
    source: safeEventSource(e.source),
    provenance: e.type === "Import" || e.source === "Lokale Aufzeichnung (nicht live verifiziert)" ? "imported" :
      ["local","imported","derived","unknown"].includes(e.provenance??"") ? (e.provenance ?? "unknown") : "unknown",
    timeBasis: ["browser-receipt","recorded","unknown"].includes(e.timeBasis??"") ? (e.timeBasis ?? "unknown") : "unknown",
    ...(firmware !== undefined ? { firmware } : {}),
    ...(Number.isInteger(e.protocolVersion) && (e.protocolVersion??0)>=1 && (e.protocolVersion??0)<=255 ? { protocolVersion: e.protocolVersion } : {}),
    ...(typeof e.snr === "number" && Number.isFinite(e.snr) && e.snr>=-32 && e.snr<=31.75 && Number.isInteger(e.snr*4) ? { snr: e.snr } : {}),
    ...(typeof e.rssi === "number" && Number.isFinite(e.rssi) && e.rssi>=-128 && e.rssi<=127 && Number.isInteger(e.rssi) ? { rssi: e.rssi } : {}),
    ...(e.type==="Trace" && ["matched","unmatched","invalid-auth","path-mismatch","unsupported-width"].includes(e.traceMatch??"")
      ? {traceMatch:e.traceMatch}:{}),
    // Free-form texts (including imported fields) are not exported.
    detail: "Technische Metadaten ohne Nachrichtentexte",
    ...(packet ? { packet } : {}),
    ...(datagram ? { datagram } : {}),
  };
}
