import {expect,it} from "vitest";
import type {Test} from "./node";
import {diagnosticReport} from "./storage";

it("enthält Route und echte, strukturell validierte Hop-SNR-Werte im lesbaren Testbericht",()=>{
 const test:Test={
   id:"12",at:"2026-10-25T12:00:00Z",route:["ab".repeat(32)],
   status:"Antwort empfangen",firmware:"v1.12.0",source:"Lokaler Companion",
   provenance:"local",hashWidth:1,detail:"PRIVATE_MESSAGE_SECRET",
   reply:{tag:12,auth:0,flags:0,hashes:["ab"],snrs:[-2],lastSnr:1},
 };
 const report=diagnosticReport([test]);
 expect(report).toContain("Route: abababab");
 expect(report).toContain("Hop 1 (ab): -2 dB");
 expect(report).toContain("Empfang am eigenen Node: 1 dB");
 expect(report).not.toContain("PRIVATE_MESSAGE_SECRET");
});
it("verwirft SNR aus bloßer Gerätebestätigung und nicht passender Antwort",()=>{
 const test:Test={
   id:"7",at:"2026-10-25T12:00:00Z",route:["ab".repeat(32)],
   status:"An Gerät übergeben",firmware:"v1.12.0",source:"Lokaler Companion",
   hashWidth:1,detail:"VERTRAULICH",
   reply:{tag:7,auth:0,flags:0,hashes:["ab"],snrs:[-2],lastSnr:1},
 };
 const report=diagnosticReport([test]);
 expect(report).toContain("Keine technisch validierte Trace-Antwort");
 expect(report).not.toContain("Hop 1 (ab): -2 dB");
 expect(report).not.toContain("VERTRAULICH");
});
