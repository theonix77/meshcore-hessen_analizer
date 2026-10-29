/**
 * Local-only, key-free channel view and intentionally bounded manual text
 * command, derived from the documented wire layout of meshcore.js (MIT).
 * Source: meshcore-dev/meshcore.js@26193c059fcd1d0524f1ad5b19fd88287ecc5c61
 * src/connection/connection.js: onChannelInfoResponse/sendCommandSendChannelTxtMsg
 * The 16-byte channel secret is deliberately NEVER returned or persisted.
 */
import {officialMeshCoreConstants as Official} from "./officialMeshCoreConstants";

export type LocalChannel = {index:number;name:string};
const MAX_TEXT_BYTES=80; // Conservative application guard, not a firmware claim.

export function parseLocalChannelInfo(frame:Uint8Array):LocalChannel {
  // 1 response code, 1 channel index, 32-byte C-string, 16-byte secret.
  if(frame.length!==50||frame[0]!==Official.ResponseCodes.ChannelInfo)
    throw Error("Nicht unterstütztes Companion-Kanalformat; keine geheimen Daten übernehmen.");
  const nameBytes=frame.subarray(2,34);
  const nul=nameBytes.indexOf(0);
  const raw=nul===-1?nameBytes:nameBytes.subarray(0,nul);
  const name=new TextDecoder("utf-8",{fatal:true}).decode(raw).trim();
  if(/[\x00-\x1f\x7f]/.test(name))
    throw Error("Kanalname enthält unzulässige Steuerzeichen.");
  // Nothing from frame[34..49] (the 128-bit channel secret) is retained.
  return {index:frame[1],name};
}

export function encodeLocalChannelText(index:number,text:string,seconds:number):Uint8Array {
  if(!Number.isInteger(index)||index<0||index>255)throw Error("Ungültiger Kanalindex.");
  if(!Number.isInteger(seconds)||seconds<=0||seconds>0xffffffff)
    throw Error("Ungültige lokale Zeit für Companion-Kanalnachricht.");
  const normalized=text.trim();
  if(!normalized||/[\x00-\x1f\x7f]/.test(normalized))
    throw Error("Kanalnachricht darf nicht leer sein oder Steuerzeichen enthalten.");
  const bytes=new TextEncoder().encode(normalized);
  if(bytes.length>MAX_TEXT_BYTES)
    throw Error("Kanalnachricht ist länger als das bewusst gesetzte Limit von 80 UTF-8-Bytes.");
  // [CMD=3][TXT_TYPE=0 plain][channel index][uint32le timestamp][text UTF8]
  const frame=new Uint8Array(7+bytes.length);
  frame[0]=Official.CommandCodes.SendChannelTxtMsg;
  frame[1]=0;
  frame[2]=index;
  new DataView(frame.buffer).setUint32(3,seconds,true);
  frame.set(bytes,7);
  return frame;
}
