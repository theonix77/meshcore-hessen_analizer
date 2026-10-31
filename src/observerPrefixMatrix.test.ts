import {describe,expect,it} from "vitest";
import {observedPrefixGroups} from "./ObserverPrefixMatrix";
import {observedLocalRepeaterMatches} from "./observedLocalRepeaterHash";

describe("Observer ADVERT prefixes are NOT SHA-256 pseudonym prefixes",()=>{
 const one="11".repeat(32),two="22".repeat(32),three="33".repeat(32);
 const nodes=[
  {id:one,prefix:"aabbcc",role:2,name:"Repeater A"},
  {id:two,prefix:"aabbdd",role:2,name:"Repeater B"},
  {id:three,prefix:"cc",role:1,name:"Chat"},
 ];
 it("groups actual public prefixes, never the pseudonymous node ID",()=>{
  const oneByte=observedPrefixGroups(nodes,1);
  expect(oneByte.groups.find(g=>g.prefix==="aa")).toMatchObject({repeaters:2});
  expect(oneByte.collisionGroups).toBe(1);
  expect(oneByte.groups.some(g=>g.prefix==="11")).toBe(false);
  const twoBytes=observedPrefixGroups(nodes,2);
  expect(twoBytes.groups.find(g=>g.prefix==="aabb")?.repeaters).toBe(2);
  const threeBytes=observedPrefixGroups(nodes,3);
  expect(threeBytes.groups.find(g=>g.prefix==="aabbcc")?.repeaters).toBe(1);
  expect(threeBytes.unavailable).toBe(1);
 });
 it("does not infer missing 2- or 3-byte prefixes",()=>{
  const groups=observedPrefixGroups([{id:one,prefix:"aa",role:2}],3);
  expect(groups.groups).toEqual([]);
  expect(groups.unavailable).toBe(1);
 });
 it("does not silently drop a legitimate local repeater beyond 500 contacts",async()=>{
  const keys=Array.from({length:501},(_,i)=>i.toString(16).padStart(64,"0"));
  const matches=await observedLocalRepeaterMatches(keys,async key=>key);
  expect(matches.size).toBe(501);
  expect(matches.get(keys[500]!)).toBe(keys[500]);
 });
 it("offers a local repeater only by cryptographic pseudonym matching",async()=>{
  const a="ab".repeat(32),b="cd".repeat(32);
  const hash=async(key:string)=>key===a?one:two;
  const matched=await observedLocalRepeaterMatches([a,b],hash);
  expect(matched.get(one)).toBe(a);
  expect(matched.get(two)).toBe(b);
  expect(matched.has(a)).toBe(false);
  const collisions=await observedLocalRepeaterMatches([a,b],async()=>one);
  expect(collisions.size).toBe(0);
  expect((await observedLocalRepeaterMatches(["aa"],hash)).size).toBe(0);
 });
});
