import {observerHealthCoverage} from "./observerHealthCoverage";
import type {MHCExportReport} from "./mhcReport";

/** Only manually configured target observers are counted. A matching
 * GroupText received by some other authorized observer is not evidence for a
 * target and must never inflate the test coverage. */
export function mhcCoverage(report:Pick<MHCExportReport,"expected_observers"|"observers"|"status">){
 const receipts=report.observers.map(x=>({
  observer_id:x.observer_id,
  status:x.status==="observed"?"beobachtet":
   x.status==="pending"||x.status==="undetermined"?"nicht bestimmbar":"nicht beobachtet",
 }));
 const result=observerHealthCoverage(report.expected_observers,receipts);
 return {...result,provisional:report.status==="listening",interrupted:report.status==="interrupted",cancelled:report.status==="stopped"};
}
