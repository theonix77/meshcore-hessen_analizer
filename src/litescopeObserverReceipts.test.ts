import{describe,expect,it}from"vitest";import{strongestReceiptPerObserver}from"./litescopeObserverReceipts";
describe("liteScope observer receipt perspective",()=>{
 it("keeps strongest SNR per observer",()=>{const rows=[{observer_id:"a",snr:1,rssi:-70,received_at:"2026-10-29T10:00:00Z",id:1},{observer_id:"a",snr:4,rssi:-90,received_at:"2026-10-29T10:00:01Z",id:2},{observer_id:"b",snr:2,rssi:-60,received_at:"2026-10-29T10:00:02Z",id:3}];expect(strongestReceiptPerObserver(rows).map(x=>x.id)).toEqual([2,3])});
 it("uses RSSI and time as tie breakers",()=>{const rows=[{observer_id:"a",snr:2,rssi:-80,received_at:"2026-10-29T10:00:00Z",id:1},{observer_id:"a",snr:2,rssi:-70,received_at:"2026-10-29T10:00:01Z",id:2},{observer_id:"a",snr:2,rssi:-70,received_at:"2026-10-29T10:00:02Z",id:3}];expect(strongestReceiptPerObserver(rows)[0]?.id).toBe(3)});
});
