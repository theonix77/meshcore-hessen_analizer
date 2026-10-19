import { packet, signed, unhex } from "./protocol";
import type { LocalEvent } from "./node";
// Only RX_LOG frames are accepted. Import can never complete a pending live trace.
export function importRecording(input: string): LocalEvent[] {
  if (input.length > 2_000_000) throw Error("Aufzeichnung überschreitet 2 MB.");
  const data = JSON.parse(input);
  if (
    data.version !== 1 ||
    !Array.isArray(data.frames) ||
    data.frames.length > 1000
  )
    throw Error("Erwartet: version 1 und maximal 1.000 frames.");
  return data.frames.map((f: { at: string; hex: string }) => {
    if (
      typeof f.at !== "string" ||
      !Number.isFinite(Date.parse(f.at)) ||
      typeof f.hex !== "string" ||
      f.hex.length > 512
    )
      throw Error("Ungültiger Aufzeichnungseintrag.");
    const b = unhex(f.hex);
    if (b[0] !== 136 || b.length < 5)
      throw Error("Nur Companion-Empfangslogs (88) werden importiert.");
    return {
      id: crypto.randomUUID(),
      at: new Date(f.at).toISOString(),
      type: "Import",
      source: "Lokale Aufzeichnung (nicht live verifiziert)",
      detail:
        "Importiertes Empfangslog; keine Aussage zur aktuellen Erreichbarkeit.",
      snr: signed(b[1]) / 4,
      rssi: signed(b[2]),
      packet: packet(b.slice(3)),
    };
  });
}
