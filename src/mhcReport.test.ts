import {describe,expect,it} from "vitest";
import {mhcReportCSV} from "./mhcReport";

describe("Autorisierter MHC-CSV-Export",()=>{
 it("exportiert nur echte Receiver- und Pfadevidenz mit Formelschutz",()=>{
  const text=mhcReportCSV({
   id:"public-test-id",label:'=HYPERLINK("https://invalid")',
   starts_at:"2026-10-29T13:00:00Z",ends_at:"2026-10-29T13:10:00Z",
   status:"finished",receipts:3,expected_observers:["A","B"],
   observers:[
    {observer_id:"A",receipts:3,status:"observed",average_rssi:-97.5,average_snr:6},
    {observer_id:"B",receipts:0,status:"not_observed"},
   ],
   paths:[{path:["aa","bb"],receipts:2,observers:2}],
   scopes:[{observer_id:"A",receipts:2,state:"ambiguous",names:["#HE","#he"]}],scopes_truncated:false,
  });
  expect(text).toContain('"\'=HYPERLINK(""https://invalid"")"');
  expect(text).toContain("aa → bb");
  expect(text).toContain("#HE, #he");
  expect(text).toContain("16-Bit-Abgleich");
  expect(text).toContain("kein gesicherter Funkweg");
  expect(text).not.toContain("channel_secret");
  expect(text).not.toContain("decrypted_text");
  expect(text).not.toContain("test_channel_secret");
 });
 it("exportiert eine Sitzung ohne Treffer ohne erfundene Empfänger",()=>{
  const text=mhcReportCSV({
   id:"x",label:"Unbeobachtet",starts_at:"",ends_at:"",status:"interrupted",
   receipts:0,expected_observers:["A"],observers:[{observer_id:"A",status:"undetermined",receipts:0}],paths:[],
  });
  expect(text).toContain('"undetermined"');
  expect(text).not.toContain("observed;");
 });
});
