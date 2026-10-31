import{hex,unhex,view}from"./protocol";
import{officialMeshCoreConstants as Official}from"./officialMeshCoreConstants";

export type LocalNeighbour={publicKeyPrefix:string;heardSecondsAgo:number;snr:number};
export type LocalNeighbourOrder=0|1|2|3;
export type LocalNeighbours={total:number;prefixBytes:number;neighbours:LocalNeighbour[];offset?:number;requestedCount?:number;order?:LocalNeighbourOrder};

export function encodeLocalNeighbourRequest(contactKey:string,count=20,offset=0,order=2,prefixBytes=8){
 const key=unhex(contactKey);
 if(key.length!==32)throw Error("Nachbarziel benötigt eine vollständige 32-Byte-Kennung.");
 if(!Number.isInteger(count)||count<1||count>20)throw Error("Nachbaranzahl muss zwischen 1 und 20 liegen.");
 if(!Number.isInteger(offset)||offset<0||offset>65535)throw Error("Nachbar-Offset ist ungültig.");
 if(!Number.isInteger(order)||order<0||order>3)throw Error("Nachbarsortierung ist ungültig.");
 if(!Number.isInteger(prefixBytes)||prefixBytes<4||prefixBytes>16)throw Error("Nachbarpräfixbreite muss 4 bis 16 Byte betragen.");
 const frame=new Uint8Array(44);
 frame[0]=Official.CommandCodes.SendBinaryReq;
 frame.set(key,1);
 frame[33]=Official.BinaryRequestTypes.GetNeighbours;
 frame[34]=0;
 frame[35]=count;
 new DataView(frame.buffer).setUint16(36,offset,true);
 frame[38]=order;
 frame[39]=prefixBytes;
 crypto.getRandomValues(frame.subarray(40,44));
 return frame;
}

export function binaryResponseTag(frame:Uint8Array){
 if(frame.length<6||frame[0]!==Official.PushCodes.BinaryResponse)throw Error("Ungültige Binärantwort.");
 return view(frame).getUint32(2,true);
}

export function decodeLocalNeighbours(frame:Uint8Array,expectedTag:number,prefixBytes=8):LocalNeighbours{
 if(binaryResponseTag(frame)!==expectedTag)throw Error("Binärantwort gehört nicht zur Nachbaranfrage.");
 if(!Number.isInteger(prefixBytes)||prefixBytes<4||prefixBytes>16)throw Error("Ungültige Nachbarpräfixbreite.");
 const payload=frame.slice(6);
 if(payload.length<4)throw Error("Nachbarantwort ist unvollständig.");
 const data=new DataView(payload.buffer,payload.byteOffset,payload.byteLength);
 const total=data.getUint16(0,true),count=data.getUint16(2,true),entryBytes=prefixBytes+5;
 if(count>20||total<count||payload.length!==4+count*entryBytes)throw Error("Nachbarantwort enthält ungültige Längenangaben.");
 const neighbours:LocalNeighbour[]=[];
 let offset=4;
 for(let i=0;i<count;i++){
  const publicKeyPrefix=hex(payload.slice(offset,offset+prefixBytes));offset+=prefixBytes;
  const heardSecondsAgo=data.getUint32(offset,true);offset+=4;
  const snr=(payload[offset++]<<24>>24)/4;
  neighbours.push({publicKeyPrefix,heardSecondsAgo,snr});
 }
 return{total,prefixBytes,neighbours};
}

export function resolveLocalNeighbour(prefix:string,contacts:{key:string;name:string;type:number}[]){
 const normalized=prefix.toLowerCase();
 if(!/^[0-9a-f]{8,32}$/.test(normalized))return{state:"invalid" as const,matches:[]};
 const matches=contacts.filter(contact=>contact.key.toLowerCase().startsWith(normalized));
 if(matches.length===1)return{state:"unique" as const,matches};
 if(matches.length>1)return{state:"ambiguous" as const,matches};
 return{state:"unknown" as const,matches};
}
