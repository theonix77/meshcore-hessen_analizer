import {describe,expect,it} from "vitest";
import {reportedRfComparison,type RFStatus} from "./reportedRfComparison";
const row:RFStatus={observer_id:"A",region:"HE",broker_source:"source",reported_at:"2026-01-01T10:01:00Z",interval_start:"2026-01-01T10:00:00Z",interval_seconds:60,tx_delta_seconds:6,profile:{frequency_mhz:869.618,bandwidth_khz:62.5,sf:8,cr:8}};
describe("reported RF geography",()=>{
 it("joins only unique and valid reported intervals",()=>{
  const got=reportedRfComparison([row,{...row,observer_id:"B",profile:{...row.profile,sf:9}}]);
  expect(got.excluded).toBe(0);expect(got.rows[0].tx_percent).toBe(10);expect(got.rows[1].preset).toBe("869.618/62.5/9/8");
 });
 it("rejects ambiguous sources and missing or impossible intervals",()=>{
  const got=reportedRfComparison([row,{...row,broker_source:"other"},{...row,observer_id:"B",interval_start:undefined},{...row,observer_id:"C",tx_delta_seconds:61}]);
  expect(got.rows).toEqual([]);expect(got.excluded).toBe(4);
 });
});
