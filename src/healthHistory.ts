import {csvField} from "./storage";
import {observerHealthCoverage,type ObserverReceiptStatus} from "./observerHealthCoverage";

/** Target groups are selected per check; raw number of MQTT receipts is NOT a coverage score. */
export type HealthHistoryItem={
 id:string;
 label:string;
 starts_at:string;
 ends_at:string;
 expected_observers:string[];
 observers:(ObserverReceiptStatus & {receipts:number})[];
 status:string;
 match_mode?:"frame"|"content";
};
export type HealthHistoryScore={
 id:string;
 label:string;
 startsAt:string;
 endsAt:string;
 observed:number;
 targets:number;
 pending:number;
 percent:number|null;
 receipts:number;
 scope:"explicit-targets"|"no-targets";
 matchMode:"frame"|"content";
};

/** Stable results, independent of the UI and prior observer selections. */
export function scoreHealthHistory(items:readonly HealthHistoryItem[]):HealthHistoryScore[]{
 return items.map(item=>{
  const coverage=observerHealthCoverage(item.expected_observers,item.observers);
  return {
   id:item.id,label:item.label,startsAt:item.starts_at,endsAt:item.ends_at,
   observed:coverage.observed,targets:coverage.total,pending:coverage.pending,
   percent:coverage.percent,receipts:item.observers.reduce((sum,x)=>sum+Math.max(0,x.receipts),0),
   scope:coverage.total>0?"explicit-targets" as const:"no-targets" as const,
   matchMode:item.match_mode==="content"?"content" as const:"frame" as const,
  };
 });
}

/** Export only aggregate/explicit test metadata; never include MQTT topics, raw packets or credentials. */
export function healthHistoryCsv(items:readonly HealthHistoryItem[]):string{
 const header="test_id;label;starts_at;ends_at;target_observers;receiving_targets;pending_targets;coverage_percent;receipt_count;scope;match_mode";
 return [header,...scoreHealthHistory(items).map(item=>[
  item.id,item.label,item.startsAt,item.endsAt,String(item.targets),String(item.observed),
  String(item.pending),item.percent===null?"":String(item.percent),
  String(item.receipts),item.scope,item.matchMode,
 ].map(csvField).join(";"))].join("\r\n");
}
