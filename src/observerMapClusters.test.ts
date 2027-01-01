import {describe,expect,it} from "vitest";
import {filterObserverMapNodes,groupObserverMapNodes,observerMapPrefixWidth,observerMapRole,type ObserverMapNode} from "./observerMapClusters";
const sample=(id:string,over:Partial<ObserverMapNode>={}):ObserverMapNode=>({id,role:2,latitude:50,longitude:8,observations:1,last_seen:"2027-01-01T10:00:00Z",...over});
describe("verified observer map",()=>{
 it("filters only recorded coordinates and exact stored prefix lengths",()=>{
  const nodes=[sample("a",{prefix:"ab"}),sample("b",{prefix:"ab21",role:1}),sample("c",{prefix:"abcdef",role:4}),sample("d",{prefix:"a"}),sample("invalid",{latitude:91}),sample("missing",{longitude:undefined})];
  expect(filterObserverMapNodes(nodes,"","","").map(n=>n.id)).toEqual(["a","b","c","d"]);
  expect(filterObserverMapNodes(nodes,"1","2","AB").map(n=>n.id)).toEqual(["b"]);
  expect(filterObserverMapNodes(nodes,"","unknown","").map(n=>n.id)).toEqual(["d"]);
  expect(filterObserverMapNodes(nodes,"","","a").map(n=>n.id)).toEqual(["a","b","c"]);
  expect(observerMapPrefixWidth(nodes[2])).toBe("3");
  expect(observerMapRole(sample("x",{role:9})).id).toBe("unknown");
 });
 it("groups close projected points without changing signed locations or merging identities",()=>{
  const nodes=filterObserverMapNodes([sample("z",{longitude:8.1}),sample("a"),sample("d",{longitude:10})],"","","");
  const groups=groupObserverMapNodes(nodes,n=>({x:(n.longitude-8)*100,y:0}));
  expect(groups.map(g=>g.map(n=>n.id))).toEqual([["a","z"],["d"]]);
  expect(groups[0][1].longitude).toBe(8.1);
  expect(groupObserverMapNodes(nodes,n=>({x:(n.longitude-8)*1000,y:0}))).toHaveLength(3);
 });
});
