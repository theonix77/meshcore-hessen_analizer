import {expect,it} from "vitest";
import {traceMapSegmentLabel} from "./traceMapLabels";
import type {Test} from "./node";

const test:Test={
 id:"7",at:"2026-10-25T12:00:00Z",route:["aa".repeat(32),"bb".repeat(32)],
 status:"Antwort empfangen",source:"Lokaler Companion",provenance:"local",
 firmware:"v1.12.0",hashWidth:1,detail:"",
 reply:{tag:7,auth:0,flags:0,hashes:["aa","bb","aa"],snrs:[-1,2,-3],lastSnr:1}
};
it("ordnet bestätigte Hop-SNR den gerichteten historischen Kartenabschnitten zu",()=>{
 expect(traceMapSegmentLabel(test,1)).toContain("Hinweg");
 expect(traceMapSegmentLabel(test,1)).toContain("2 dB");
 expect(traceMapSegmentLabel(test,2)).toContain("Rückweg");
 expect(traceMapSegmentLabel(test,2)).toContain("-3 dB");
 expect(traceMapSegmentLabel(test,2)).toContain("kein aktueller Online-Nachweis");
});
it("behauptet für nicht verfügbare Hopwerte kein gültiges SNR",()=>{
 expect(traceMapSegmentLabel({...test,reply:undefined},2)).toContain("kein gültiger Hop-SNR");
});
