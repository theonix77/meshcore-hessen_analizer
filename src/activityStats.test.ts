import {expect,it} from "vitest";
import {activityStats,traceCounts} from "./activityStats";
import type {LocalEvent,Test} from "./node";
const now=Date.parse("2026-10-20T12:00:00Z");
const event=(type:string,provenance:LocalEvent["provenance"],snr?:number,at="2026-10-20T11:45:00Z"):LocalEvent=>({
 id:type+String(snr),at,type,source:provenance==="local"?"Lokaler Companion":"Archiv",
 provenance,detail:"synthetisch",...(snr!==undefined?{snr}:{})
});
it("zeichnet nur lokale Funkereignisse, nicht Importe, abgeleitete oder Statusmeldungen",()=>{
 const result=activityStats([
  event("Empfang","local",0),event("Advert","local",-8),
  event("Verbindung","local"),event("Trace","local"),event("Import","imported",-31),
  event("Empfang","unknown",18),event("Empfang","derived",-2),
  event("Empfang","local",23,"2026-10-20T08:00:00Z")
 ],now);
 expect(result.localCount).toBe(3);
 expect(result.bins.reduce((a,b)=>a+b,0)).toBe(3);
 expect(result.importedCount).toBe(1);
 expect(result.unknownCount).toBe(1);
 expect(result.derivedCount).toBe(1);
 expect(result.minSnr).toBe(-8);
 expect(result.maxSnr).toBe(0);
 expect(result.signalCount).toBe(2);
 expect(result.missingSignals).toBe(1);
});
it("lässt Dateiimporte trotz aktuellem Zeitstempel nie wie Live-Funk aussehen",()=>{
 const result=activityStats([event("Import","imported",-15)],now);
 expect(result.bins).toEqual(Array(12).fill(0));
 expect(result.localCount).toBe(0);
 expect(result.importedCount).toBe(1);
 expect(result.minSnr).toBeUndefined();
});
it("zählt importierte Antworten und Geräte-ACK nicht als lokal bestätigte Traces",()=>{
 const sample=(source:string,status:string,provenance?:Test["provenance"],reply=true):Test=>({
  id:"12",at:new Date(now).toISOString(),route:[],status,firmware:"unbekannt",source,
  detail:"",provenance,...(reply?{reply:{tag:12,auth:0,flags:0,hashes:[],snrs:[],lastSnr:-9}}:{})
 });
 expect(traceCounts([
  sample("Lokaler Companion","Antwort empfangen","local"),
  sample("Lokaler Import (nicht live verifiziert)","Antwort empfangen","imported"),
  sample("Lokaler Companion","An Gerät übergeben","local"),
  sample("Unklare Quelle","Antwort empfangen","unknown")
 ])).toEqual({confirmed:1,imported:1,unconfirmed:1,unknown:1});
});
