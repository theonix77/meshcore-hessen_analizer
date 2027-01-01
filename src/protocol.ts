import { packetSections, type PacketSection } from "./litescopePacketSections";
import { parseMeshCorePacketLayout } from "./meshcorePacketLayout";
import { parseMeshCoreAdvertPublicFlags, type AdvertPublicFlags } from "./meshcoreAdvertPublic";
import { meshCorePathFromBytes } from "./officialMeshCorePath";
import { officialMeshCoreConstants as Official } from "./officialMeshCoreConstants";
export const hex = (b: Uint8Array) =>
  Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
export function unhex(s: string): Uint8Array {
  if (!/^(?:[0-9a-f]{2})+$/i.test(s)) throw Error("Ungültige Hex-Daten.");
  return Uint8Array.from(s.match(/../g)!, (x) => parseInt(x, 16));
}
export const signed = (v: number) => (v > 127 ? v - 256 : v);
// Companion TRACE_DATA SNRs are signed bytes with a 1/4 dB resolution.
export function isCompanionSnr(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) &&
    value >= -32 && value <= 31.75 && Number.isInteger(value * 4);
}
export function view(b: Uint8Array) {
  return new DataView(b.buffer, b.byteOffset, b.byteLength);
}
function need(b: Uint8Array, n: number) {
  if (b.length < n) throw Error("Unvollständiger Protokollrahmen.");
}
const text = (b: Uint8Array) => new TextDecoder().decode(b).split("\0")[0];
export interface Station {
  key: string;
  name: string;
  type: number;
  lat?: number;
  lon?: number;
  seen: number;
  source: string;
  provenance?: "local" | "imported" | "derived" | "unknown";
}
export function contact(b: Uint8Array): Station {
  need(b, 144);
  const d = view(b);
  const lat = d.getInt32(136, true) / 1e6,
    lon = d.getInt32(140, true) / 1e6;
  return {
    key: hex(b.slice(1, 33)),
    type: b[33],
    name: text(b.slice(100, 132)),
    seen: d.getUint32(132, true),
    source: "Lokaler Kontakt",
    provenance: "local",
    ...(Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && (lat !== 0 || lon !== 0)
      ? { lat, lon }
      : {}),
  };
}
export function selfInfo(b: Uint8Array) {
  need(b, 58);
  if (b[0] !== 5) throw Error("Ungültige Selbstinformationsantwort.");
  const d = view(b);
  let name: string;
  try {
    name = new TextDecoder("utf-8", { fatal: true }).decode(b.slice(58)).split("\0")[0].trim();
  } catch {
    throw Error("Selbstinformation enthält einen ungültigen UTF-8-Gerätenamen.");
  }
  return {
    key: hex(b.slice(4, 36)),
    name,
    frequency: d.getUint32(48, true) / 1000,
    bandwidth: d.getUint32(52, true) / 1000,
    sf: b[56],
    cr: b[57],
    tx: b[2],
  };
}
export interface Packet {
  route: string;
  type: number;
  version: number;
  hashes: string[];
  width: number;
  scopes: number[];
  payloadBytes: number;
  tracePathSnrs?: number[];
  traceTarget?: {width:number;hashes:string[];forwardedSnrDb?:number[]};
  /** Public byte offsets only; raw messages remain private. */
  sections?: PacketSection[];
  /** Public role/feature flags only, from the official MeshCore SDK; no payload. */
  advert?: AdvertPublicFlags;
}
export function packet(b: Uint8Array): Packet {
  const layout = parseMeshCorePacketLayout(b);
  const scopes: number[] = layout.transportBytes
    ? [view(b).getUint16(1,true),view(b).getUint16(3,true)] : [];
  const hashes = meshCorePathFromBytes(
    b.subarray(layout.pathOffset, layout.payloadOffset),
    b[layout.pathOffset - 1]!,
  ).hashes;
  // TRACE v1: the header path contains signed SNR bytes, NOT repeater hashes.
  // See MeshCore src/Mesh.cpp, onRecvPacket/sendDirect, 0ec908371c9e3e6c9244edff323990cfcf794a88.
  let traceTarget:Packet["traceTarget"];
  if(layout.payloadVersion===1&&layout.payloadType===9){
    const payload=b.subarray(layout.payloadOffset);
    if(payload.length<9)throw Error("Unvollständiger TRACE-Payload.");
    const width=1<<(payload[8]&3),target=payload.subarray(9);
    if(width>4||target.length%width!==0||target.length/width>63)throw Error("Ungültiger TRACE-Zielpfad.");
    traceTarget={width,hashes:Array.from({length:target.length/width},(_,i)=>hex(target.subarray(i*width,(i+1)*width)))};
    if(layout.routeType===2){
      if(layout.hashSize!==1||layout.pathBytes>traceTarget.hashes.length)throw Error("Ungültiger TRACE-SNR-Fortschritt.");
      traceTarget.forwardedSnrDb=Array.from(b.subarray(layout.pathOffset,layout.payloadOffset),value=>signed(value)/4);
    }
  }
  return {
    route: ["Transport-Flood", "Flood", "Direct", "Transport-Direct"][layout.routeType],
    type: layout.payloadType,
    version: layout.payloadVersion,
    hashes:traceTarget?[]:hashes,
    ...(traceTarget?{traceTarget}:{}),
    width: layout.hashSize,
    scopes,
    payloadBytes: b.length-layout.payloadOffset,
    sections: packetSections(b),
    ...(layout.payloadVersion === 1 && layout.payloadType === 4
      ? {advert: parseMeshCoreAdvertPublicFlags(b) ?? undefined} : {}),
  };
}

