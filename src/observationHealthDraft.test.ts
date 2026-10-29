import {describe,expect,it}from"vitest";
import {healthWindowFromObservation}from"./observationHealthDraft";

const now=Date.parse("2026-10-29T13:00:00.000Z");
const record={id:20,observer_id:"observer-a",packet_fingerprint:"f".repeat(64),
 received_at:"2026-10-29T12:59:30.000Z"};
describe("Gezielter Observer-Empfang als Health-Check-Ausgangspunkt",()=>{
 it("übernimmt nur den vollständigen Hash und ein kleines Empfangszeitfenster",()=>{
  expect(healthWindowFromObservation(record,now)).toEqual({
   id:20,fingerprint:"f".repeat(64),
   startsAt:"2026-10-29T12:58:30.000Z",
   endsAt:"2026-10-29T13:00:30.000Z",
   label:"Observer-Empfang #20",
  });
 });
 it("verweigert unvollständige Fingerprints und alte/zukünftige Beobachtungen",()=>{
  expect(()=>healthWindowFromObservation({...record,packet_fingerprint:"deadbeef"},now)).toThrow();
  expect(()=>healthWindowFromObservation({...record,received_at:"2026-08-01T12:59:30.000Z"},now)).toThrow();
  expect(()=>healthWindowFromObservation({...record,received_at:"2026-10-29T14:59:30.000Z"},now)).toThrow();
 });
});
