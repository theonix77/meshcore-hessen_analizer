import {selectVerifiedLocalRepeater} from "./verifiedLocalRepeater";
import {describe,expect,it} from "vitest";
import {verifiedAdvertStations} from "./verifiedAdvertStations";
import {buildLiteScopeHashMatrix} from "./litescopeHashMatrix";

describe("Hashmatrix: raw local public keys versus observer pseudonyms",()=>{
 const alpha="ab"+"10".repeat(31), beta="ab"+"21".repeat(31);
 it("never passes a SHA-256 Observer ID off as an Ed25519 public key",()=>{
  expect(verifiedAdvertStations([
   {id:alpha,role:2,name:"Only pseudonym"},
   {id:beta,role:2,name:"Another pseudonym"},
  ])).toEqual([]);
 });
 it("retains liteScope prefix collisions for fully known local public keys",()=>{
  const local=[{key:alpha,name:"Repeater A",type:2},{key:beta,name:"Repeater B",type:2}];
  const short=buildLiteScopeHashMatrix(local,1);
  expect(short.routingNodes).toBe(2);
  expect(short.cells.find(x=>x.hex==="AB")).toMatchObject({state:"collision",collisionCount:1});
  expect(buildLiteScopeHashMatrix(local,2).cells.find(x=>x.hex==="AB")).toMatchObject({state:"taken",collisionCount:0});
 });
});

describe("HopRadar: manual route selection stays bound to real local keys",()=>{
 it("only accepts an exactly matching full local key with repeater role",()=>{
  const advert="ab"+"10".repeat(31), samePrefix="ab"+"11".repeat(31);
  const contacts=[{key:advert.toUpperCase(),name:"Repeater",type:2},{key:samePrefix,name:"Chat",type:1}];
  expect(selectVerifiedLocalRepeater(contacts,advert)?.name).toBe("Repeater");
  expect(selectVerifiedLocalRepeater(contacts,"ab")).toBeUndefined();
  expect(selectVerifiedLocalRepeater(contacts,"ab"+"12".repeat(31))).toBeUndefined();
  expect(selectVerifiedLocalRepeater([{key:advert,name:"Chat",type:1}],advert)).toBeUndefined();
 });
});