/**
 * ROUTE-01: Only payload version 1 names below are backed by the public
 * MeshCore packet specification. Later versions are documented as future
 * formats; never interpret their numeric type as a confirmed v1 meaning.
 * The encrypted payload must not be decoded or exported here.
 * https://github.com/meshcore-dev/MeshCore/blob/main/docs/packet_format.md
 */
const payloadTypeNames: Record<number, string> = {
  0: "Anfrage (REQ)",
  1: "Antwort (RESPONSE)",
  2: "Textnachricht (TXT_MSG)",
  3: "Bestätigung (ACK)",
  4: "Stationsankündigung (ADVERT)",
  5: "Gruppentext (GRP_TXT)",
  6: "Gruppendaten (GRP_DATA)",
  7: "Anonyme Anfrage (ANON_REQ)",
  8: "Pfadrückgabe (PATH)",
  9: "Trace (TRACE)",
  10: "Mehrteiliges Paket (MULTIPART)",
  11: "Steuer-/Entdeckungspaket (CONTROL)",
  15: "Benutzerdefinierte Rohdaten (RAW_CUSTOM)",
};
export function payloadTypeMeaning(type: number, version: number): {
  label: string;
  documented: boolean;
  note: string;
} {
  if (!Number.isInteger(type) || type < 0 || type > 15 ||
      !Number.isInteger(version) || version < 1 || version > 4)
    return { label: "Ungültiger Paketheader", documented: false, note: "Headerwerte außerhalb des dokumentierten Wertebereichs." };
  const code = "0x" + type.toString(16).padStart(2, "0").toUpperCase();
  if (version !== 1)
    return { label: `Typ ${code} (Payload-Version ${version})`, documented: false,
      note: "Diese künftige Payload-Version ist nicht verifiziert; keine Aussage zum konkreten Paketinhalt." };
  const name = payloadTypeNames[type];
  if (!name)
    return { label: `Reservierter Typ ${code}`, documented: false,
      note: "Dieser Pakettyp ist in der Version-1-Spezifikation reserviert." };
  return { label: name, documented: true,
    note: "Nur der numerische Pakettyp ist aus dem Header bekannt; verschlüsselte Inhalte werden nicht dekodiert." };
}

export interface TraceReply {
  tag: number;
  auth: number;
  flags: number;
  hashes: string[];
  snrs: number[];
  lastSnr: number;
}
export function traceReply(b: Uint8Array): TraceReply {
  need(b, 13);
  if (b[0] !== Official.PushCodes.TraceData) throw Error("Ungültiger Trace-Antwortrahmen.");
  // The upstream Companion PUSH_CODE_TRACE_DATA decoder uses flags & 3:
  // 1, 2, 4 or 8 incoming hash bytes. Decoding an 8-byte response does NOT
  // authorize sending 8-byte trace requests or confirming unsupported widths.
  // https://github.com/meshcore-dev/MeshCore/blob/main/examples/companion_radio/MyMesh.cpp
  const flags = b[3],
    width = 1 << (flags & 3),
    count = b[2] / width;
  if (
    !Number.isInteger(count) ||
    count > 64 ||
    flags > 3 ||
    b.length !== 13 + count * (width + 1)
  )
    throw Error("Ungültige Trace-Antwort.");
  return {
    tag: view(b).getUint32(4, true),
    auth: view(b).getUint32(8, true),
    flags,
    hashes: Array.from({ length: count }, (_, i) =>
      hex(b.slice(12 + i * width, 12 + (i + 1) * width)),
    ),
    snrs: Array.from(b.slice(12 + count * width, -1), (v) => signed(v) / 4),
    lastSnr: signed(b[b.length - 1]) / 4,
  };
}
export function traceCommand(tag: number, hashes: string[], width = 1) {
  if (
    ![1, 2, 4].includes(width) ||
    !hashes.length ||
    hashes.length > 32 ||
    hashes.length * width > 178 ||
    hashes.some((h) => h.length !== width * 2 || !/^[0-9a-f]+$/i.test(h))
  )
    throw Error("Ungültige Trace-Route oder zu viele Pfadbytes.");
  const b = new Uint8Array(10 + hashes.length * width);
  b[0] = Official.CommandCodes.SendTracePath;
  view(b).setUint32(1, tag, true);
  b[9] = Math.log2(width);
  b.set(unhex(hashes.join("")), 10);
  return b;
}
export class SerialDecoder {
  private buffer = new Uint8Array(0);
  push(chunk: Uint8Array): Uint8Array[] {
    const frames: Uint8Array[] = [];
    // Process incoming data in bounded blocks. An untrusted USB device must
    // not trigger an unbounded array spread or giant pending-frame allocation.
    for (let offset = 0; offset < chunk.length; offset += 1024) {
      const part = chunk.subarray(offset, offset + 1024);
      const combined = new Uint8Array(this.buffer.length + part.length);
      combined.set(this.buffer);
      combined.set(part, this.buffer.length);
      this.buffer = combined;
      let cursor = 0;
      while (this.buffer.length - cursor >= 3) {
        const length = this.buffer[cursor + 1] + 256 * this.buffer[cursor + 2];
        if (this.buffer[cursor] !== Official.SerialFrameTypes.Incoming || length < 1 || length > 512) {
          cursor++;
          continue;
        }
        if (this.buffer.length - cursor < length + 3) break;
        frames.push(this.buffer.slice(cursor + 3, cursor + 3 + length));
        cursor += 3 + length;
      }
      this.buffer = this.buffer.slice(cursor);
    }
    return frames;
  }
}
