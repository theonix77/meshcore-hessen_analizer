import { expect,it } from "vitest";
import type {LocalEvent} from "./node";
import {appendPausedObserverEntry,groupReplayEntries,localReplayEntries,observerReplayEntries,replayGroupIndex,type PausedObserverReplay} from "./PacketHistoryReplay";
const base=Date.UTC(2026,0,1);
const event=(id:string,offset:number):LocalEvent=>({
  id,at:new Date(base+offset).toISOString(),type:"Empfang",source:"Lokaler Companion",
  provenance:"local",timeBasis:"browser-receipt",detail:"PRIVATE_MARKER",snr:-4.25,rssi:-92,
  packet:{route:"Flood",hashes:["aa","bb"],scopes:[],type:1,version:1,width:1,payloadBytes:0}
});
it("plays actual recorded times in order and includes simultaneous receipts",()=>{
 const data=[event("last",4000),event("same1",1000),event("first",0),event("same2",1000)];
 const before=JSON.stringify(data);
 const entries=localReplayEntries(data),groups=groupReplayEntries(entries);
 expect(groups.map(g=>[g.time-base,g.entries.length])).toEqual([[0,1],[1000,2],[4000,1]]);
 expect(replayGroupIndex(groups,999)).toBe(0);
 expect(replayGroupIndex(groups,1000)).toBe(1);
 expect(replayGroupIndex(groups,3999)).toBe(1);
 expect(replayGroupIndex(groups,4000)).toBe(2);
 expect(replayGroupIndex(groups,10000)).toBe(2);
 expect(replayGroupIndex([],0)).toBe(-1);
 expect(JSON.stringify(data)).toBe(before);
 expect(JSON.stringify(entries)).not.toContain("PRIVATE_MARKER");
 expect(groups[0].entries[0].hashes).toEqual(["aa","bb"]);
});
it("preserves imported origin and drops invalid time without fabricating a timestamp",()=>{
 const entries=localReplayEntries([{...event("bad",0),at:"invalid"},
 {...event("future",0),at:new Date(Date.now()+3600000).toISOString()},
 {...event("negative",0),at:"1969-12-31T23:59:59Z"},
 {...event("import",100),source:"Lokale Aufzeichnung (nicht live verifiziert)",provenance:"local",timeBasis:"recorded"}]);
 expect(entries).toHaveLength(1);
 expect(entries[0]).toMatchObject({time:base+100,origin:"Import (nicht live verifiziert)",timeBasis:"Aufzeichnungszeit"});
 expect(localReplayEntries(Array.from({length:1001},(_,i)=>event(String(i),i)))).toHaveLength(1000);
});
it("uses central server receipt time and rejects malformed metadata without inferring paths",()=>{
 const row={id:"18446744073709551615",received_at:new Date(base).toISOString(),observer_id:"observer-test",region:"Hessen",
  packet_type:9,route_type:1,hash_size:2,path_hashes:["aabb"],snr:-5,rssi:-90};
 const entries=observerReplayEntries([row,{...row,received_at:"invalid"},
  {...row,id:"18446744073709551616",hash_size:2,path_hashes:["aa"],snr:999,rssi:NaN,route_type:40}]);
 expect(entries).toHaveLength(2);
 expect(entries[0]).toMatchObject({time:base,timeBasis:"Server-Empfangszeit",kind:"TRACE · Zielpfad",route:"Flood",hashes:["aabb"],snr:-5,rssi:-90});
 expect(entries[0].receiptId).toBe("18446744073709551615");
 expect(entries[1].receiptId).toBeUndefined();
 expect(entries[1].hashes).toBeUndefined();
 expect(entries[1].route).toBeUndefined();
 expect(entries[1].snr).toBeUndefined();
 expect(entries[1].rssi).toBeUndefined();
 expect(groupReplayEntries(entries)[0].entries).toHaveLength(2);
});

it("deduplicates paused central deliveries by receipt ID and explicitly marks buffer truncation",()=>{
 let buffer:PausedObserverReplay={entries:[],truncated:false};
 for(let i=1;i<=1001;i++){
   const [entry]=observerReplayEntries([{id:String(i),received_at:new Date(base+i).toISOString(),
     observer_id:"observer-test",region:"HE"}]);
   buffer=appendPausedObserverEntry(buffer,entry);
 }
 expect(buffer.entries).toHaveLength(1000);
 expect(buffer.truncated).toBe(true);
 expect(buffer.entries[0].receiptId).toBe("2");
 expect(appendPausedObserverEntry(buffer,buffer.entries[0])).toBe(buffer);
 expect(appendPausedObserverEntry(buffer,{...buffer.entries[0],receiptId:undefined})).toBe(buffer);
});
