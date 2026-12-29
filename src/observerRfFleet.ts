/** Explicit operator-supplied measurements, not inferred from MQTT receipt counts. */
export type RfSample={
 observer_id:string;source:string;start:string;end:string;
 frequency_mhz:number;bandwidth_khz:number;sf:number;cr:number;
 tx_airtime_ms?:number;
};
export type RfResult=RfSample&{duration_ms:number;tx_percent:number|null;preset:string};
const allowed=["observer_id","source","start","end","frequency_mhz","bandwidth_khz","sf","cr","tx_airtime_ms"];
function isoTime(v:unknown):number{
 if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(v))return NaN;
 const t=Date.parse(v);
 return Number.isFinite(t)&&new Date(t).toISOString()===(v.length===20?v.slice(0,-1)+".000Z":v)?t:NaN;
}
const finite=(v:unknown,min:number,max:number):v is number=>typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max;
const label=(v:unknown,max:number):v is string=>typeof v==="string"&&v.trim()===v&&v.length>0&&v.length<=max&&!/[\u0000-\u001f\u007f]/.test(v);

export function parseRfSamples(text:string,now=Date.now()):RfSample[]{
 if(text.length>100000)throw Error("RF-Messwertkatalog ist zu groß.");
 let value:unknown;
 try{value=JSON.parse(text);}catch{throw Error("Ungültiges RF-Messwert-JSON.");}
 if(!Array.isArray(value)||!value.length||value.length>200)throw Error("Erwartet werden 1 bis 200 Messwertdatensätze.");
 const seen=new Set<string>();
 return value.map((row:unknown)=>{
  if(!row||typeof row!=="object"||Array.isArray(row))throw Error("Ungültiger Messwertdatensatz.");
  const r=row as Record<string,unknown>,start=isoTime(r.start),end=isoTime(r.end);
  if(Object.keys(r).some(k=>!allowed.includes(k))||
   !label(r.observer_id,200)||seen.has(r.observer_id)||!label(r.source,160)||
   typeof r.start!=="string"||typeof r.end!=="string"||!Number.isFinite(start)||!Number.isFinite(end)||
   end<=start||end>now||end-start>7*86400000||
   !finite(r.frequency_mhz,100,1000)||!finite(r.bandwidth_khz,7.8,500)||
   !finite(r.sf,5,12)||!Number.isInteger(r.sf)||!finite(r.cr,5,8)||!Number.isInteger(r.cr)||
   (r.tx_airtime_ms!==undefined&&!finite(r.tx_airtime_ms,0,end-start)))
   throw Error("Doppelte Kennung, unzulässige RF-Parameter, Messzeit oder TX-Airtime.");
  seen.add(r.observer_id);
  return {observer_id:r.observer_id,source:r.source,start:r.start,end:r.end,
   frequency_mhz:r.frequency_mhz,bandwidth_khz:r.bandwidth_khz,sf:r.sf,cr:r.cr,
   ...(typeof r.tx_airtime_ms==="number"?{tx_airtime_ms:r.tx_airtime_ms}:{})};
 });
}
export function rfFleet(samples:readonly RfSample[],knownIds:readonly string[]):RfResult[]{
 const known=new Set(knownIds);
 return samples.filter(r=>known.has(r.observer_id)).map(r=>{
  const duration_ms=Date.parse(r.end)-Date.parse(r.start);
  return {...r,duration_ms,tx_percent:r.tx_airtime_ms===undefined?null:r.tx_airtime_ms/duration_ms*100,
   preset:[r.frequency_mhz,r.bandwidth_khz,r.sf,r.cr].join("/")};
 }).sort((a,b)=>a.observer_id.localeCompare(b.observer_id,"de"));
}
