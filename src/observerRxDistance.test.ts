import {describe,expect,it}from "vitest";
import{observerRxDistance}from "./observerRxDistance";
const origin={observer_id:"A",lat:50,lon:8,source:"Test",verified_on:"2026-01-01"};
const base={id:"a".repeat(64),latitude:50,longitude:8,role:2,observations:3,first_seen:"2026-01-01T10:00:00Z",last_seen:"2026-01-01T12:00:00Z"};
describe("geographic reception evidence",()=>{
 it("sorts and filters actual coordinates without exporting origin/point coordinates",()=>{
  const rows=observerRxDistance(origin,[{...base,latitude:50.1},{...base,id:"b".repeat(64)},{...base,latitude:55},{...base,latitude:95}],30);
  expect(rows).toHaveLength(2);expect(rows[0].distance_km).toBe(0);expect(rows[1].distance_km).toBeCloseTo(11.12,1);expect(rows[0]).not.toHaveProperty("latitude");
 });
 it("rejects invalid time and unknown identity",()=>{
  expect(observerRxDistance(origin,[{...base,id:"bad"},{...base,last_seen:"invalid"}],50)).toEqual([]);
 });
});
