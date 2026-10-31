import {describe,expect,it,vi} from "vitest";
import {NodeClient} from "./node";
import {officialMeshCoreConstants as Official} from "./officialMeshCoreConstants";

const key="001122334455"+"66".repeat(26);
function statusFrame(){
 const frame=new Uint8Array(56);frame[0]=Official.PushCodes.StatusResponse;
 frame.set([0,0x11,0x22,0x33,0x44,0x55],2);
 const v=new DataView(frame.buffer);let o=8;
 for(const value of [4100,1]){v.setUint16(o,value,true);o+=2}
 for(const value of [-110,-80]){v.setInt16(o,value,true);o+=2}
 for(const value of [10,5,20,3600,2,3,4,5]){v.setUint32(o,value,true);o+=4}
 for(const value of [0]){v.setUint16(o,value,true);o+=2}
 v.setInt16(o,-8,true);o+=2;
 v.setUint16(o,1,true);o+=2;v.setUint16(o,2,true);
 return frame;
}
describe("Kontaktstatus-Ende-zu-Ende",()=>{
 it("korreliert nur die Antwort des ausdrücklich gewählten lokalen Kontakts",async()=>{
  const node=new NodeClient();node.connected=true;node.protocol=3;
  node.stations=[{key,name:"Repeater",type:2,seen:0,source:"Lokaler Companion"}];
  const sent:number[][]=[];
  node.transport={close:async()=>{},send:vi.fn(async frame=>{
   sent.push([...frame]);
   queueMicrotask(()=>{
    const ack=new Uint8Array(10);ack[0]=Official.ResponseCodes.MessageSent;
    new DataView(ack.buffer).setUint32(6,100,true);node.receive(ack);
    node.receive(statusFrame());
   });
  })};
  const result=await node.requestContactStatus(key);
  expect(sent[0][0]).toBe(Official.CommandCodes.SendStatusReq);
  expect(sent[0]).toHaveLength(33);
  expect(result.batteryMilliVolts).toBe(4100);
  expect(node.contactStatuses).toHaveLength(1);
  expect(node.events[0].detail).toContain("kein Online- oder Zustellnachweis");
 });
 it("verweigert bei kollidierendem 6-Byte-Antwortpräfix jede Funkanfrage",async()=>{
  const node=new NodeClient();node.connected=true;node.protocol=3;
  const collision="001122334455"+"77".repeat(26);
  node.stations=[
   {key,name:"Repeater A",type:2,seen:0,source:"Lokaler Companion"},
   {key:collision,name:"Repeater B",type:2,seen:0,source:"Lokaler Companion"},
  ];
  node.transport={close:async()=>{},send:vi.fn(async()=>{})};
  await expect(node.requestContactStatus(key)).rejects.toThrow(/6-Byte-Antwortpräfix.*nicht eindeutig/);
  expect(node.transport.send).not.toHaveBeenCalled();
 });
 it("verweigert Companion- und unbekannte Ziele vor der Funkanfrage",async()=>{
  const node=new NodeClient();node.connected=true;node.protocol=3;
  node.stations=[{key,name:"Companion",type:1,seen:0,source:"Lokaler Companion"}];
  node.transport={close:async()=>{},send:vi.fn(async()=>{})};
  await expect(node.requestContactStatus(key)).rejects.toThrow(/Repeater- oder Room/);
  expect(node.transport.send).not.toHaveBeenCalled();
 });
});
