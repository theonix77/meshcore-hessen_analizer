import {officialMeshCoreConstants as Official} from "./officialMeshCoreConstants";

const MAX_TEXT_BYTES=80;

/**
 * Official meshcore.js SEND_TXT_MSG layout. The full contact key is used only
 * to validate an existing local contact; the frame carries its 6-byte prefix.
 */
export function encodeLocalContactText(contactKey:string,text:string,seconds:number):Uint8Array{
 const key=contactKey.trim().toLowerCase();
 if(!/^[0-9a-f]{64}$/.test(key))throw Error("Kontakt besitzt keine vollständige 32-Byte-Kennung.");
 if(!Number.isInteger(seconds)||seconds<=0||seconds>0xffffffff)
  throw Error("Ungültige lokale Zeit für Companion-Kontaktnachricht.");
 const normalized=text.trim();
 if(!normalized||/[\x00-\x1f\x7f]/.test(normalized))
  throw Error("Kontaktnachricht darf nicht leer sein oder Steuerzeichen enthalten.");
 const body=new TextEncoder().encode(normalized);
 if(body.length>MAX_TEXT_BYTES)
  throw Error("Kontaktnachricht ist länger als das bewusst gesetzte Limit von 80 UTF-8-Bytes.");
 const frame=new Uint8Array(13+body.length);
 frame[0]=Official.CommandCodes.SendTxtMsg;
 frame[1]=0; // plain text
 frame[2]=0; // first attempt
 new DataView(frame.buffer).setUint32(3,seconds,true);
 for(let i=0;i<6;i++)frame[7+i]=Number.parseInt(key.slice(i*2,i*2+2),16);
 frame.set(body,13);
 return frame;
}
