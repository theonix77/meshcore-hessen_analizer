export type ObserverReceiptStatus={observer_id:string;status:string};
export type ObserverCoverage={observed:number;total:number;pending:number;percent:number|null};

/** Only the expressly selected target set is the denominator, never all of Hessen. */
export function observerHealthCoverage(expected:readonly string[],receipts:readonly ObserverReceiptStatus[]):ObserverCoverage{
 const ids=[...new Set(expected.filter(Boolean))];
 const observed=new Set(receipts.filter(x=>x.status==="beobachtet").map(x=>x.observer_id));
 const pending=new Set(receipts.filter(x=>x.status==="nicht bestimmbar").map(x=>x.observer_id));
 const count=ids.filter(x=>observed.has(x)).length;
 const waiting=ids.filter(x=>!observed.has(x)&&pending.has(x)).length;
 return {observed:count,total:ids.length,pending:waiting,percent:ids.length>0&&waiting===0?Math.round(100*count/ids.length):null};
}
