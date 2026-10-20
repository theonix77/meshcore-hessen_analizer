import { expect, it } from "vitest";
import { csvField } from "./storage";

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
