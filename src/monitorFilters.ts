import type { LocalEvent } from "./node";
import { eventProvenance } from "./provenance";
import { publicEventMetadata } from "./privacy";

export type MonitorPeriod = "all" | "hour" | "day" | "week" | "custom";
export type MonitorOrigin = "all" | "local" | "imported" | "unknown";
export interface MonitorFilters {
  period: MonitorPeriod;
  origin: MonitorOrigin;
  type: string;
  packetType: string;
  query: string;
  from: string;
  to: string;
  order: "newest" | "oldest";
}
export const defaultMonitorFilters: MonitorFilters = {
  period:"all",origin:"all",type:"",packetType:"all",query:"",from:"",to:"",order:"newest"
};
export function eventOrigin(event:LocalEvent):Exclude<MonitorOrigin,"all">{
 const provenance=eventProvenance(event);
 return provenance==="derived"?"unknown":provenance;
}
/** Pakettyp und Payload-Version gehören zusammen: v2-Typen haben keine belegte v1-Bedeutung. */
export function monitorPacketTypeKey(event: LocalEvent): string | null {
 // Use the same validated public header subset as the monitor display/export.
 // Malformed imports must never create apparently documented packet types.
 const p=publicEventMetadata(event).packet;
 return p ? `${p.version}:${p.type}` : null;
}
export const monitorOriginName = {
  local:"Lokaler Companion",imported:"Importierte Aufzeichnung (nicht live verifiziert)",
  unknown:"Herkunft unbekannt"
};
export function validEventTime(value: string, now: number): number | null {
  const parsed = typeof value==="string" ? Date.parse(value) : NaN;
  return Number.isFinite(parsed) && parsed>=0 && parsed<=now ? parsed : null;
}
/** Avoid matching arbitrary JSON/protocol internals or undisclosed payloads. */
function searchable(event: LocalEvent): string {
  const safe=publicEventMetadata(event);
  // Query exactly the validated packet header subset also used by the display/export.
  return [event.id,safe.type,safe.source,event.detail,
    ...(safe.packet?.hashes ?? []),...(safe.packet?.traceTarget?.hashes??[]),safe.packet?.route ?? "",
    ...(safe.packet?.scopes ?? []).map(String),
    ...(safe.datagram ? [
      String(safe.datagram.channelIndex),
      "0x"+safe.datagram.dataType.toString(16).padStart(4,"0"),
      String(safe.datagram.payloadBytes),
      safe.datagram.route
    ] : [])
  ].filter(x=>typeof x==="string").join(" ").toLocaleLowerCase("de-DE");
}
/**
 * Schedule a refresh when a relative time-filter would change its result,
 * even if no new Companion frame arrives. Cap idle refreshes at 60 seconds.
 * An event with a future browser timestamp becomes eligible only at that time.
 */
export function nextMonitorRefreshDelay(
  events: readonly LocalEvent[], period: MonitorPeriod, now=Date.now(),
): number | null {
  const duration = {hour:3_600_000, day:86_400_000, week:604_800_000}[
    period as "hour" | "day" | "week"
  ];
  if (!duration) return null;
  let delay=60_000;
  for (const event of events) {
    const seen=typeof event.at==="string"?Date.parse(event.at):NaN;
    if (!Number.isFinite(seen) || seen<0) continue;
    const changeAt=seen>now?seen:seen+duration+1;
    if (changeAt>now) delay=Math.min(delay,changeAt-now);
  }
  return Math.max(1,Math.ceil(delay));
}
export function filterMonitorEvents(
  events: readonly LocalEvent[], settings: MonitorFilters, now=Date.now(),
): LocalEvent[] {
  const windowMs: Partial<Record<MonitorPeriod,number>> =
    {hour:3_600_000,day:86_400_000,week:604_800_000};
  const bound = (v:string):number|null=>{
    if (!v) return null;
    const parsed=Date.parse(v);
    return Number.isFinite(parsed)?parsed:null;
  };
  const from=bound(settings.from), to=bound(settings.to);
  const query=settings.query.trim().toLocaleLowerCase("de-DE");
  return events.filter(event=>{
    if (settings.origin!=="all" && eventOrigin(event)!==settings.origin) return false;
    if (settings.type && event.type!==settings.type) return false;
    if (settings.packetType!=="all" && monitorPacketTypeKey(event)!==settings.packetType) return false;
    if (query && !searchable(event).includes(query)) return false;
    const time=validEventTime(event.at,now);
    if (settings.period==="all") return true;
    if(time===null) return false;
    if(settings.period==="custom") {
      if (settings.from && from===null || settings.to && to===null) return false;
      return (from===null || time>=from) && (to===null || time<=to);
    }
    return time>=now-(windowMs[settings.period] ?? 0);
  }).sort((a,b)=>{
    const ta=validEventTime(a.at,now),tb=validEventTime(b.at,now);
    if(ta===null && tb===null) return a.id.localeCompare(b.id);
    if(ta===null) return 1;
    if(tb===null) return -1;
    return (settings.order==="newest"?tb-ta:ta-tb)||a.id.localeCompare(b.id);
  });
}
