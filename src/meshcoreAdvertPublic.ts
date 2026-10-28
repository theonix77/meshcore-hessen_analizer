/*
 * Adaptation of meshcore-dev/meshcore.js src/advert.js::getFlags/getType/
 * getTypeString/parseAppData, MIT License.
 * Copyright (c) 2025-2026 Liam Cottle.
 * Original: https://github.com/meshcore-dev/meshcore.js/blob/26193c059fcd1d0524f1ad5b19fd88287ecc5c61/src/advert.js
 * Full license: third_party/meshcore-js/LICENSE.md
 *
 * Only public, non-identifying ADVERT structural metadata is returned.
 * No keys, names, GPS coordinates, payload bytes, signature or user content.
 * No cryptographic signature verification is implied.
 */
import { parseMeshCorePacketLayout } from "./meshcorePacketLayout";

export interface AdvertPublicFlags {
  role: "Unbekannt" | "Chat" | "Repeater" | "Raum" | "Sensor" | "Nicht dokumentiert";
  typeCode: number;
  locationFlag: boolean;
  nameFlag: boolean;
  capability1Flag: boolean;
  capability2Flag: boolean;
  signatureStatus: "nicht geprüft";
}
const roles: Record<number, AdvertPublicFlags["role"]> = {
  0:"Unbekannt", 1:"Chat", 2:"Repeater", 3:"Raum", 4:"Sensor",
};
/** Interpret the first byte of public ADVERT app data, never its content. */
export function parseMeshCoreAdvertPublicFlags(raw: Uint8Array): AdvertPublicFlags | null {
  const layout=parseMeshCorePacketLayout(raw);
  if (layout.payloadVersion !== 1 || layout.payloadType !== 4) return null;
  // Public ADVERT starts with 32-byte key, 4-byte timestamp,
  // 64-byte signature, then a flags byte. None of those fields are retained.
  if (raw.length < layout.payloadOffset + 101) return null;
  const flags=raw[layout.payloadOffset + 100]!;
  const typeCode=flags & 0x0F;
  return {
    role: roles[typeCode] ?? "Nicht dokumentiert",
    typeCode,
    locationFlag: (flags & 0x10) !== 0,
    capability1Flag: (flags & 0x20) !== 0,
    capability2Flag: (flags & 0x40) !== 0,
    nameFlag: (flags & 0x80) !== 0,
    signatureStatus: "nicht geprüft",
  };
}
