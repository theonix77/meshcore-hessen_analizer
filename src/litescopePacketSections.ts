/*
 * Adapted from liteScope frontend/src/components/PacketDetailPanel.tsx,
 * parseHexSections(). Copyright (c) 2026 riko.dev — MIT License.
 * https://github.com/RikoDEV/litescope/blob/f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9/frontend/src/components/PacketDetailPanel.tsx
 * Full permission notice: third_party/litescope/LICENSE.md
 *
 * Adaptation: byte positions and lengths only; never retain raw payload.
 */
export type PacketSectionName = "header" | "transport" | "pathLen" | "path" |
  "pubKey" | "timestamp" | "signature" | "flags" | "latitude" |
  "longitude" | "name" | "payload";
export interface PacketSection {
  section: PacketSectionName;
  offset: number;
  length: number;
}
const names = new Set<string>([
  "header","transport","pathLen","path","pubKey","timestamp",
  "signature","flags","latitude","longitude","name","payload",
]);

export function packetSections(raw: Uint8Array): PacketSection[] {
  // MeshCore v1 permits up to 254 bytes:
  // header 1 + transport 4 + path header 1 + path 64 + payload 184.
  if (!(raw instanceof Uint8Array) || raw.length < 2 || raw.length > 254)
    throw Error("Ungültige Paketlänge.");
  const result: PacketSection[] = [];
  let i = 0;
  const take = (section: PacketSectionName, length: number) => {
    if (!Number.isInteger(length) || length < 0 || i + length > raw.length)
      throw Error("Unvollständige Paketsektion.");
    if (length) result.push({section,offset:i,length});
    i += length;
  };
  take("header",1);
  const routeType = raw[0] & 3;
  const payloadType = (raw[0] >> 2) & 15;
  const version = (raw[0] >> 6) + 1;
  if (routeType === 0 || routeType === 3) take("transport",4);
  if (i >= raw.length) throw Error("Pfadheader fehlt.");
  const pathByte = raw[i];
  const hashSize = (pathByte >> 6) + 1;
  const hopCount = pathByte & 0x3f;
  if (hashSize === 4 || hopCount * hashSize > 64)
    throw Error("Ungültige Pfadkodierung.");
  take("pathLen",1);
  take("path",hashSize * hopCount);
  if (raw.length - i > 184) throw Error("Paketnutzdaten zu groß.");
  // Only packet-format version 1 identifies these public ADVERT sections.
  if (version === 1 && payloadType === 4 && raw.length - i >= 100) {
    take("pubKey",32);
    take("timestamp",4);
    take("signature",64);
    if (i < raw.length) {
      const flags = raw[i];
      take("flags",1);
      // Incomplete or unknown extensions remain uninterpreted payload.
      if (flags & 0x10) {
        // A truncated location must not be reinterpreted as a node name.
        if (i + 8 > raw.length) {
          take("payload",raw.length-i);
          return result;
        }
        take("latitude",4);
        take("longitude",4);
      }
      if (flags & 0x20) {
        if (i + 2 > raw.length) {
          take("payload",raw.length-i);
          return result;
        }
        take("payload",2);
      }
      if (flags & 0x40) {
        if (i + 2 > raw.length) {
          take("payload",raw.length-i);
          return result;
        }
        take("payload",2);
      }
      if ((flags & 0x80) && i < raw.length) {
        let end=i;
        while (end < raw.length && end-i < 33) {
          if (raw[end++] === 0) break;
        }
        take("name",end-i);
      }
    }
  }
  take("payload",raw.length-i);
  return result;
}

/** Validate metadata before showing it, including imported recordings. */
export function safePacketSections(input: unknown): PacketSection[] {
  if (!Array.isArray(input) || input.length < 2 || input.length > 32) return [];
  const output: PacketSection[] = [];
  let cursor=0;
  for(const item of input){
    if (!item || typeof item!=="object" || !names.has(item.section) ||
        !Number.isInteger(item.offset) || !Number.isInteger(item.length) ||
        item.offset!==cursor || item.length<1 || cursor+item.length>254) return [];
    output.push({section:item.section,offset:item.offset,length:item.length});
    cursor+=item.length;
  }
  if(output[0]?.section!=="header" || output[0]?.length!==1 ||
     !output.some(s=>s.section==="pathLen")) return [];
  return output;
}
