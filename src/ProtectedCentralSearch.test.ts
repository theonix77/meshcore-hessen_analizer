import {describe,expect,it} from "vitest";
import {validateCentralSearchPage,validateDirectorySearchPage} from "./ProtectedCentralSearch";
const base={id:"9007199254740999",observer_id:"HE-Observer",region:"HE",received_at:"2026-12-28T12:00:00Z",packet_fingerprint:"0123456789abcdef"};
const one=(row:unknown)=>({observations:[row],has_more:false,next_cursor:""});
describe("Geschützte zentrale Schnellsuche",()=>{
 it("behält exakte 64-bit Empfangs-IDs und verifizierte SHA-256-Pseudonyme",()=>{
  const id="a".repeat(64);
  const p=validateCentralSearchPage(one({...base,advert_verified:true,advert_search_node_id:id,advert_name:"Test Node"}));
  expect(p.observations[0]).toMatchObject({id:base.id,advert_search_node_id:id,advert_name:"Test Node"});
 });
 it("verwirft unbestätigte bzw. gekürzte Node-Ziele sowie nicht benötigte Rohdaten",()=>{
  const p=validateCentralSearchPage(one({...base,advert_verified:false,advert_search_node_id:"a".repeat(64),advert_name:"unverified",private_message:"secret"}));
  expect(p.observations[0]).toEqual(base);
  expect(validateCentralSearchPage(one({...base,advert_verified:true,advert_search_node_id:"ab"})).observations[0]).toEqual(base);
 });
 it("verwirft unvollständige Antworten, Überläufe, ungeordnete IDs und inkonsistente Cursor",()=>{
  expect(()=>validateCentralSearchPage(one({...base,id:"18446744073709551616"}))).toThrow();
  expect(()=>validateCentralSearchPage(one({...base,received_at:"invalid"}))).toThrow();
  expect(()=>validateCentralSearchPage({observations:[base,base],has_more:false,next_cursor:""})).toThrow();
  expect(()=>validateCentralSearchPage(one(base),base.id)).toThrow();
  expect(()=>validateCentralSearchPage({observations:[base],has_more:true,next_cursor:base.id})).toThrow();
 });
});

describe("Zentrale Verzeichnissuche",()=>{
 const hit={id:"a".repeat(64),name:"Testnode",region:"HE",last_seen:"2026-12-28T12:00:00Z",matching_receipts:2};
 const response=(hits:unknown[])=>({kind:"node",hits,truncated:false});
 it("behält genau eine vollständige pseudonymisierte Identität und entfernt fremde Felder",()=>{
  expect(validateDirectorySearchPage(response([{...hit,private_message:"secret"}]),"node").hits).toEqual([hit]);
 });
 it("verwirft verkürzte und doppelte Identitäten, falsche Kategorien und unechte Cursorgrenzen",()=>{
  expect(()=>validateDirectorySearchPage(response([{...hit,id:"ab"}]),"node")).toThrow();
  expect(()=>validateDirectorySearchPage(response([hit,hit]),"node")).toThrow();
  expect(()=>validateDirectorySearchPage(response([hit]),"observer")).toThrow();
  expect(()=>validateDirectorySearchPage({...response([hit]),truncated:true},"node")).toThrow();
 });
 it("entfernt Namen aus dem Observer-Verzeichnis",()=>{
  const result=validateDirectorySearchPage({kind:"observer",hits:[{...hit,id:"HE-Observer"}],truncated:false},"observer");
  expect(result.hits[0].name).toBeUndefined();
 });
});
