/*
 * Supported Cayenne LPP subset adapted from meshcore-dev/meshcore.js
 * src/cayenne_lpp.js @ 26193c059fcd1d0524f1ad5b19fd88287ecc5c61 (MIT).
 * Raw telemetry bytes are parsed transiently and never retained.
 */
import {officialMeshCoreConstants as Official} from "./officialMeshCoreConstants";

export type LocalTelemetryValue={channel:number;type:number;name:string;unit:string;value:number|{latitude:number;longitude:number;altitude:number}};
export type LocalTelemetry={values:LocalTelemetryValue[];unsupportedType?:number};

function keyBytes(key:string){const n=key.trim().toLowerCase();if(!/^[0-9a-f]{64}$/.test(n))throw Error("Kontakt besitzt keine vollständige 32-Byte-Kennung.");return Uint8Array.from(n.match(/../g)!,x=>parseInt(x,16))}
export function encodeLocalTelemetryRequest(key:string){const k=keyBytes(key),f=new Uint8Array(36);f[0]=Official.CommandCodes.SendTelemetryReq;f.set(k,4);return f}
function i24(v:DataView,o:number){let n=(v.getUint8(o)<<16)|(v.getUint8(o+1)<<8)|v.getUint8(o+2);if(n&0x800000)n-=0x1000000;return n}

export function decodeLocalTelemetryResponse(frame:Uint8Array,key:string):LocalTelemetry{
 const k=keyBytes(key);
 if(frame[0]!==Official.PushCodes.TelemetryResponse||frame.length<8)throw Error("Telemetrieantwort ist unvollständig oder hat den falschen Typ.");
 for(let i=0;i<6;i++)if(frame[2+i]!==k[i])throw Error("Telemetrieantwort gehört nicht zum ausgewählten Kontakt.");
 const v=new DataView(frame.buffer,frame.byteOffset,frame.byteLength),values:LocalTelemetryValue[]=[];let o=8;
 const need=(n:number)=>{if(o+n>v.byteLength)throw Error("Cayenne-LPP-Wert ist unvollständig.");};
 while(o+2<=v.byteLength){
  const channel=v.getUint8(o++),type=v.getUint8(o++);if(channel===0&&type===0)break;
  let name="",unit="",value:number|{latitude:number;longitude:number;altitude:number};
  switch(type){
   case 100:need(4);name="Generischer Sensor";unit="";value=v.getUint32(o,false);o+=4;break;
   case 101:need(2);name="Helligkeit";unit="lx";value=v.getInt16(o,false);o+=2;break;
   case 102:need(1);name="Präsenz";unit="";value=v.getUint8(o++);break;
   case 103:need(2);name="Temperatur";unit="°C";value=v.getInt16(o,false)/10;o+=2;break;
   case 104:need(1);name="Relative Luftfeuchte";unit="%";value=v.getUint8(o++)/2;break;
   case 115:need(2);name="Luftdruck";unit="hPa";value=v.getUint16(o,false)/10;o+=2;break;
   case 116:need(2);name="Spannung";unit="V";value=v.getInt16(o,false)/100;o+=2;break;
   case 117:need(2);name="Strom";unit="A";value=v.getInt16(o,false)/1000;o+=2;break;
   case 120:need(1);name="Prozent";unit="%";value=v.getUint8(o++);break;
   case 125:need(2);name="Konzentration";unit="ppm";value=v.getUint16(o,false);o+=2;break;
   case 128:need(2);name="Leistung";unit="W";value=v.getUint16(o,false);o+=2;break;
   case 136:need(9);name="GPS";unit="";value={latitude:i24(v,o)/10000,longitude:i24(v,o+3)/10000,altitude:i24(v,o+6)/100};o+=9;break;
   default:return {values,unsupportedType:type};
  }
  values.push({channel,type,name,unit,value});
 }
 return {values};
}
