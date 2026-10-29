/** Adapted from RikoDEV/litescope frontend/src/utils/packets.ts::deduplicateObs.
 * Upstream f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9, MIT, riko.dev.
 * Full license: third_party/litescope/LICENSE.md */
export type ObserverSignalReceipt={observer_id:string;snr?:number;rssi?:number;received_at:string};
export function strongestReceiptPerObserver<T extends ObserverSignalReceipt>(rows:T[]):T[]{
 const result=new Map<string,T>();
 for(const row of rows){const previous=result.get(row.observer_id);if(!previous){result.set(row.observer_id,row);continue}
  const snr=row.snr??-Infinity,previousSNR=previous.snr??-Infinity,rssi=row.rssi??-Infinity,previousRSSI=previous.rssi??-Infinity;
  if(snr>previousSNR||(snr===previousSNR&&rssi>previousRSSI)||(snr===previousSNR&&rssi===previousRSSI&&row.received_at>previous.received_at))result.set(row.observer_id,row);
 }
 return [...result.values()];
}
