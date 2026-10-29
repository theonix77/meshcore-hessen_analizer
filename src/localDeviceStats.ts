/**
 * Strict, local-only MeshCore Companion GET_STATS response parser.
 * Original wire reference: meshcore-dev/meshcore.js (MIT), commit
 * 26193c059fcd1d0524f1ad5b19fd88287ecc5c61,
 * src/connection/connection.js onStatsResponse.
 * No device secrets, messages or raw packets are retained.
 */
import {officialMeshCoreConstants as Official} from "./officialMeshCoreConstants";

export type StatsType = 0|1|2;
export type LocalCompanionStats =
 | {type:0;data:{batteryMilliVolts:number;uptimeSecs:number;errors:number;queueLen:number}}
 | {type:1;data:{noiseFloor:number;lastRssi:number;lastSnr:number;txAirSecs:number;rxAirSecs:number}}
 | {type:2;data:{recv:number;sent:number;nSentFlood:number;nSentDirect:number;nRecvFlood:number;nRecvDirect:number;nRecvErrors:number|null}};

function int8(n:number):number{return n>=128?n-256:n}
export function decodeLocalCompanionStats(frame:Uint8Array):LocalCompanionStats{
 if(frame.length<2||frame[0]!==Official.ResponseCodes.Stats)
  throw Error("Keine gültige Companion-Statistikantwort.");
 const type=frame[1];
 const d=new DataView(frame.buffer,frame.byteOffset,frame.byteLength);
 if(type===Official.StatsTypes.Core){
  if(frame.length!==11)throw Error("Unerwartete Länge der Gerätestatistik.");
  return {type:0,data:{
   batteryMilliVolts:d.getUint16(2,true),
   uptimeSecs:d.getUint32(4,true),
   errors:d.getUint16(8,true),queueLen:frame[10]
  }};
 }
 if(type===Official.StatsTypes.Radio){
  if(frame.length!==14)throw Error("Unerwartete Länge der Funkstatistik.");
  return {type:1,data:{
   noiseFloor:d.getInt16(2,true),lastRssi:int8(frame[4]),
   lastSnr:int8(frame[5])/4,
   txAirSecs:d.getUint32(6,true),rxAirSecs:d.getUint32(10,true),
  }};
 }
 if(type===Official.StatsTypes.Packets){
  if(frame.length!==26&&frame.length!==30)throw Error("Unerwartete Länge der Paketstatistik.");
  return {type:2,data:{
   recv:d.getUint32(2,true),sent:d.getUint32(6,true),
   nSentFlood:d.getUint32(10,true),nSentDirect:d.getUint32(14,true),
   nRecvFlood:d.getUint32(18,true),nRecvDirect:d.getUint32(22,true),
   nRecvErrors:frame.length===30?d.getUint32(26,true):null,
  }};
 }
 throw Error("Nicht unterstützter Statistiktyp des Companion.");
}
