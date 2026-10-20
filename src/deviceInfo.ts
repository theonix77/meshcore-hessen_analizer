/**
 * PACKET_DEVICE_INFO (0x0D), according to the official MeshCore Companion
 * protocol. The first numeric field is the response FORMAT version, not a
 * semantic firmware version or an acknowledgement of radio capabilities.
 * Never return the BLE PIN (bytes 4..7) to the application/UI.
 * https://docs.meshcore.io/companion_protocol/#parsing-responses
 */
export interface DeviceInfo {
  formatVersion: number;
  maxContacts?: number;
  maxChannels?: number;
  build?: string;
  model?: string;
  firmwareVersion?: string;
  clientRepeat?: boolean;
  pathHashMode?: 0 | 1 | 2;
}
const value = (b: Uint8Array) => new TextDecoder("utf-8", { fatal: true })
  .decode(b).split("\0")[0].trim();

export function parseDeviceInfo(frame: Uint8Array): DeviceInfo {
  if (frame.length < 2) throw Error("Unvollständige Geräteinformation.");
  if (frame[0] !== 0x0d) throw Error("Ungültige Geräteinformationsantwort.");
  const version = frame[1];
  if (version < 3) return { formatVersion: version };
  if (frame.length < 80 || (version >= 9 && frame.length < 81) ||
      (version >= 10 && frame.length < 82)) {
    throw Error("Unvollständige Geräteinformation: Versionsfelder fehlen.");
  }
  const fields: DeviceInfo = {
    formatVersion: version,
    maxContacts: frame[2] * 2,
    maxChannels: frame[3],
  };
  try {
    fields.build = value(frame.slice(8, 20)) || undefined;
    fields.model = value(frame.slice(20, 60)) || undefined;
    fields.firmwareVersion = value(frame.slice(60, 80)) || undefined;
  } catch {
    throw Error("Geräteinformation enthält ungültige UTF-8-Zeichen.");
  }
  if (version >= 9) fields.clientRepeat = frame[80] !== 0;
  // Path hash mode governs ordinary outgoing messages, NOT trace width.
  if (version >= 10 && frame[81] <= 2) fields.pathHashMode = frame[81] as 0 | 1 | 2;
  return fields;
}

export interface TraceCapabilities {
  /** Permitted trace request sizes for THIS companion only, not remote repeaters. */
  widths: readonly (1 | 2 | 4 | 8)[];
  status: string;
  confirmedMultibyte: boolean;
}

/**
 * Multi-byte trace routing was added in firmware v1.11; this is DISTINCT from
 * v1.14 message/adverts 2-/3-byte path encodings. Never infer remote repeater
 * firmware from contact presence. Unknown/malformed versions fail closed.
 */
export function traceCapabilities(info?: DeviceInfo): TraceCapabilities {
  if (!info || info.formatVersion < 3)
    return { widths: [], confirmedMultibyte: false, status: "Trace-Protokoll am Node nicht bestätigt." };
  const version = info.firmwareVersion?.match(/^v?(\d+)\.(\d+)\.(\d+)(?:[-+][0-9A-Za-z.-]+)?$/);
  if (!version) return {
    widths: [1],
    confirmedMultibyte: false,
    status: "Firmwareversion unbekannt: nur klassische 1-Byte-Trace-Anfragen auswählbar; Unterstützung nicht nachgewiesen.",
  };
  const major = Number(version[1]), minor = Number(version[2]);
  const multi = major > 1 || (major === 1 && minor >= 11);
  return {
    widths: multi ? [1, 2, 4, 8] : [1],
    confirmedMultibyte: multi,
    status: multi
      ? "Dieser Companion meldet eine Version mit Mehrbyte-Trace-Unterstützung. Die Firmware fremder Repeater ist unbekannt."
      : "Für diese Companion-Firmware sind Mehrbyte-Trace-Anfragen nicht bestätigt.",
  };
}
