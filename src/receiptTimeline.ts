import {compareDecimalReceiptIds} from "./decimalReceiptId";

export type TimedReceipt={id:string;observer_id:string;received_at:string;rssi?:number;snr?:number};
export type ReceiptTimelineRow=TimedReceipt&{delta_ms:number};
export function receiptTimeline(receipts:TimedReceipt[]){
 const valid=receipts.map(item=>({item,time:Date.parse(item.received_at)}))
  .filter(x=>Number.isFinite(x.time))
  .sort((a,b)=>a.time-b.time||compareDecimalReceiptIds(a.item.id,b.item.id));
 if(!valid.length)return{rows:[] as ReceiptTimelineRow[],spread_ms:0};
 const start=valid[0].time,end=valid[valid.length-1].time;
 return{rows:valid.map(x=>({...x.item,delta_ms:x.time-start})),spread_ms:Math.max(0,end-start)};
}
