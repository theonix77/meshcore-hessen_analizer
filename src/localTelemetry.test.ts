import {describe,expect,it} from "vitest";
import {decodeLocalTelemetryResponse,encodeLocalTelemetryRequest} from "./localTelemetry";
import {officialMeshCoreConstants as Official} from "./officialMeshCoreConstants";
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
 it("stoppt kenntlich am unbekannten Typ und weist fremde Quellen zurück",()=>{
  const f=new Uint8Array([Official.PushCodes.TelemetryResponse,0,0,0x11,0x22,0x33,0x44,0x55,1,250,9]);
  expect(decodeLocalTelemetryResponse(f,key)).toEqual({values:[],unsupportedType:250});
  f[2]=9;expect(()=>decodeLocalTelemetryResponse(f,key)).toThrow(/ausgewählten Kontakt/);
 });
});
