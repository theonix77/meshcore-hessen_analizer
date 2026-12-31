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
