import {parseMeshCorePacketLayout,parseMeshCoreTraceLayout} from "./meshcorePacketLayout";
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
  "longitude" | "capability1" | "capability2" | "name" | "payload" | "traceSnr" | "traceWirePath" | "traceTag" | "traceAuthCode" | "traceFlags" | "traceTargets";
export interface PacketSection {
  section: PacketSectionName;
  offset: number;
  length: number;
}
const names = new Set<string>([
  "header","transport","pathLen","path","pubKey","timestamp",
  "signature","flags","latitude","longitude","capability1","capability2","name","payload","traceSnr","traceWirePath","traceTag","traceAuthCode","traceFlags","traceTargets",
]);

export function packetSections(raw: Uint8Array): PacketSection[] {
  const layout=parseMeshCorePacketLayout(raw);
  const result: PacketSection[] = [];
  let i = 0;
  const take = (section: PacketSectionName, length: number) => {
    if (!Number.isInteger(length) || length < 0 || i + length > raw.length)
      throw Error("Unvollständige Paketsektion.");
    if (length) result.push({section,offset:i,length});
    i += length;
  };
  take("header",1);
  take("transport",layout.transportBytes);
  take("pathLen",1);
  const trace=parseMeshCoreTraceLayout(raw,layout);
  take(trace?(trace.hasForwardedSnr?"traceSnr":"traceWirePath"):"path",layout.pathBytes);
  if(trace){
    take("traceTag",4);
    take("traceAuthCode",4); // only offset/length, never value
    take("traceFlags",1);
    take("traceTargets",trace.targetBytes);
    return result;
  }
  // Only packet-format version 1 identifies these public ADVERT sections.
  if (layout.payloadVersion === 1 && layout.payloadType === 4 && raw.length - i >= 100) {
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
        take("capability1",2);
      }
      if (flags & 0x40) {
        if (i + 2 > raw.length) {
          take("payload",raw.length-i);
          return result;
        }
        take("capability2",2);
      }
      if ((flags & 0x80) && i < raw.length) {
        // The official AdvertDataBuilder writes the name as the entire
        // remaining app-data field. No terminator or appended telemetry.
        take("name",raw.length-i);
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
