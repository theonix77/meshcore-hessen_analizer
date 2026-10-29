import{describe,expect,it}from"vitest";
import{sortObserverNodes}from"./observerNodeSort";

const nodes=[{id:"b",name:"Zulu",role:2,observations:2,observers:1,last_seen:"2026-10-29T10:00:00Z",average_rssi:-90},{id:"a",name:"Alpha",role:1,observations:4,observers:2,last_seen:"2026-10-29T11:00:00Z",average_rssi:-70}];
describe("liteScope-kompatible Node-Sortierung",()=>{
  it("sortiert stabil nach Text und Messwert",()=>{
    expect(sortObserverNodes(nodes,"name","asc").map(x=>x.id)).toEqual(["a","b"]);
    expect(sortObserverNodes(nodes,"observations","desc").map(x=>x.id)).toEqual(["a","b"]);
    expect(sortObserverNodes(nodes,"rssi","asc").map(x=>x.id)).toEqual(["b","a"]);
  });
});
