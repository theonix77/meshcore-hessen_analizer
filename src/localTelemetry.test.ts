import {describe,expect,it} from "vitest";
import {decodeLocalTelemetryResponse,encodeLocalTelemetryRequest} from "./localTelemetry";
import {officialMeshCoreConstants as Official} from "./officialMeshCoreConstants";
import parity from "../fixtures/gateway/lpp_parity.json";
const key="001122334455"+"66".repeat(26);
describe("lokale Telemetrie",()=>{
 it("kodiert Ziel und reservierte Bytes",()=>{const f=encodeLocalTelemetryRequest(key);expect(f).toHaveLength(36);expect([...f.slice(0,10)]).toEqual([Official.CommandCodes.SendTelemetryReq,0,0,0,0,0x11,0x22,0x33,0x44,0x55])});
 it("dekodiert unterstützte LPP-Werte ohne Rohpayload",()=>{
  const f=new Uint8Array([Official.PushCodes.TelemetryResponse,0,0,0x11,0x22,0x33,0x44,0x55,1,103,0,215,2,104,100]);
  expect(decodeLocalTelemetryResponse(f,key)).toEqual({values:[
   {channel:1,type:103,name:"Temperatur",unit:"°C",value:21.5},
   {channel:2,type:104,name:"Relative Luftfeuchte",unit:"%",value:50},
  ]});
 });
 it("dekodiert die weiteren offiziell definierten, festlängigen LPP-Sensortypen",()=>{
  const f=new Uint8Array([Official.PushCodes.TelemetryResponse,0,0,0x11,0x22,0x33,0x44,0x55,
   1,0,1, 2,2,0xff,0x85,
   3,113,0x03,0xe8,0xfe,0x0c,0x00,0xfa,
   4,118,0,0,1,0, 5,121,0xff,0xf4,
   6,130,0,0,4,0xd2, 7,131,0,0,7,0xd0,
   8,132,1,0x0e, 9,133,0,0,0,1,
   10,134,0,100,0xff,0x9c,0,50,
   11,135,1,2,3, 12,142,1]);
  expect(decodeLocalTelemetryResponse(f,key).values).toEqual([
   {channel:1,type:0,name:"Digitaler Eingang",unit:"",value:1},
   {channel:2,type:2,name:"Analoger Eingang",unit:"",value:-1.23},
   {channel:3,type:113,name:"Beschleunigung",unit:"g",value:{x:1,y:-0.5,z:0.25}},
   {channel:4,type:118,name:"Frequenz",unit:"Hz",value:256},
   {channel:5,type:121,name:"Höhe",unit:"m",value:-12},
   {channel:6,type:130,name:"Entfernung",unit:"m",value:1.234},
   {channel:7,type:131,name:"Energie",unit:"kWh",value:2},
   {channel:8,type:132,name:"Richtung",unit:"°",value:270},
   {channel:9,type:133,name:"Unix-Zeit",unit:"s",value:1},
   {channel:10,type:134,name:"Gyrometer",unit:"°/s",value:{x:1,y:-1,z:0.5}},
   {channel:11,type:135,name:"Farbe",unit:"RGB",value:{red:1,green:2,blue:3}},
   {channel:12,type:142,name:"Schalter",unit:"",value:1},
  ]);
 });
 it("stoppt kenntlich am unbekannten Typ und weist fremde Quellen zurück",()=>{
  const f=new Uint8Array([Official.PushCodes.TelemetryResponse,0,0,0x11,0x22,0x33,0x44,0x55,1,250,9]);
  expect(decodeLocalTelemetryResponse(f,key)).toEqual({values:[],unsupportedType:250});
  f[2]=9;expect(()=>decodeLocalTelemetryResponse(f,key)).toThrow(/ausgewählten Kontakt/);
 });
});

describe("offizielle Python-SDK-LPP-Parität",()=>{
 it.each(parity)("dekodiert $sdkType $value ohne Vorzeichenfehler",f=>{
  const bytes=Uint8Array.from(f.hex.match(/../g)!,x=>parseInt(x,16));
  const frame=new Uint8Array([Official.PushCodes.TelemetryResponse,0,0,0x11,0x22,0x33,0x44,0x55,...bytes]);
  expect(decodeLocalTelemetryResponse(frame,key).values).toEqual([{channel:1,type:f.type,name:f.name,unit:f.unit,value:f.value}]);
 });
 it("weist unvollständige Lastwerte zurück",()=>{
  expect(()=>decodeLocalTelemetryResponse(new Uint8Array([Official.PushCodes.TelemetryResponse,0,0,0x11,0x22,0x33,0x44,0x55,1,122,0,1]),key)).toThrow(/unvollständig/);
 });
});
