import type { LocalEvent,Test } from "./node";
import type {Station} from "./protocol";

/** Provenance is an explicit claim about how a local record was obtained,
 * NOT proof that the remote station is currently reachable. */
export type DataProvenance="local"|"imported"|"derived"|"unknown";
export type TraceEvidence="confirmed"|"local-unconfirmed"|"imported"|"unknown";

export function eventProvenance(e:Pick<LocalEvent,"type"|"source"|"provenance">):DataProvenance{
 if(e.type==="Import"||e.provenance==="imported"||e.source==="Lokale Aufzeichnung (nicht live verifiziert)")
  return "imported";
 if(e.provenance==="derived")return "derived";
 if(e.source==="Lokaler Companion"||(e.type==="Advert"&&/^[a-f0-9]{64}$/i.test(e.source)))
  return "local";
 return "unknown";
}
export function traceEvidence(t:Pick<Test,"status"|"source"|"reply"|"provenance">):TraceEvidence{
 if(t.provenance==="imported"||t.source.toLowerCase().includes("import"))return "imported";
 if(t.source!=="Lokaler Companion")return "unknown";
 return t.status==="Antwort empfangen"&&!!t.reply?"confirmed":"local-unconfirmed";
}
export function stationProvenance(s:Pick<Station,"source"|"provenance">):DataProvenance{
 if(s.provenance==="imported")return "imported";
 if(s.source==="Lokaler Kontakt")return "local";
 return "unknown";
}
export const traceEvidenceText:Record<TraceEvidence,string>={
 confirmed:"Passende Trace-Antwort vom lokalen Companion empfangen; keine aktuelle Erreichbarkeitsgarantie",
 "local-unconfirmed":"Lokaler Test ohne nachgewiesene passende Funkantwort",
 imported:"Importierte Aufzeichnung; nicht live verifiziert",
 unknown:"Herkunft des Tests nicht eindeutig belegt"
};
