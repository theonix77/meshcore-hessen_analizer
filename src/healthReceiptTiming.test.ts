import {describe,expect,it} from "vitest";
import {timedHealthReceipts} from "./healthReceiptTiming";

describe("Health-Check-Empfangszeitfolge",()=>{
 it("ordnet echte Observer-Empfangszeiten und behält fehlende am Ende",()=>{
  const rows=timedHealthReceipts([
   {observer_id:"B",status:"beobachtet",first_seen:"2026-10-29T10:00:01.250Z"},
   {observer_id:"missing",status:"nicht beobachtet"},
   {observer_id:"A",status:"beobachtet",first_seen:"2026-10-29T10:00:01.000Z"},
  ]);
  expect(rows.map(x=>x.receipt.observer_id)).toEqual(["A","B","missing"]);
  expect(rows.map(x=>x.offsetMs)).toEqual([0,250,null]);
 });
 it("erfindet keinen Offset bei fehlerhaften oder fehlenden Zeitwerten",()=>{
  const rows=timedHealthReceipts([{observer_id:"X",status:"beobachtet",first_seen:"invalid"}]);
  expect(rows[0].offsetMs).toBeNull();
 });
});
