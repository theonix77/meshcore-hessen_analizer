import type { LocalEvent } from "./node";
import { publicEventMetadata } from "./privacy";
import { payloadTypeMeaning } from "./protocol";
import { eventOrigin, monitorOriginName } from "./monitorFilters";
import { csvField } from "./storage";

/** Uses only validated header metadata, never raw payloads or untrusted free text. */
export function exportMonitorCsv(events: readonly LocalEvent[]): string {
  const rows=[
    "Zeit;Ereignistyp;MeshCore-Pakettyp;Payload-Version;Routing;Pfad-Hashes;Herkunft;Quelle/Kennung;SNR;RSSI;Hinweis;Zeitbasis;Firmware;DeviceInfo-Format (Legacy);Unsicherheit;Datagramm-Kanal;Datagramm-Datentyp;Datagramm-Datenbytes;Datagramm-Empfang;Datagramm-Pfadbeschreibung;TRACE-Zielhashes;TRACE-Zielhashbreite;TRACE-übertragene Hop-SNR (dB)",
    ...events.map(e=>{
      const safe=publicEventMetadata(e),p=safe.packet,d=safe.datagram;
      const uncertainty=safe.timeBasis==="browser-receipt"
        ? "Browser-Empfangszeit, nicht unabhängig verifiziert"
        : "Aufzeichnungszeit oder Herkunft nicht unabhängig verifiziert";
      const values=[
        safe.at,safe.type,p?payloadTypeMeaning(p.type,p.version).label:"",
        p?String(p.version):"",p?.route??"",p?.hashes.join(", ")??"",
        monitorOriginName[eventOrigin(e)],safe.source,
        safe.snr===undefined?"":String(safe.snr),
        safe.rssi===undefined?"":String(safe.rssi),safe.detail,
        safe.timeBasis,safe.firmware??"",
        safe.protocolVersion===undefined?"":String(safe.protocolVersion),uncertainty,
        d?String(d.channelIndex):"",d?"0x"+d.dataType.toString(16).padStart(4,"0"):"",
        d?String(d.payloadBytes):"",d?d.route:"",
        d?.route==="flood"?d.pathHops+" Hashpositionen x "+d.pathHashBytes+" Byte":"",
        p?.traceTarget?.hashes.join(", ")??"",p?.traceTarget?String(p.traceTarget.width):"",p?.traceTarget?.forwardedSnrDb?.map((v,i)=>`${p.traceTarget!.hashes[i]}: ${v}`).join(" | ")??""
      ];
      // Only SNR/RSSI are bypassed: publicEventMetadata has already verified
      // these are finite, in-range numeric measurements. A leading minus is
      // not a CSV formula here; other (text) columns keep formula escaping.
      return values.map((v,i)=>(i===8 || i===9) && v!=="" ? '"'+v+'"' : csvField(v)).join(";");
    })
  ];
  return rows.join("\r\n");
}
