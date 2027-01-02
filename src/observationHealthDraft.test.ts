import {describe,expect,it}from"vitest";
import {healthWindowFromObservation}from"./observationHealthDraft";

const now=Date.parse("2026-10-29T13:00:00.000Z");
const record={id:"20",observer_id:"observer-a",packet_fingerprint:"f".repeat(64),
 received_at:"2026-10-29T12:59:30.000Z"};
describe("Gezielter Observer-Empfang als Health-Check-Ausgangspunkt",()=>{
 it("übernimmt nur den vollständigen Hash und ein kleines Empfangszeitfenster",()=>{
  expect(healthWindowFromObservation(record,now)).toEqual({
   id:"20",fingerprint:"f".repeat(64),
   startsAt:"2026-10-29T12:58:30.000Z",
   endsAt:"2026-10-29T13:00:30.000Z",
   label:"Observer-Empfang #20",
  });
 });
 it("übernimmt große uint64-Paketbelege ohne JavaScript-Zahlenrundung",()=>{
  const big="9007199254740993";
  expect(healthWindowFromObservation({...record,id:big},now).id).toBe(big);
  expect(healthWindowFromObservation({...record,id:"18446744073709551615"},now).id).toBe("18446744073709551615");
  for(const invalid of ["", "0", "01", "-1", "1.5", "18446744073709551616", "123x"]){
   expect(()=>healthWindowFromObservation({...record,id:invalid},now)).toThrow();
  }
 });
 it("verweigert unvollständige Fingerprints und alte/zukünftige Beobachtungen",()=>{
  expect(()=>healthWindowFromObservation({...record,packet_fingerprint:"deadbeef"},now)).toThrow();
  expect(()=>healthWindowFromObservation({...record,received_at:"2026-08-01T12:59:30.000Z"},now)).toThrow();
  expect(()=>healthWindowFromObservation({...record,received_at:"2026-10-29T14:59:30.000Z"},now)).toThrow();
 });
});
