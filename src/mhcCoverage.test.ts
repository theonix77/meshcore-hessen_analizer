import {describe,expect,it} from "vitest";
import {mhcCoverage} from "./mhcCoverage";

describe("MHC: echte Ziel-Observer statt bloßer MQTT-Treffer zählen",()=>{
 it("zählt nur eindeutig ausgewählte Ziel-Observer",()=>{
  const score=mhcCoverage({
   status:"finished",expected_observers:["HE-A","HE-B","HE-A"],
   observers:[
    {observer_id:"HE-A",status:"observed",receipts:33},
    {observer_id:"HE-B",status:"not_observed",receipts:0},
    {observer_id:"RP-X",status:"observed",receipts:100},
   ],
  });
  expect(score).toMatchObject({total:2,observed:1,pending:0,percent:50,provisional:false});
 });
 it("erklärt manuell abgebrochene Zielgruppen nicht zu abgeschlossenen Negativmessungen",()=>{
  expect(mhcCoverage({status:"stopped",expected_observers:["HE-A"],
    observers:[{observer_id:"HE-A",status:"undetermined",receipts:0}]}))
   .toMatchObject({pending:1,percent:null,cancelled:true});
 });
 it("erklärt offene/unterbrochene Zielgruppen nicht zu bestätigten Fehltests",()=>{
  expect(mhcCoverage({
   status:"listening",expected_observers:["HE-A","HE-B"],
   observers:[{observer_id:"HE-A",status:"observed",receipts:1},{observer_id:"HE-B",status:"pending",receipts:0}],
  })).toMatchObject({observed:1,pending:1,percent:null,provisional:true});
  expect(mhcCoverage({
   status:"interrupted",expected_observers:["HE-A"],
   observers:[{observer_id:"HE-A",status:"undetermined",receipts:0}],
  })).toMatchObject({pending:1,percent:null,interrupted:true});
 });
});
