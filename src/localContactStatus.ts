import {officialMeshCoreConstants as Official} from "./officialMeshCoreConstants";

export type LocalContactStatus={
 batteryMilliVolts:number;txQueueLength:number;noiseFloor:number;lastRssi:number;
 packetsReceived:number;packetsSent:number;txAirTimeSeconds:number;uptimeSeconds:number;
 sentFlood:number;sentDirect:number;receivedFlood:number;receivedDirect:number;
 errorEvents:number;lastSnrRaw:number;directDuplicates:number;floodDuplicates:number;
 rxAirTimeSeconds?:number;receiveErrors?:number;
};

function keyBytes(key:string):Uint8Array{
 const normalized=key.trim().toLowerCase();
 if(!/^[0-9a-f]{64}$/.test(normalized))throw Error("Kontakt besitzt keine vollständige 32-Byte-Kennung.");
 return Uint8Array.from(normalized.match(/../g)!,x=>Number.parseInt(x,16));
}

export function encodeLocalStatusRequest(contactKey:string):Uint8Array{
 const key=keyBytes(contactKey);
 const frame=new Uint8Array(33);
 frame[0]=Official.CommandCodes.SendStatusReq;
 frame.set(key,1);
 return frame;
}

export function decodeLocalStatusResponse(frame:Uint8Array,contactKey:string):LocalContactStatus{
 const key=keyBytes(contactKey);
 if(frame[0]!==Official.PushCodes.StatusResponse||frame.length<56)
  throw Error("Statusantwort ist unvollständig oder hat den falschen Typ.");
 for(let i=0;i<6;i++)if(frame[2+i]!==key[i])
  throw Error("Statusantwort gehört nicht zum ausgewählten Kontakt.");
 const v=new DataView(frame.buffer,frame.byteOffset+8,frame.byteLength-8);
 let o=0;
 const u16=()=>{const x=v.getUint16(o,true);o+=2;return x};
 const i16=()=>{const x=v.getInt16(o,true);o+=2;return x};
 const u32=()=>{const x=v.getUint32(o,true);o+=4;return x};
 const result:LocalContactStatus={
  batteryMilliVolts:u16(),txQueueLength:u16(),noiseFloor:i16(),lastRssi:i16(),
  packetsReceived:u32(),packetsSent:u32(),txAirTimeSeconds:u32(),uptimeSeconds:u32(),
  sentFlood:u32(),sentDirect:u32(),receivedFlood:u32(),receivedDirect:u32(),
  errorEvents:u16(),lastSnrRaw:i16(),directDuplicates:u16(),floodDuplicates:u16(),
 };
 if(v.byteLength-o>=4)result.rxAirTimeSeconds=u32();
 if(v.byteLength-o>=4)result.receiveErrors=u32();
 return result;
}
