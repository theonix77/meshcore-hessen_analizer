/**
 * Official meshcore-dev/meshcore.js GET_DEVICE_TIME (5) / CURR_TIME (9):
 * uint32 little-endian epoch seconds, selected from the MIT source at
 * 26193c059fcd1d0524f1ad5b19fd88287ecc5c61, connection.js.
 * Clock offset is estimated against the BROWSER clock, not NTP or GPS.
 */
import {officialMeshCoreConstants as Official} from "./officialMeshCoreConstants";

export type LocalCompanionClock={
 epochSeconds:number;
 sampledAt:string;
 roundTripMs:number;
 offsetMs:number;
 uncertaintyMs:number;
};

export function parseCompanionTime(frame:Uint8Array):number{
 if(frame.length!==5 || frame[0]!==Official.ResponseCodes.CurrTime)
  throw Error("Ungültige Companion-Uhrzeitantwort.");
 const seconds=new DataView(frame.buffer,frame.byteOffset,frame.byteLength).getUint32(1,true);
 if(seconds<1577836800) throw Error("Companion-Uhrzeit ist nicht plausibel (vor 2020).");
 return seconds;
}

/** The device timestamp has one-second resolution. This is an approximate
 * offset: network/USB scheduling and the browser clock contribute uncertainty. */
export function measureCompanionClock(frame:Uint8Array,startedMs:number,finishedMs:number):LocalCompanionClock{
 if(!Number.isFinite(startedMs)||!Number.isFinite(finishedMs)||
  finishedMs<startedMs||finishedMs-startedMs>30_000)
  throw Error("Ungültiges Zeitfenster für Companion-Uhrzeitmessung.");
 const epochSeconds=parseCompanionTime(frame);
 const midpoint=startedMs+(finishedMs-startedMs)/2;
 return {
  epochSeconds,
  sampledAt:new Date(finishedMs).toISOString(),
  roundTripMs:finishedMs-startedMs,
  offsetMs:Math.round(epochSeconds*1000-midpoint),
  uncertaintyMs:Math.ceil((finishedMs-startedMs)/2+500),
 };
}
