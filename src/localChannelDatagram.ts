/**
 * Metadata-only decoder for MeshCore RESP_CODE_CHANNEL_DATA_RECV (0x1B).
 * Source: https://docs.meshcore.io/companion_protocol/#receive-channel-data-datagram
 * The frame carries opaque, potentially private channel content; never copy,
 * decode, persist or export bytes 9 onwards.
 */
export interface LocalChannelDatagram {
  channelIndex: number;
  dataType: number;
  payloadBytes: number;
  route: "direct" | "flood";
  /** An encoded incoming path descriptor is NOT the traversed hash list. */
  pathHashBytes?: number;
  pathHops?: number;
  snr: number;
}

export function decodeLocalChannelDatagram(frame: Uint8Array): LocalChannelDatagram {
  if (frame[0] !== 0x1b || frame.length < 9)
    throw Error("Kanal-Datagramm: unvollständiger oder falscher Companion-Rahmen.");
  const payloadBytes = frame[8];
  if (payloadBytes > 165 || frame.length !== 9 + payloadBytes)
    throw Error("Kanal-Datagramm: ungültige Nutzdatenlänge.");
  const routeByte = frame[5];
  const path = routeByte === 0xff
    ? undefined
    : {pathHashBytes: (routeByte >> 6) + 1, pathHops: routeByte & 63};
  if (path && (path.pathHashBytes > 3 || path.pathHashBytes * path.pathHops > 64))
    throw Error("Kanal-Datagramm: ungültige kodierte Pfadlänge.");
  return {
    channelIndex: frame[4],
    dataType: frame[6] | (frame[7] << 8),
    payloadBytes,
    route: path ? "flood" : "direct",
    ...(path ?? {}),
    snr: (frame[1] > 127 ? frame[1] - 256 : frame[1]) / 4,
  };
}
