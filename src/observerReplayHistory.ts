import {compareDecimalReceiptIds} from "./decimalReceiptId";
import {observerReplayEntries,type ReplayEntry,type ObserverReplayRow} from "./PacketHistoryReplay";

const PAGE_SIZE=200;
const MAX_PAGES=5;
const validId=(id:unknown):id is string=>typeof id==="string"&&/^[1-9][0-9]{0,19}$/.test(id)&&
  (id.length<20||id<="18446744073709551615");
type Page={observations:ObserverReplayRow[];has_more:boolean;next_cursor:string};

/** Fetch only existing, authorized receipt metadata; never collect or send RF data.
 * The API's descending exact decimal ID cursor excludes newly inserted rows from
 * subsequent pages. Time/retention and filter predicates remain server-side.
 */
export async function fetchObserverReplayHistory(
  load:(query:URLSearchParams,signal:AbortSignal)=>Promise<Page>,
  filters:Record<string,string>,signal:AbortSignal,
):Promise<{entries:ReplayEntry[];limited:boolean;skipped:number}>{
  const entries:ReplayEntry[]=[];
  let before:string|undefined, skipped=0;
  for(let page=0;page<MAX_PAGES;page++){
    signal.throwIfAborted();
    const query=new URLSearchParams(Object.entries(filters).filter(([,v])=>v));
    query.set("limit",String(PAGE_SIZE));
    if(before)query.set("before",before);else query.delete("before");
    const result=await load(query,signal);
    signal.throwIfAborted();
    if(!result||!Array.isArray(result.observations)||result.observations.length>PAGE_SIZE||
      typeof result.has_more!=="boolean")throw Error("Ungültige Historienseite.");
    let previous=before;
    for(const row of result.observations){
      if(!row||!validId(row.id)||(previous&&compareDecimalReceiptIds(row.id,previous)>=0))
        throw Error("Ungültige Reihenfolge der Empfangsbelege.");
      previous=row.id;
    }
    const mapped=observerReplayEntries(result.observations);
    skipped+=result.observations.length-mapped.length;
    entries.push(...mapped);
    if(!result.has_more)return {entries,limited:false,skipped};
    if(!result.observations.length||!validId(result.next_cursor)||result.next_cursor!==previous)
      throw Error("Ungültiger Historiencursor.");
    before=result.next_cursor;
  }
  return {entries,limited:true,skipped};
}
