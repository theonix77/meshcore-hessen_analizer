import {describe,expect,it} from "vitest";
import {observerHealthCoverage} from "./observerHealthCoverage";

describe("Health-Check mit manuell gewählten aktiven Zielen",()=>{
 it("zählt nur tatsächlich ausgewählte Observer, nicht alle aktiven",()=>{
  const targets=["observer-B","observer-C"];
  const received=[{observer_id:"observer-A",status:"beobachtet"},{observer_id:"observer-B",status:"beobachtet"},{observer_id:"observer-C",status:"nicht beobachtet"}];
  expect(observerHealthCoverage(targets,received)).toEqual({observed:1,total:2,pending:0,percent:50});
 });
});
