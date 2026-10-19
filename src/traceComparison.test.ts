import { expect, it } from "vitest";
import { compareTraces } from "./traceComparison";
import type { Test } from "./node";
const route=["a".repeat(64),"b".repeat(64)];
const sample=(id:string,snrs?:number[],source="Lokaler Companion"): Test=>({
 id,at:"2026-10-19T17:00:00Z",route:[...route],status:snrs?"Antwort empfangen":"Zeitüberschreitung",
 firmware:"v1.12.0",hashWidth:1,source,detail:"synthetischer Test",
 ...(snrs?{reply:{tag:1,auth:0,flags:0,hashes:["aa","bb","aa"],snrs,lastSnr:-7}}:{}),
});
it("vergleicht bestätigte gleiche Routen mit SNR-Differenzen pro Hop",()=>{
 const a=sample("1",[-10,-8,-12]),b=sample("2",[-8,-8,-15]);
 const result=compareTraces(a,b);
 expect(result.comparable).toBe(true);
 expect(result.hops.map(x=>x.delta)).toEqual([2,0,-3]);
 expect(result.lastSnrChange).toBe(0);
 expect(result.sourceWarning).toBe(false);
});
it("verwechselt fehlende Funkantwort nie mit null dB",()=>{
 const result=compareTraces(sample("1",[-4,-5,-6]),sample("2"));
 expect(result.comparable).toBe(false);
 expect(result.hops).toEqual([]);
 expect(result.reason).toContain("keine bestätigte Trace-Antwort");
});
it("lehnt abweichende Reihenfolge, Hashbreite und Antwortpfade ab",()=>{
 const a=sample("1",[-8,-10,-4]),b=sample("2",[-6,-8,-2]);
 b.route.reverse();
 expect(compareTraces(a,b).comparable).toBe(false);
 b.route.reverse();b.hashWidth=2;
 expect(compareTraces(a,b).comparable).toBe(false);
 b.hashWidth=1;b.reply!.hashes[1]="cc";
 expect(compareTraces(a,b).comparable).toBe(false);
});
it("unterscheidet importierte Daten und reale lokale Antwortquellen",()=>{
 expect(compareTraces(sample("1",[-8,-10,-4]),sample("2",[-8,-10,-4],"Lokaler Import (nicht live verifiziert)")).sourceWarning).toBe(true);
});
