import { packet, signed, unhex } from "./protocol";
import {publicDatagramMetadata,publicPacketMetadata} from "./privacy";
import type { LocalEvent } from "./node";
// Only RX_LOG frames are accepted. Import can never complete a pending live trace.
export function importRecording(input: string): LocalEvent[] {
  if (input.length > 2_000_000) throw Error("Aufzeichnung überschreitet 2 MB.");
  const data = JSON.parse(input);
  if (data?.version !== 1) throw Error("Unbekannte Importversion.");
  // Re-import our metadata-only, filtered JSON exports; never accept
  // a file's claimed "live" provenance or include message contents.
  if (data?.version === 1 && Array.isArray(data.events)) {
    if (data.events.length > 1000) throw Error("Maximal 1.000 Ereignisse.");
    return data.events.map((item: unknown): LocalEvent => {
      if (!item || typeof item !== "object") throw Error("Ungültiger Ereigniseintrag.");
      const e = item as Record<string, unknown>;
      if (typeof e.at !== "string" || !Number.isFinite(Date.parse(e.at)) ||
          typeof e.type !== "string" || e.type.length > 80)
        throw Error("Ungültiger Zeitpunkt oder Ereignistyp.");
      const p = e.packet;
      let parsedPacket: LocalEvent["packet"];
      if (p !== undefined) {
        if (!p || typeof p !== "object") throw Error("Ungültige Paketmetadaten.");
        const v = p as Record<string, unknown>;
        if (typeof v.route !== "string" ||
            !["Transport-Flood","Flood","Direct","Transport-Direct"].includes(v.route) ||
            !Array.isArray(v.hashes) || (v.hashes.length > 63 || v.hashes.length * (v.width as number) > 64) ||
            v.hashes.some(x=>typeof x!=="string" || !/^(?:[a-f0-9]{2}){1,8}$/i.test(x) ||
              x.length !== (v.width as number)*2) ||
            !Array.isArray(v.scopes) || v.scopes.length > 2 ||
            v.scopes.some(x=>!Number.isInteger(x) || x<0 || x>65535) ||
            v.scopes.length !== (v.route==="Transport-Flood" || v.route==="Transport-Direct" ? 2 : 0) ||
            !Number.isInteger(v.type) || (v.type as number)<0 || (v.type as number)>15 ||
            !Number.isInteger(v.version) || (v.version as number)<1 || (v.version as number)>4 ||
            !Number.isInteger(v.width) || (v.width as number)<1 || (v.width as number)>3 ||
            !Number.isInteger(v.payloadBytes) || (v.payloadBytes as number)<0 || (v.payloadBytes as number)>184)
          throw Error("Ungültige Paketmetadaten.");
        parsedPacket={route:v.route,type:v.type as number,version:v.version as number,
          width:v.width as number,hashes:[...v.hashes] as string[],scopes:[...v.scopes] as number[],
          payloadBytes:v.payloadBytes as number};
        // Old TRACE exports classified header SNR bytes as hashes. Never
        // reconstruct a target from these ambiguous bytes. New exports have
        // a separately validated target object, retained only as imported.
        if(v.traceTarget!==undefined){
          if(!v.traceTarget||typeof v.traceTarget!=="object"||Array.isArray(v.traceTarget))throw Error("Ungültige TRACE-Zielmetadaten.");
          const rawTarget=v.traceTarget as Record<string,unknown>;
          const checked=publicPacketMetadata({...parsedPacket,traceTarget:rawTarget as NonNullable<LocalEvent["packet"]>["traceTarget"]});
          if(!checked?.traceTarget||checked.traceTarget.hashes.length*checked.traceTarget.width+9!==parsedPacket.payloadBytes||
             (rawTarget.forwardedSnrDb!==undefined&&checked.traceTarget.forwardedSnrDb===undefined))throw Error("Ungültige TRACE-Zielmetadaten.");
          parsedPacket.traceTarget=checked.traceTarget;
        }
        if(parsedPacket.type===9&&parsedPacket.version===1)parsedPacket.hashes=[];
      }
      if (e.firmware!==undefined && (typeof e.firmware!=="string"||e.firmware.length>160))
        throw Error("Ungültige Firmware-Metadaten.");
      if (e.protocolVersion!==undefined && (!Number.isInteger(e.protocolVersion)||
          (e.protocolVersion as number)<1||(e.protocolVersion as number)>255))
        throw Error("Ungültige Companion-Protokollversion.");
      if (e.timeBasis!==undefined &&
          !["browser-receipt","recorded","unknown"].includes(String(e.timeBasis)))
        throw Error("Ungültige Zeitbasis.");
      if (e.uncertainty!==undefined &&
          (typeof e.uncertainty!=="string"||e.uncertainty.length>300))
        throw Error("Ungültige Messunsicherheit.");
      const datagram = e.datagram === undefined ? undefined : publicDatagramMetadata(e.datagram);
      if (e.datagram !== undefined && datagram === undefined) throw Error("Ungültige Kanal-Datagramm-Metadaten.");
      const snr = e.snr, rssi=e.rssi;
      // Companion RX_LOG represents SNR as a signed quarter-dB byte and
      // RSSI as a signed byte. Imports may not claim physically unencodable
      // signal readings, including Infinity or extreme forged measurements.
      if ((snr!==undefined &&
            (typeof snr!=="number" || !Number.isFinite(snr) || snr < -32 || snr > 31.75 || !Number.isInteger(snr*4))) ||
          (rssi!==undefined &&
            (typeof rssi!=="number" || !Number.isFinite(rssi) || rssi < -128 || rssi > 127 || !Number.isInteger(rssi))))
        throw Error("Ungültige Empfangswerte.");
      return {
        id:crypto.randomUUID(),at:new Date(e.at).toISOString(),type:"Import",
        source:"Lokale Aufzeichnung (nicht live verifiziert)",provenance:"imported",
        detail:"Importierter Metadatensatz; Ereignistyp nicht live verifiziert.",
        ...(typeof e.firmware==="string" && /^v?\d+\.\d+\.\d+(?:[+.-][0-9A-Za-z.-]+)?$/.test(e.firmware)
          ?{firmware:e.firmware}:{}),
        ...(e.protocolVersion!==undefined?{protocolVersion:e.protocolVersion as number}:{}),
        timeBasis:e.timeBasis==="browser-receipt"?"browser-receipt":"recorded",
        uncertainty:e.timeBasis==="browser-receipt" ? "Browserempfangszeit" :
          "Historische Datei; Herkunft und ursprünglicher Zeitpunkt nicht unabhängig verifiziert.",
        ...(snr!==undefined?{snr:snr as number}:{}),
        ...(rssi!==undefined?{rssi:rssi as number}:{}),
        ...(parsedPacket?{packet:parsedPacket}:{}),
        ...(datagram?{datagram}:{})
      };
    });
  }
  if (!Array.isArray(data.frames) || data.frames.length > 1000)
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
      provenance: "imported",
      timeBasis: "recorded",
      uncertainty: "Historische Datei; Firmware und Companion-Protokollversion nicht belegt.",
      detail:
        "Importiertes Empfangslog; keine Aussage zur aktuellen Erreichbarkeit.",
      snr: signed(b[1]) / 4,
      rssi: signed(b[2]),
      packet: packet(b.slice(3)),
    };
  });
}
