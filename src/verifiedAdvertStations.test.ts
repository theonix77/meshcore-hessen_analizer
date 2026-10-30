import {selectVerifiedLocalRepeater} from "./verifiedLocalRepeater";
import {describe,expect,it} from "vitest";
import {verifiedAdvertStations} from "./verifiedAdvertStations";
import {buildLiteScopeHashMatrix} from "./litescopeHashMatrix";
describe("liteScope: geschützte Ed25519-ADVERTs in dieselbe Hashmatrix integrieren",()=>{
 const alpha="ab"+"10".repeat(31),beta="ab"+"21".repeat(31);
 it("verwendet nur vollständige, eindeutige Node-IDs, niemals unbestätigte Hashfragmente",()=>{
  const converted=verifiedAdvertStations([
   {id:alpha,role:2,name:"Repeater A"},{id:beta,role:2,name:"Repeater B"},
   {id:alpha.toUpperCase(),role:2,name:"Duplikat"},
   {id:"ab",role:2,name:"Unverifizierter Präfix"},
  ]);
  expect(converted).toHaveLength(2);
  const short=buildLiteScopeHashMatrix(converted,1);
  expect(short.routingNodes).toBe(2);
  expect(short.cells.find(x=>x.hex==="AB")).toMatchObject({state:"collision",collisionCount:1});
  const wide=buildLiteScopeHashMatrix(converted,2);
  expect(wide.cells.find(x=>x.hex==="AB")).toMatchObject({state:"taken",collisionCount:0});
 });
 it("ordnet signierten ADVERT-Rollen korrekt zu, ohne Nachbar- oder Funkstrecken zu berechnen",()=>{
  const items=verifiedAdvertStations([{id:alpha,role:1,name:"Chat"},{id:beta,role:2,name:"Repeater"}]);
  expect(items.map(x=>x.type)).toEqual([1,2]);
  expect(buildLiteScopeHashMatrix(items,1).collisions).toBe(0);
 });
});

describe("Observer-Repeater -> lokaler HopRadar-Routenplaner",()=>{
 it("akzeptiert ausschließlich identische vollständige Ed25519-IDs und lokale Repeaterrolle",()=>{
  const advert="ab"+"10".repeat(31);
  const samePrefix="ab"+"11".repeat(31);
  const contacts=[
   {key:advert.toUpperCase(),name:"Repeater",type:2},
   {key:samePrefix,name:"Kollision",type:1},
  ];
  expect(selectVerifiedLocalRepeater(contacts,advert)?.name).toBe("Repeater");
  expect(selectVerifiedLocalRepeater(contacts,"ab")).toBeUndefined();
  expect(selectVerifiedLocalRepeater(contacts,"ab"+"12".repeat(31))).toBeUndefined();
  expect(selectVerifiedLocalRepeater([{key:advert,name:"Chat",type:1}],advert)).toBeUndefined();
 });
});
