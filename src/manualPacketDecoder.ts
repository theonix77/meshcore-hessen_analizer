import { packet, payloadTypeMeaning, unhex } from "./protocol";
import { publicPacketMetadata } from "./privacy";
import { safePacketSections } from "./litescopePacketSections";

export const MAX_MANUAL_HEX_CHARS = 2048;

/** Explicitly entered raw frame, locally inspected once. Do not retain, log,
 * send, decrypt, or turn it into a received event. Only allowlisted metadata
 * and structural byte offsets leave this function. */
export function decodeManualPacket(input: string) {
  if (typeof input !== "string" || input.length > MAX_MANUAL_HEX_CHARS)
    throw Error("Hex-Eingabe zu lang.");
  const compact = input.replace(/[ \t\r\n]/g, "");
  if (!/^(?:[0-9a-f]{2})+$/i.test(compact) || compact.length > 508)
    throw Error("Erwartet werden maximal 254 vollständige Hex-Bytes ohne Präfix oder andere Zeichen.");
  const bytes = unhex(compact);
  try {
    const decoded = packet(bytes);
    const metadata = publicPacketMetadata(decoded);
    const sections = safePacketSections(decoded.sections);
    if (!metadata || !sections.length ||
        sections.reduce((total, section) => total + section.length, 0) !== bytes.length)
      throw Error("Ungültige Paketstruktur.");
    const meaning = payloadTypeMeaning(metadata.type, metadata.version);
    return {
      format: "meshcore-public-packet-metadata-v1" as const,
      source: "manual_unverified" as const,
      frameBytes: bytes.length,
      packet: metadata,
      documentedType: meaning.documented,
      ...(decoded.advert?{advertFlags:decoded.advert}:{}),
      sections,
    };
  } finally {
    bytes.fill(0);
  }
}
export type ManualPacketResult = ReturnType<typeof decodeManualPacket>;
