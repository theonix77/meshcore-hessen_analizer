/*
 * Supported Cayenne LPP subset adapted from meshcore-dev/meshcore.js
 * src/cayenne_lpp.js @ 26193c059fcd1d0524f1ad5b19fd88287ecc5c61 (MIT).
 * Raw telemetry bytes are parsed transiently and never retained.
 */
import {officialMeshCoreConstants as Official} from "./officialMeshCoreConstants";

export type LocalTelemetryVector3={x:number;y:number;z:number};
export type LocalTelemetryGps={latitude:number;longitude:number;altitude:number};
export type LocalTelemetryColour={red:number;green:number;blue:number};
export type LocalTelemetryValue={channel:number;type:number;name:string;unit:string;value:number|LocalTelemetryVector3|LocalTelemetryGps|LocalTelemetryColour};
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
  let name="",unit="",value:LocalTelemetryValue["value"];
  switch(type){
   case 0:need(1);name="Digitaler Eingang";unit="";value=v.getUint8(o++);break;
   case 1:need(1);name="Digitaler Ausgang";unit="";value=v.getUint8(o++);break;
   case 2:need(2);name="Analoger Eingang";unit="";value=v.getInt16(o,false)/100;o+=2;break;
   case 3:need(2);name="Analoger Ausgang";unit="";value=v.getInt16(o,false)/100;o+=2;break;
   case 100:need(4);name="Generischer Sensor";unit="";value=v.getUint32(o,false);o+=4;break;
   case 101:need(2);name="Helligkeit";unit="lx";value=v.getUint16(o,false);o+=2;break;
   case 102:need(1);name="Präsenz";unit="";value=v.getUint8(o++);break;
   case 103:need(2);name="Temperatur";unit="°C";value=v.getInt16(o,false)/10;o+=2;break;
   case 104:need(1);name="Relative Luftfeuchte";unit="%";value=v.getUint8(o++)/2;break;
   case 113:need(6);name="Beschleunigung";unit="g";value={x:v.getInt16(o,false)/1000,y:v.getInt16(o+2,false)/1000,z:v.getInt16(o+4,false)/1000};o+=6;break;
   case 115:need(2);name="Luftdruck";unit="hPa";value=v.getUint16(o,false)/10;o+=2;break;
   case 116:need(2);name="Spannung";unit="V";value=v.getInt16(o,false)/100;o+=2;break;
   case 117:need(2);name="Strom";unit="A";value=v.getInt16(o,false)/1000;o+=2;break;
   case 118:need(4);name="Frequenz";unit="Hz";value=v.getUint32(o,false);o+=4;break;
   case 120:need(1);name="Prozent";unit="%";value=v.getUint8(o++);break;
   case 121:need(2);name="Höhe";unit="m";value=v.getInt16(o,false);o+=2;break;
   // Type 122: meshcore_py LPP encoder and MIT pycayennelpp type table.
   case 122:need(3);name="Last (LPP)";unit="";value=i24(v,o)/1000;o+=3;break;
   case 125:need(2);name="Konzentration";unit="ppm";value=v.getUint16(o,false);o+=2;break;
   case 128:need(2);name="Leistung";unit="W";value=v.getUint16(o,false);o+=2;break;
   case 130:need(4);name="Entfernung";unit="m";value=v.getUint32(o,false)/1000;o+=4;break;
   case 131:need(4);name="Energie";unit="kWh";value=v.getUint32(o,false)/1000;o+=4;break;
   case 132:need(2);name="Richtung";unit="°";value=v.getUint16(o,false);o+=2;break;
   case 133:need(4);name="Unix-Zeit";unit="s";value=v.getUint32(o,false);o+=4;break;
   case 134:need(6);name="Gyrometer";unit="°/s";value={x:v.getInt16(o,false)/100,y:v.getInt16(o+2,false)/100,z:v.getInt16(o+4,false)/100};o+=6;break;
   case 135:need(3);name="Farbe";unit="RGB";value={red:v.getUint8(o),green:v.getUint8(o+1),blue:v.getUint8(o+2)};o+=3;break;
   case 136:need(9);name="GPS";unit="";value={latitude:i24(v,o)/10000,longitude:i24(v,o+3)/10000,altitude:i24(v,o+6)/100};o+=9;break;
   case 142:need(1);name="Schalter";unit="";value=v.getUint8(o++);break;
   default:return {values,unsupportedType:type};
  }
  values.push({channel,type,name,unit,value});
 }
 return {values};
}
