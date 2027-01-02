import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MonitorPanel } from "./MonitorPanel";
import { packet } from "./protocol";
import type { LocalEvent } from "./node";

it("stellt die übernommenen liteScope-Byteabschnitte in derselben Monitoroberfläche tabellarisch dar", () => {
  // Transport-Flood, two-byte path hashes, one trailing payload byte.
  const decoded = packet(new Uint8Array([16, 0x34, 0x12, 0, 0, 0x42, 0xab, 0xcd, 0xef, 0x12, 1]));
  const event: LocalEvent = {
    id: "packet-sections", at: "2026-10-25T12:00:00Z",
    type: "Empfang", source: "Lokaler Companion", provenance: "local",
    detail: "Testpaket ohne privaten Nutztext", packet: decoded,
  };
  const html = renderToStaticMarkup(
    <MonitorPanel events={[event]} onImport={async () => {}} />,
  );
  expect(html).toContain('aria-label="Öffentliche Paketabschnitte"');
  expect(html).toContain("<th scope=\"col\">Byte von</th>");
  expect(html).toContain("<th scope=\"row\">transport</th>");
  expect(html).toContain("<th scope=\"row\">path</th>");
  expect(html).toContain("<td>6</td><td>9</td><td>4</td>");
  expect(html).toContain("Keine Rohdaten oder Nachrichtentexte");
  expect(html).not.toContain("SECRET_PAYLOAD");
});

it("zeigt bei Empfangsereignissen ohne dekodiertes Paket keine leere Abschnittstabelle", () => {
  const html = renderToStaticMarkup(<MonitorPanel events={[{
    id: "no-packet", at: "2026-10-25T12:00:00Z",
    type: "Verbindung", source: "Lokaler Companion", detail: "Verbunden",
  }]} onImport={async () => {}} />);
  expect(html).not.toContain('aria-label="Öffentliche Paketabschnitte"');
});

it("zeigt Kanal-Datagramm-Metadaten ohne Rohdaten in derselben Monitoroberfläche",()=>{
 const event:LocalEvent={
  id:"0x1b",at:"2026-10-30T10:00:00Z",type:"Kanal-Datagramm",
  source:"Lokaler Companion",provenance:"local",snr:-6,
  detail:"Kanal-Datagramm am eigenen Companion ohne Nutzdaten gespeichert.",
  datagram:{channelIndex:2,dataType:0x1234,payloadBytes:3,route:"flood",
   pathHashBytes:2,pathHops:1},
 };
 const html=renderToStaticMarkup(<MonitorPanel events={[event]} onImport={async()=>{}}/>);
 expect(html).toContain("Kanal-Datagramm (Companion)");
 expect(html).toContain("Datentyp 0x");
 expect(html).toContain("1234");
 expect(html).toContain("kodierte Pfadlänge");
 expect(html).toContain("Kein Absender- oder Weiterleitungsbeleg.");
 expect(html).not.toContain("PRIVATE_CHANNEL_PAYLOAD");
 expect(html).not.toContain('aria-label="Öffentliche Paketabschnitte"');
});
