import {describe,expect,it} from "vitest";
import {observerHealthCoverage} from "./observerHealthCoverage";

describe("Health-Check-Zielgruppenquote",()=>{
 it("berechnet nur explizit gewählte Observer und zählt doppelte IDs nicht",()=>{
  expect(observerHealthCoverage(["A","A","B"],[
   {observer_id:"A",status:"beobachtet"},{observer_id:"C",status:"beobachtet"},
   {observer_id:"B",status:"nicht beobachtet"},
  ])).toEqual({observed:1,total:2,pending:0,percent:50});
 });
 it("zeigt während noch offener Testfenster keinen voreiligen Prozentsatz",()=>{
  expect(observerHealthCoverage(["A","B"],[
   {observer_id:"A",status:"beobachtet"},{observer_id:"B",status:"nicht bestimmbar"},
  ])).toEqual({observed:1,total:2,pending:1,percent:null});
 });
 it("erfindet ohne Zielobserver keine Netzabdeckung",()=>{
  expect(observerHealthCoverage([],[
   {observer_id:"A",status:"beobachtet"},
  ])).toEqual({observed:0,total:0,pending:0,percent:null});
 });
});
