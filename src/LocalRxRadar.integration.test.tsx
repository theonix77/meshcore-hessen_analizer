import {expect,it} from "vitest";
import {renderToStaticMarkup} from "react-dom/server";
import {LocalRxRadar} from "./LocalRxRadar";
import type {LocalEvent} from "./node";

it("zeigt echte RX-Gruppen mit Signalwerten, Filtern und Belegauswahl im bestehenden Radar",()=>{
 const event:LocalEvent={id:"rx",at:new Date(Date.now()-1000).toISOString(),source:"Lokaler Companion",
  type:"Empfang",provenance:"local",timeBasis:"browser-receipt",detail:"PRIVATE_PAYLOAD",
  snr:-4.25,rssi:-92,packet:{route:"Flood",type:5,version:1,width:1,hashes:["a1"],scopes:[],payloadBytes:0}};
 const html=renderToStaticMarkup(<LocalRxRadar events={[event,{...event,id:"import",provenance:"imported",snr:31}]} stations={[]}/>);
 expect(html).toContain("RX-Pfadradar-Hashbreite");
 expect(html).toContain("RX-Pfadradar-Zuordnung");
 expect(html).toContain("RX-Pfadradar-Sortierung");
 expect(html).toContain("Sichtbare Hashgruppen als JSON");
 expect(html).toContain("-4,25 dB");
 expect(html).toContain("-92 dBm");
 expect(html).toContain("Empfangsbelege a1 (1 Byte)");
 expect(html).not.toContain("PRIVATE_PAYLOAD");
 expect(html).not.toContain("31 dB");
});
it("zeigt ohne lokale RX-Belege eine ehrliche Leeransicht mit deaktivierten Exporten",()=>{
 const html=renderToStaticMarkup(<LocalRxRadar events={[]} stations={[]}/>);
 expect(html).toContain("Keine passenden lokalen RX-Logs");
 expect(html).toContain('disabled="">Sichtbare Hashgruppen als CSV');
 expect(html).toContain('disabled="">Sichtbare Hashgruppen als JSON');
});
