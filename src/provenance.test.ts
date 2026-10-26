import {expect,it} from "vitest";
import {eventProvenance,traceEvidence,stationProvenance} from "./provenance";
import type {LocalEvent,Test} from "./node";
import type {Station} from "./protocol";
const e=(source:string,type="Empfang",provenance?:LocalEvent["provenance"])=>({source,type,provenance});
it("unterscheidet Liveereignis, alte Importe, unbekannte Kennungen und abgeleitete Daten",()=>{
 expect(eventProvenance(e("Lokaler Companion"))).toBe("local");
 expect(eventProvenance(e("Lokaler Companion","Import"))).toBe("imported");
 expect(eventProvenance(e("Lokaler Companion","Empfang","imported"))).toBe("imported");
 expect(eventProvenance(e("a".repeat(64),"Advert"))).toBe("local");
 expect(eventProvenance(e("unbekannte Herkunft"))).toBe("unknown");
 expect(eventProvenance(e("nicht belegt","Filterauswertung","derived"))).toBe("derived");
});
it("zählt kein ACK und keine alte Datei als bestätigte Funkantwort",()=>{
 const base={status:"An Gerät übergeben",source:"Lokaler Companion",reply:undefined} as Pick<Test,"status"|"source"|"reply"|"provenance">;
 expect(traceEvidence(base)).toBe("local-unconfirmed");
 const reply={tag:1,auth:0,flags:0,hashes:["aabb"],snrs:[-5],lastSnr:-6};
 expect(traceEvidence({...base,status:"Antwort empfangen",reply})).toBe("confirmed");
 expect(traceEvidence({...base,status:"Antwort empfangen",reply,provenance:"imported"})).toBe("imported");
 expect(traceEvidence({...base,status:"Zeitüberschreitung",reply})).toBe("local-unconfirmed");
});
it("lokaler Kontakt ist nicht automatisch eine nachgewiesene Funkverbindung",()=>{
 const s=(source:string,provenance?:Station["provenance"])=>({source,provenance});
 expect(stationProvenance(s("Lokaler Kontakt"))).toBe("local");
 expect(stationProvenance(s("Lokaler Kontakt","imported"))).toBe("imported");
 expect(stationProvenance(s("fremde Datenbank"))).toBe("unknown");
});
