import {expect,it} from "vitest";
import {diagnoseLocalTrace} from "./traceDiagnosis";
import type {Test} from "./node";

const base:Test={
 id:"12",at:"2026-10-25T12:00:00Z",route:["ab".repeat(32)],
 status:"Vorbereitet",firmware:"v1.12.0",
 source:"Lokaler Companion",provenance:"local",hashWidth:1,detail:""
};
it("markiert ein Geräte-ACK ohne Funknachweis",()=>{
 const out=diagnoseLocalTrace({...base,status:"An Gerät übergeben"});
 expect(out.headline).toContain("Übergabe");
 expect(out.notes.join(" ")).toContain("weder eine Aussendung");
});
it("ordnet bei Timeout keinen einzelnen Repeater als defekt ein",()=>{
 const out=diagnoseLocalTrace({...base,status:"Zeitüberschreitung"});
 expect(out.headline).toContain("Keine passende");
 expect(out.notes.join(" ")).toContain("nicht bestimmen");
});
it("zeigt ausschließlich validierte lokale SNR als bestätigt an",()=>{
 const reply={tag:12,auth:0,flags:0,hashes:["ab"],snrs:[-2],lastSnr:-1};
 expect(diagnoseLocalTrace({...base,status:"Antwort empfangen",reply}).headline).toBe("Trace-Antwort lokal bestätigt");
 expect(diagnoseLocalTrace({...base,status:"Antwort empfangen",reply,provenance:"imported"}).headline).toContain("nicht unabhängig");
 expect(diagnoseLocalTrace({...base,status:"Antwort empfangen",reply:{...reply,tag:13}}).headline).toContain("nicht unabhängig");
});
