import {describe,expect,it} from "vitest";
import {measureCompanionClock,parseCompanionTime} from "./localCompanionClock";
import {NodeClient} from "./node";
import {officialMeshCoreConstants as Official} from "./officialMeshCoreConstants";

function response(seconds:number):Uint8Array{
 const frame=new Uint8Array(5);frame[0]=Official.ResponseCodes.CurrTime;
 new DataView(frame.buffer).setUint32(1,seconds,true);
 return frame;
}
describe("meshcore.js GET_DEVICE_TIME – ausschließlich lokal lesend",()=>{
 it("liest uint32LE und misst einen Browser-Uhrzeitversatz mit Sekundenauflösung",()=>{
  const secs=Date.parse("2026-10-29T12:00:00.000Z")/1000;
  expect(parseCompanionTime(response(secs))).toBe(secs);
  const sample=measureCompanionClock(response(secs),secs*1000-2000,secs*1000-1800);
  expect(sample.offsetMs).toBe(1900);
  expect(sample.roundTripMs).toBe(200);
  expect(sample.uncertaintyMs).toBe(600);
 });
 it("verwirft kaputte Frames, Gerätezeit 1970 und ungültige RTT",()=>{
  expect(()=>parseCompanionTime(new Uint8Array([Official.ResponseCodes.CurrTime,1]))).toThrow();
  expect(()=>parseCompanionTime(response(0))).toThrow();
  expect(()=>parseCompanionTime(new Uint8Array([Official.ResponseCodes.DeviceInfo,0,0,0,0]))).toThrow();
  expect(()=>measureCompanionClock(response(1770000000),2000,1000)).toThrow();
 });
 it("fragt nur nach Nutzeraktion den lokalen, verbundenen Companion ab",async()=>{
  const node=new NodeClient();
  await expect(node.readCompanionClock()).rejects.toThrow("verbunden");
  node.connected=true;node.protocol=3;
  node.transport={async send(frame:Uint8Array){
   expect([...frame]).toEqual([Official.CommandCodes.GetDeviceTime]);
   node.receive(response(Math.floor(Date.now()/1000)));
  },async close(){}};
  const sample=await node.readCompanionClock();
  expect(sample.roundTripMs).toBeGreaterThanOrEqual(0);
  expect(Math.abs(sample.offsetMs)).toBeLessThan(2000);
  expect(node.companionClock).toEqual(sample);
 });
});
