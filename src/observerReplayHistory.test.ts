import {expect,it,vi} from "vitest";
import {fetchObserverReplayHistory} from "./observerReplayHistory";
const row=(id:string)=>({id,received_at:"2026-01-01T00:00:00Z",observer_id:"fixture",region:"HE",packet_type:9});
it("loads older authorized pages using exact decimal IDs and preserves all filters",async()=>{
 const load=vi.fn().mockResolvedValueOnce({observations:[row("18446744073709551615"),row("9007199254740993")],has_more:true,next_cursor:"9007199254740993"})
 .mockResolvedValueOnce({observations:[row("9007199254740992"),row("1")],has_more:false,next_cursor:""});
 const result=await fetchObserverReplayHistory(load,{hours:"168",region:"HE",min_observers:"2"},new AbortController().signal);
 expect(load.mock.calls[0][0].toString()).toBe("hours=168&region=HE&min_observers=2&limit=200");
 expect(load.mock.calls[1][0].get("before")).toBe("9007199254740993");
 expect(result.entries.map(e=>e.receiptId)).toEqual(["18446744073709551615","9007199254740993","9007199254740992","1"]);
 expect(result.limited).toBe(false);
});
it("stops at five pages and flags the limit instead of silently claiming completeness",async()=>{
 let id=1001;
 const load=vi.fn(async()=>{const observations=Array.from({length:200},()=>row(String(id--)));return {observations,has_more:true,next_cursor:observations[199].id};});
 const result=await fetchObserverReplayHistory(load,{},new AbortController().signal);
 expect(load).toHaveBeenCalledTimes(5);expect(result.entries).toHaveLength(1000);expect(result.limited).toBe(true);
});
it("rejects repeated or malformed receipt cursors and cancels in-flight calls",async()=>{
 const load=vi.fn().mockResolvedValueOnce({observations:[row("3")],has_more:true,next_cursor:"3"})
  .mockResolvedValueOnce({observations:[row("3")],has_more:false,next_cursor:""});
 await expect(fetchObserverReplayHistory(load,{},new AbortController().signal)).rejects.toThrow("Reihenfolge");
 const controller=new AbortController();
 const cancel=vi.fn(async()=>{controller.abort();return {observations:[row("5")],has_more:false,next_cursor:""};});
 await expect(fetchObserverReplayHistory(cancel,{},controller.signal)).rejects.toThrow();
 expect(cancel).toHaveBeenCalledTimes(1);
});

import {absoluteReplayWindow} from "./PacketHistoryReplay";
it("validates an exact UTC interval, rejecting rollover, future and long intervals",()=>{
 const now=Date.parse("2026-12-31T12:00:00Z");
 expect(absoluteReplayWindow("2026-12-30T10:00","2026-12-30T11:00",now)).toEqual({history_from:"2026-12-30T10:00:00.000Z",history_to:"2026-12-30T11:00:00.000Z"});
 for(const [a,b] of [["2026-11-30T10:00","2026-12-30T11:00"],["2026-12-31T11:00","2026-12-31T13:00"],["2026-12-30T12:00","2026-12-30T11:00"],["2026-12-32T01:00","2026-12-31T11:00"],["","2026-12-31T11:00"]]) expect(absoluteReplayWindow(a,b,now)).toBeUndefined();
});
it("keeps the fixed interval on every historical page",async()=>{
 const load=vi.fn().mockResolvedValueOnce({observations:[row("2")],has_more:true,next_cursor:"2"}).mockResolvedValueOnce({observations:[row("1")],has_more:false,next_cursor:""});
 const range={history_from:"2026-01-01T00:00:00.000Z",history_to:"2026-01-01T01:00:00.000Z"};
 await fetchObserverReplayHistory(load,{region:"HE",...range},new AbortController().signal);
 for(const [query] of load.mock.calls){expect(query.get("history_from")).toBe(range.history_from);expect(query.get("history_to")).toBe(range.history_to);expect(query.get("region")).toBe("HE");}
});
