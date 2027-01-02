import {expect,it} from "vitest";
import {exportMonitorCsv} from "./monitorExport";
import type {LocalEvent} from "./node";

const receive:LocalEvent={
 id:"synthetic",at:"2026-10-23T07:00:00.000Z",
 type:"Empfang",source:"Lokaler Companion",provenance:"local",
 timeBasis:"browser-receipt",detail:"DO_NOT_EXPORT_PRIVATE_DETAILS",
 snr:-9.25,rssi:-97,
 packet:{route:"Direct",type:9,version:1,width:1,
   hashes:[],traceTarget:{width:2,hashes:["aabb"],forwardedSnrDb:[-2]},scopes:[],payloadBytes:11}
};
it("RX-02: CSV enthält Header-Pakettyp, Payload-Version, Pfad und gültige Signalwerte",()=>{
 const text=exportMonitorCsv([receive]);
 expect(text).toContain("MeshCore-Pakettyp;Payload-Version;Routing;Pfad-Hashes");
 expect(text).toContain('"Trace (TRACE)";"1";"Direct";""');
 expect(text).toContain(';"aabb";"2";"aabb: -2"');
 expect(text).toContain('"-9.25";"-97"');
 expect(text).not.toContain("DO_NOT_EXPORT_PRIVATE_DETAILS");
 expect(text.split("\r\n")).toHaveLength(2);
});
it("RX-06: manipulierte Paket-Metadaten gelangen nicht in den CSV-Export",()=>{
 const bad:LocalEvent={...receive,packet:{...receive.packet!,hashes:["PRIVATE_PACKET_BYTES"]}};
 const text=exportMonitorCsv([bad]);
 expect(text).not.toContain("PRIVATE_PACKET_BYTES");
 expect(text).not.toContain("Trace (TRACE)");
 expect(text.split("\r\n")[1].split(";")).toHaveLength(23);
});
it("RX-06: importierte Ereignisse werden nicht als Live-Empfang ausgegeben",()=>{
 const event:LocalEvent={...receive,type:"Import",source:"=HYPERLINK(secret)",
   provenance:"imported",packet:undefined};
 const text=exportMonitorCsv([event]);
 expect(text).toContain("Importierte Aufzeichnung (nicht live verifiziert)");
 expect(text).toContain("Herkunft nicht verifiziert");
 expect(text).not.toContain("HYPERLINK");
});

it("0x1B: CSV enthält Kanal-Datagramm-Metadaten, aber niemals Payload",()=>{
 const event:LocalEvent={...receive,packet:undefined,type:"Kanal-Datagramm",
  datagram:{channelIndex:2,dataType:0x1234,payloadBytes:3,route:"flood",
   pathHashBytes:2,pathHops:1},
  detail:"PRIVATE_OPAQUE_DATAGRAM_PAYLOAD",
 };
 const csv=exportMonitorCsv([event]);
 expect(csv).toContain(';"2";"0x1234";"3";"flood";"1 Hashpositionen x 2 Byte"');
 expect(csv).not.toContain("PRIVATE_OPAQUE_DATAGRAM_PAYLOAD");
 expect(csv.split("\r\n")[1].split(";")).toHaveLength(23);
});
