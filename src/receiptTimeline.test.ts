import{describe,expect,it}from"vitest";
import{receiptTimeline}from"./receiptTimeline";

describe("liteScope-Paketausbreitungszeit",()=>{
  it("sortiert Observerempfänge und misst nur gültige Zeitstempel",()=>{
    const out=receiptTimeline([{id:2,observer_id:"b",received_at:"2026-10-29T10:00:01.250Z"},{id:1,observer_id:"a",received_at:"2026-10-29T10:00:00.000Z"},{id:3,observer_id:"x",received_at:"ungültig"}]);
    expect(out.rows.map(x=>[x.observer_id,x.delta_ms])).toEqual([["a",0],["b",1250]]);
    expect(out.spread_ms).toBe(1250);
  });
});
