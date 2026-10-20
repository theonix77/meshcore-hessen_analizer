import type { Station } from "./protocol";
import type { Test } from "./node";
import { hasMapLocation,validStationSeen,stationSource } from "./mapFilters";
import { traceEvidence,stationProvenance } from "./provenance";

export function confirmedStationTraces(station:Station,all:Station[],tests:Test[]):Test[]{
 return tests.filter(t=>traceEvidence(t)==="confirmed"&&!!t.reply &&
  t.reply.hashes.some(hash=>{
   const matches=all.filter(s=>s.key.toLowerCase().startsWith(hash.toLowerCase()));
   return matches.length===1 && matches[0].key===station.key;
  }));
}
export function mapStationDetails(station:Station,all:Station[],tests:Test[],now=Date.now()){
 const seen=validStationSeen(station,now);
 const confirmed=confirmedStationTraces(station,all,tests);
 return {
  name:station.name||"Name nicht verfügbar",
  key:station.key||"Kennung unbekannt",
  kind:station.type===2?"Repeater":station.type===1?"Kontakt":"Gerätetyp "+station.type,
  source:stationSource(station),
  provenance:stationProvenance(station),
  lastSeen:seen===null?"Unbekannt oder ungültig (nicht aktuell verifiziert)":new Date(seen).toLocaleString("de-DE"),
  latitude:hasMapLocation(station)?String(station.lat):"Keine Koordinate",
  longitude:hasMapLocation(station)?String(station.lon):"Keine Koordinate",
  evidence:seen===null?"Bekannter Kontakt ohne gültigen Beobachtungszeitpunkt":"Bekannter Kontakt mit gemeldeter letzter Beobachtung – kein Online-Nachweis",
  confirmedCount:confirmed.length,
  traceLabel:confirmed.length?confirmed.length+" passende, lokal bestätigte Trace-Antwort(en) im gespeicherten Verlauf. Nicht aktuell online.":"Kein eindeutig zugeordneter bestätigter Trace",
  ambiguousHashes:tests.some(t=>t.reply?.hashes.some(hash=>
   station.key.toLowerCase().startsWith(hash.toLowerCase()) &&
   all.filter(s=>s.key.toLowerCase().startsWith(hash.toLowerCase())).length>1)),
 };
}
