import type {MHCExportReport} from "./mhcReport";

export type MHCPage={
 sessions:MHCExportReport[];
 has_more:boolean;
 next_cursor:string;
};
function object(v:unknown):v is Record<string,unknown>{
 return v!==null&&typeof v==="object"&&!Array.isArray(v);
}
function count(v:unknown):v is number{
 return typeof v==="number"&&Number.isSafeInteger(v)&&v>=0;
}
function numberIfPresent(v:unknown):boolean{
 return v===undefined||(typeof v==="number"&&Number.isFinite(v));
}
function validObserver(v:unknown):boolean{
 return object(v)&&typeof v.observer_id==="string"&&v.observer_id.length>0&&
  count(v.receipts)&&
  ["observed","not_observed","pending","undetermined"].includes(String(v.status))&&
  (v.first_seen===undefined||typeof v.first_seen==="string")&&
  (v.last_seen===undefined||typeof v.last_seen==="string")&&
  numberIfPresent(v.average_rssi)&&numberIfPresent(v.average_snr);
}
function validPath(v:unknown):boolean{
 return object(v)&&Array.isArray(v.path)&&v.path.length<=64&&
  v.path.every(x=>typeof x==="string"&&/^(?:[0-9a-f]{2}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(x))&&
  count(v.receipts)&&count(v.observers);
}
function validSession(v:unknown):boolean{
 return object(v)&&typeof v.id==="string"&&/^[0-9a-f]{32}$/.test(v.id)&&
  typeof v.label==="string"&&v.label.length>0&&v.label.length<=120&&
  typeof v.starts_at==="string"&&Number.isFinite(Date.parse(v.starts_at))&&
  typeof v.ends_at==="string"&&Number.isFinite(Date.parse(v.ends_at))&&
  ["listening","interrupted","stopped","finished"].includes(String(v.status))&&
  count(v.receipts)&&
  Array.isArray(v.expected_observers)&&v.expected_observers.every(x=>typeof x==="string"&&x.length>0)&&
  Array.isArray(v.observers)&&v.observers.every(validObserver)&&
  Array.isArray(v.paths)&&v.paths.length<=50&&v.paths.every(validPath)&&
  typeof v.paths_truncated==="boolean";
}
/** The whole response is checked before altering admin state, exporting CSV
 * or rendering paths. Never render a partly returned DB result as evidence. */
export function validateMHCPage(value:unknown):MHCPage{
 if(!object(value)||typeof value.has_more!=="boolean"||
  typeof value.next_cursor!=="string"||
  !/^(?:0|[1-9][0-9]{0,19})$/.test(value.next_cursor)||
  (value.has_more&&value.next_cursor==="0")||
  !Array.isArray(value.sessions)||value.sessions.length>30||
  !value.sessions.every(validSession)){
  throw Error("MHC-Testhistorie ist unvollständig oder widersprüchlich.");
 }
 return value as MHCPage;
}
