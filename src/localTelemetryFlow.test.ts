import {expect,it,vi} from "vitest";
import {NodeClient} from "./node";
import {officialMeshCoreConstants as Official} from "./officialMeshCoreConstants";
const key="001122334455"+"66".repeat(26);
it("korreliert Telemetrie nur mit dem ausdrücklich gewählten lokalen Kontakt",async()=>{
 const node=new NodeClient();node.connected=true;node.protocol=3;node.stations=[{key,name:"Sensor",type:1,seen:0,source:"Lokal"}];
 node.transport={close:async()=>{},send:vi.fn(async frame=>queueMicrotask(()=>{
  const ack=new Uint8Array(10);ack[0]=Official.ResponseCodes.MessageSent;new DataView(ack.buffer).setUint32(6,100,true);node.receive(ack);
  node.receive(new Uint8Array([Official.PushCodes.TelemetryResponse,0,0,0x11,0x22,0x33,0x44,0x55,1,103,0,200]));
 }))};
 const result=await node.requestContactTelemetry(key);
 expect(result.values[0].value).toBe(20);
 expect(node.contactTelemetry).toHaveLength(1);
 expect(node.events[0].detail).toContain("Rohdaten nicht gespeichert");
 expect(node.transport.send).toHaveBeenCalledWith(expect.objectContaining({0:Official.CommandCodes.SendTelemetryReq}));
});

it("verweigert Telemetrie bei kollidierendem 6-Byte-Antwortpräfix vor dem Senden",async()=>{
 const node=new NodeClient();node.connected=true;node.protocol=3;
 const collision="001122334455"+"77".repeat(26);
 node.stations=[{key,name:"Sensor A",type:1,seen:0,source:"Lokal"},{key:collision,name:"Sensor B",type:1,seen:0,source:"Lokal"}];
 node.transport={close:async()=>{},send:vi.fn(async()=>{})};
 await expect(node.requestContactTelemetry(key)).rejects.toThrow(/6-Byte-Antwortpräfix.*nicht eindeutig/);
 expect(node.transport.send).not.toHaveBeenCalled();
});
