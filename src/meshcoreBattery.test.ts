import {describe,expect,it} from "vitest";
import {readBatteryMilliVolts} from "./meshcoreBattery";
import {NodeClient} from "./node";
import {officialMeshCoreConstants as Official} from "./officialMeshCoreConstants";

describe("offizielle MeshCore-Batterieabfrage (nur lokal lesend)",()=>{
 it("interpretiert die SDK-Antwort als 16-Bit-Little-Endian-Millivolt",()=>{
  expect(readBatteryMilliVolts(new Uint8Array([12,0x64,0x0f]))).toBe(3940);
  expect(readBatteryMilliVolts(new Uint8Array([12,0,0]))).toBe(0);
 });
 it("verwirft unvollständige und falsche Gerätedaten",()=>{
  expect(()=>readBatteryMilliVolts(new Uint8Array([12,1]))).toThrow();
  expect(()=>readBatteryMilliVolts(new Uint8Array([13,1,2]))).toThrow();
 });
 it("fragt ausschließlich den eigenen geöffneten Companion ab",async()=>{
  const node=new NodeClient();
  await expect(node.readBatteryVoltage()).rejects.toThrow("verbunden");
  node.connected=true;
  node.transport={
   async send(command:Uint8Array){
    expect([...command]).toEqual([Official.CommandCodes.GetBatteryVoltage]);
    node.receive(new Uint8Array([Official.ResponseCodes.BatteryVoltage,0x64,0x0f]));
   },
   async close(){},
  };
  expect(await node.readBatteryVoltage()).toBe(3940);
  expect(node.batteryMilliVolts).toBe(3940);
 });
});
