import { expect, it } from "vitest";
import { compareTraces } from "./traceComparison";
import type { Test } from "./node";
const route=["a".repeat(64),"b".repeat(64)];
const sample=(id:string,snrs?:number[],source="Lokaler Companion"): Test=>({
 id,at:"2026-10-19T17:00:00Z",route:[...route],status:snrs?"Antwort empfangen":"Zeitüberschreitung",
 firmware:"v1.12.0",hashWidth:1,source,detail:"synthetischer Test",
 ...(snrs?{reply:{tag:Number(id),auth:0,flags:0,hashes:["aa","bb","aa"],snrs,lastSnr:-7}}:{}),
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

it("SNR-Vergleich weist Geräte-ACK ohne passende Funkantwort und falsche Tags zurück",()=>{
 const a=sample("1",[-10,-8,-9]),b=sample("2",[-9,-7,-8]);
 b.status="An Gerät übergeben";
 expect(compareTraces(a,b).comparable).toBe(false);
 b.status="Antwort empfangen"; b.reply!.tag=1;
 expect(compareTraces(a,b).comparable).toBe(false);
 b.reply!.tag=2;b.reply!.auth=1;
 expect(compareTraces(a,b).comparable).toBe(false);
 b.reply!.auth=0;b.reply!.flags=1;
 expect(compareTraces(a,b).comparable).toBe(false);
});
it("SNR-Vergleich lehnt unvollständigen Rückpfad, SNR-Fehlwerte und ungültige Route ab",()=>{
 const a=sample("1",[-10,-8,-9]),b=sample("2",[-9,-7,-8]);
 b.reply!.hashes=["aa","bb"];
 expect(compareTraces(a,b).comparable).toBe(false);
 b.reply!.hashes=["aa","bb","aa"];b.reply!.snrs=[-9,NaN,-8];
 expect(compareTraces(a,b).comparable).toBe(false);
 b.reply!.snrs=[-9,-7,-8];b.route[1]="nicht-hex";
 expect(compareTraces(a,b).comparable).toBe(false);
});
it("SNR-Vergleich erlaubt formatgültige Importe nur mit Herkunftswarnung",()=>{
 const a=sample("1",[-8,-10,-4]);
 const b=sample("2",[-8,-10,-4],"Lokaler Import (nicht live verifiziert)");
 b.id="archiv-2"; // Ein Import darf eine historische Textkennung tragen.
 expect(compareTraces(a,b)).toMatchObject({comparable:true,sourceWarning:true});
});

it("HOP-07: numerisch identifizierbare importierte Traces prüfen weiterhin den Tag",()=>{
 const imported=sample("17",[-8,-10,-4],"Lokaler Import (nicht live verifiziert)");
 imported.reply!.tag=18;
 expect(compareTraces(imported,imported)).toMatchObject({
  comparable:false,sourceWarning:true
 });
 imported.reply!.tag=17;
 expect(compareTraces(imported,imported)).toMatchObject({
  comparable:true,sourceWarning:true
 });
 // Legacy textual archive IDs are still comparable as explicitly unverified history.
 imported.id="legacy-17";
 expect(compareTraces(imported,imported)).toMatchObject({
  comparable:true,sourceWarning:true
 });
});

it("TRACE: Vergleich verbietet nicht bytekodierbare Zehntel-dB-Werte",()=>{
 const a=sample("31",[-9.25,-10,-4]);
 const b=sample("32",[-9.1,-10,-4]);
 expect(compareTraces(a,b).comparable).toBe(false);
 b.reply!.snrs=[-9.25,-10,-4];b.reply!.lastSnr=-7.1;
 expect(compareTraces(a,b).comparable).toBe(false);
 b.reply!.lastSnr=-7.25;
 expect(compareTraces(a,b).comparable).toBe(true);
});
it("TRACE: doppelte Hinweg-Repeater machen historische SNR-Vergleiche ungültig",()=>{
 const a=sample("41",[-8,-9,-7]),b=sample("42",[-7,-9,-8]);
 a.route=[route[0],route[0]];
 b.route=[route[0],route[0]];
 a.reply!.hashes=["aa","aa","aa"];
 b.reply!.hashes=["aa","aa","aa"];
 expect(compareTraces(a,b).comparable).toBe(false);
});
