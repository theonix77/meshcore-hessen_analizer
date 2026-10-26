import {expect,it} from "vitest";
import {filterRoutingRecords,filterRoutingRepeaterCandidates,routingHashValues,routingScopeValues,type RoutingRecord} from "./routingFilters";
import {packet} from "./protocol";

const event = {id:"test",at:"2026-10-25T12:00:00Z",type:"Empfang",source:"Lokaler Companion",detail:"Protokollmetadaten"} as const;
const records:RoutingRecord[] = [
  {event:{...event,id:"a"},packet:packet(new Uint8Array([16, 0x34, 0x12, 0, 0, 0x01, 0xaa, 1]))},
  {event:{...event,id:"b"},packet:packet(new Uint8Array([16, 0x35, 0x12, 0, 0, 0x01, 0xbb, 1]))},
  {event:{...event,id:"c"},packet:packet(new Uint8Array([17, 0x01, 0xaa, 1]))},
];
it("listet nur vorhandene Scope-Codes und Pfad-Hashes",()=>{
  expect(routingScopeValues(records)).toEqual([0x1234,0x1235]);
  expect(routingHashValues(records)).toEqual(["aa","bb"]);
});
it("filtert Scope, auch null, und Pakethash gemeinsam, ohne Direct-Pakete als scoped auszugeben",()=>{
  expect(filterRoutingRecords(records,"4660","").map(r=>r.event.id)).toEqual(["a"]);
  expect(filterRoutingRecords(records,"","aa").map(r=>r.event.id)).toEqual(["a","c"]);
  expect(filterRoutingRecords(records,"4660","bb")).toEqual([]);
  expect(filterRoutingRecords(records,"","")).toHaveLength(3);
});

it("verknüpft einen bekannten Repeater nur als unsicheren Hashpräfix-Kandidaten mit Paketen",()=>{
 const samePrefix="aa"+"bb".repeat(31);
 expect(filterRoutingRepeaterCandidates(records,samePrefix).map(r=>r.event.id)).toEqual(["a","c"]);
 expect(filterRoutingRepeaterCandidates(records,"bb".repeat(32)).map(r=>r.event.id)).toEqual(["b"]);
 expect(filterRoutingRepeaterCandidates(records,"ungültig")).toEqual([]);
 expect(filterRoutingRepeaterCandidates(records,"")).toHaveLength(3);
});
