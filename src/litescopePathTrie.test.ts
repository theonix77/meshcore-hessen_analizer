import {describe,expect,it} from "vitest";
import {buildPathTrie} from "./litescopePathTrie";
const row=(id:string,observer_id:string,path_hashes:string[],exact_frame=false)=>({id,observer_id,path_hashes,exact_frame});
describe("liteScope hash path trie",()=>{
 it("groups shared prefixes while keeping repeated labels in distinct branches",()=>{
  const t=buildPathTrie([row("1","o",["aa","bb"]),row("2","o",["AA","cc"]),row("3","o",["dd","bb"])]);
  expect(t.shown).toBe(3);expect(t.nodes.filter(n=>n.kind==="hash"&&n.label==="AA")).toHaveLength(1);
  expect(t.nodes.filter(n=>n.kind==="hash"&&n.label==="BB")).toHaveLength(2);
  expect(new Set(t.nodes.map(n=>n.id)).size).toBe(t.nodes.length);
  expect(t.edges).toHaveLength(t.nodes.length-1);
 });
 it("keeps exact frames and candidate variants separate and retains all distinct receipt IDs",()=>{
  const t=buildPathTrie([row("1","o",["aa"],true),row("2","o",["aa"]),row("3","o",["aa"]),row("3","o",["aa"])]);
  const leaves=t.nodes.filter(n=>n.kind==="observer");
  expect(leaves).toHaveLength(2);expect(leaves.find(n=>n.exactFrame===false)?.receiptIds).toEqual(["2","3"]);
  expect(t.shown).toBe(3);
 });
 it("does not invent paths for empty or malformed hashes and caps displayed candidates",()=>{
  const t=buildPathTrie([row("1","o",[]),row("2","o",["aa","bbcc"]),row("3","o",["001122"]),row("4","p",["aa"])],1);
  expect(t.invalid).toBe(2);expect(t.omitted).toBe(1);expect(t.shown).toBe(1);
  expect(t.nodes.filter(n=>n.kind==="hash").map(n=>n.label)).toEqual(["001122"]);
 });
});
