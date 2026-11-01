import{describe,expect,it}from"vitest";
import{receiptTimeline}from"./receiptTimeline";

describe("liteScope-Paketausbreitungszeit",()=>{
  it("sortiert Observerempfänge und misst nur gültige Zeitstempel",()=>{
    const out=receiptTimeline([{id:"2",observer_id:"b",received_at:"2026-10-29T10:00:01.250Z"},{id:"1",observer_id:"a",received_at:"2026-10-29T10:00:00.000Z"},{id:"3",observer_id:"x",received_at:"ungültig"}]);
    expect(out.rows.map(x=>[x.observer_id,x.delta_ms])).toEqual([["a",0],["b",1250]]);
    expect(out.spread_ms).toBe(1250);
  });
 it("ordnet BIGINT-Belegnummern beim selben Zeitstempel ohne Rundung",()=>{
  const at="2026-11-01T15:00:00.000Z";
  const ids=["9007199254740994","9007199254740993","18446744073709551615"];
  const result=receiptTimeline(ids.map(id=>({id,observer_id:"HE-A",received_at:at})));
  expect(result.rows.map(row=>row.id)).toEqual([
   "9007199254740993","9007199254740994","18446744073709551615"
  ]);
  expect(result.spread_ms).toBe(0);
 });

});
