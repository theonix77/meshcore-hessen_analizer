export type TimedObserverReceipt={observer_id:string;status:string;first_seen?:string;last_seen?:string};
export type TimedHealthReceipt<T>={receipt:T;offsetMs:number|null};

/** Comparing database reception times is evidence of timing differences,
 * not proof of radio propagation delay or hop-to-hop latency. */
export function timedHealthReceipts<T extends TimedObserverReceipt>(receipts:readonly T[]):TimedHealthReceipt<T>[]{
 const validTimes=receipts.filter(x=>x.status==="beobachtet"&&x.first_seen)
  .map(x=>Date.parse(x.first_seen as string)).filter(Number.isFinite);
 const baseline=validTimes.length?Math.min(...validTimes):null;
 return receipts.map(receipt=>{
  const stamp=receipt.status==="beobachtet"&&receipt.first_seen?Date.parse(receipt.first_seen):NaN;
  return {receipt,offsetMs:baseline!==null&&Number.isFinite(stamp)?Math.max(0,Math.round(stamp-baseline)):null};
 }).sort((a,b)=>{
  if(a.offsetMs===null)return b.offsetMs===null?a.receipt.observer_id.localeCompare(b.receipt.observer_id):1;
  if(b.offsetMs===null)return -1;
  return a.offsetMs-b.offsetMs||a.receipt.observer_id.localeCompare(b.receipt.observer_id);
 });
}
