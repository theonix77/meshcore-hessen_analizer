export const hex = (b: Uint8Array) =>
  Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
export function unhex(s: string): Uint8Array {
  if (!/^(?:[0-9a-f]{2})+$/i.test(s)) throw Error("Ungültige Hex-Daten.");
  return Uint8Array.from(s.match(/../g)!, (x) => parseInt(x, 16));
}
export const signed = (v: number) => (v > 127 ? v - 256 : v);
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
}
export function packet(b: Uint8Array): Packet {
  need(b, 2);
  const route = b[0] & 3;
  let i = 1;
  const scopes: number[] = [];
  if (route === 0 || route === 3) {
    need(b, 6);
    scopes.push(view(b).getUint16(1, true), view(b).getUint16(3, true));
    i = 5;
  }
  const count = b[i] & 63,
    width = (b[i] >> 6) + 1;
  i++;
  if (width === 4 || count * width > 64)
    throw Error("Nicht unterstützte Pfadkodierung.");
  need(b, i + count * width);
  const hashes = Array.from({ length: count }, (_, n) =>
    hex(b.slice(i + n * width, i + (n + 1) * width)),
  );
  const payloadBytes = b.length - i - count * width;
  if (payloadBytes > 184) throw Error("Paket zu groß.");
  return {
    route: ["Transport-Flood", "Flood", "Direct", "Transport-Direct"][route],
    type: (b[0] >> 2) & 15,
    version: (b[0] >> 6) + 1,
    hashes,
    width,
    scopes,
    payloadBytes,
  };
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
    ![1, 2, 4, 8].includes(width) ||
    !hashes.length ||
    hashes.length > 32 ||
    hashes.length * width > 178 ||
    hashes.some((h) => h.length !== width * 2 || !/^[0-9a-f]+$/i.test(h))
  )
    throw Error("Ungültige Trace-Route oder zu viele Pfadbytes.");
  const b = new Uint8Array(10 + hashes.length * width);
  b[0] = 36;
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
        if (this.buffer[cursor] !== 62 || length < 1 || length > 512) {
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
