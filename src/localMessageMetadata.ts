import {officialMeshCoreConstants as Official} from "./officialMeshCoreConstants";

export type LocalMessageMetadata={
 kind:"contact"|"channel";
 format:"legacy"|"v3";
 route:"direct"|"flood";
 pathHops:number|null;
 textType:number;
 senderTimestamp:number;
 textBytes:number;
 snr?:number;
 channelIndex?:number;
};

const contactCodes=new Set<number>([
 Official.ResponseCodes.ContactMsgRecv,
 Official.ResponseCodes.ContactMsgRecvV3,
]);
const channelCodes=new Set<number>([
 Official.ResponseCodes.ChannelMsgRecv,
 Official.ResponseCodes.ChannelMsgRecvV3,
]);

function signed(value:number){return value>127?value-256:value}

/**
 * Decode only non-content metadata from a manually requested queued message.
 * The text bytes are counted, never decoded or returned.
 */
export function decodeLocalMessageMetadata(frame:Uint8Array):LocalMessageMetadata{
 if(frame.length<1)throw Error("Leerer Nachrichtenrahmen.");
 const code=frame[0];
 const kind=contactCodes.has(code)?"contact":channelCodes.has(code)?"channel":null;
 if(!kind)throw Error("Kein unterstützter Nachrichtenrahmen.");
 const v3=code===Official.ResponseCodes.ContactMsgRecvV3||
   code===Official.ResponseCodes.ChannelMsgRecvV3;
 let offset=1;
 let snr:number|undefined;
 if(v3){
  if(frame.length<offset+3)throw Error("V3-Nachrichtenkopf unvollständig.");
  snr=signed(frame[offset])/4;
  offset+=3; // SNR plus two reserved bytes.
 }
 let channelIndex:number|undefined;
 if(kind==="contact"){
  if(frame.length<offset+6+1+1+4)throw Error("Kontakt-Nachrichtenkopf unvollständig.");
  offset+=6; // Public-key prefix is deliberately not retained.
 }else{
  if(frame.length<offset+1+1+1+4)throw Error("Kanal-Nachrichtenkopf unvollständig.");
  channelIndex=signed(frame[offset]);
  offset+=1;
 }
 const rawPathLength=frame[offset++];
 const textType=frame[offset++];
 const senderTimestamp=new DataView(frame.buffer,frame.byteOffset+offset,4).getUint32(0,true);
 offset+=4;
 const textBytes=Math.max(0,frame.length-offset);
 return {
  kind,format:v3?"v3":"legacy",
  route:rawPathLength===0xff?"direct":"flood",
  pathHops:rawPathLength===0xff?null:rawPathLength,
  textType,senderTimestamp,textBytes,
  ...(snr===undefined?{}:{snr}),
  ...(channelIndex===undefined?{}:{channelIndex}),
 };
}
