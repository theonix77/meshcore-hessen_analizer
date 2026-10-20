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

it("erhält DATA-03 Geräteversion, Zeitbasis und Unsicherheit bei lokalem Export/Import",()=>{
 const original=[{id:"meta",at:"2026-10-20T12:00:00Z",route:[],
  status:"Antwort empfangen",firmware:"v1.14.2",protocolVersion:3,
  replyAt:"2026-10-20T12:00:10Z",timeBasis:"browser-send" as const,
  uncertainty:"Uhrzeit aus Browser; Funkübertragung nicht unabhängig bestätigt.",
  detail:"Technischer Test",source:"Lokaler Companion",provenance:"local" as const}];
 const data=exportTests(original);
 expect(data.tests[0].protocolVersion).toBe(3);
 const restored=importTests(JSON.stringify(data));
 expect(restored[0]).toMatchObject({provenance:"imported",protocolVersion:3,
  firmware:"v1.14.2",replyAt:"2026-10-20T12:00:10Z",timeBasis:"browser-send"});
 expect(restored[0].uncertainty).toContain("Browser");
 const legacy=importTests(JSON.stringify({version:1,tests:[{
  id:"old",at:"2026-10-20T12:00:00Z",route:[],status:"Zeitüberschreitung",
  firmware:"Unbekannt",detail:"",source:"alt"}]}));
 expect(legacy[0].protocolVersion).toBeUndefined();
 expect(legacy[0].provenance).toBe("imported");
});
it("weist gefälschte Versions- und Zeitmetadaten beim Import zurück",()=>{
 const base={version:1,tests:[{id:"bad",at:"2026-10-20T12:00:00Z",route:[],
  status:"Abgebrochen",detail:"",firmware:"Unbekannt"}]};
 expect(()=>importTests(JSON.stringify({version:1,tests:[{...base.tests[0],protocolVersion:"v3"}]}))).toThrow();
 expect(()=>importTests(JSON.stringify({version:1,tests:[{...base.tests[0],replyAt:"invalid"}]}))).toThrow();
});
