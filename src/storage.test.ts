import { expect, it } from "vitest";
import {csvField,exportTests,importTests} from "./storage";

it("sichert Anführungszeichen und Semikolons ohne neue CSV-Zellen",()=>{
 expect(csvField('Station";=2+2')).toBe('"Station"";=2+2"');
 expect(csvField("Repeater;Nord")).toBe('"Repeater;Nord"');
});
it("kennzeichnet Formelanläufe auch nach Leerraum und Tab als Text",()=>{
 for(const v of ["=2+2","+SUM(1;2)","-1+2","@INDEX(A1)","\t=HYPERLINK(A1)"," \n@A1","＝SUM(1)","＋2+2","－1","＠A1"]){
  expect(csvField(v)).toBe('"' + "'" + v.replaceAll('"','""') + '"');
 }
 expect(csvField("Normaler Name")).toBe('"Normaler Name"');
});

it("markiert selbst lokal exportierte ältere Trace-Daten nach erneutem Import als nicht live verifiziert",()=>{
 const original=[{id:"99",at:"2026-10-20T11:00:00Z",route:["a".repeat(64)],
 status:"Antwort empfangen",firmware:"v1.0.0",detail:"synthetische Antwort",
 source:"Lokaler Companion",provenance:"local" as const}];
 const restored=importTests(JSON.stringify(exportTests(original)));
 expect(restored[0].provenance).toBe("imported");
 expect(restored[0].source).toContain("nicht live verifiziert");
 expect(restored[0].status).toBe("Antwort empfangen");
});
