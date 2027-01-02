import {describe,expect,it,vi} from "vitest";
import {NodeClient} from "./node";
import {officialMeshCoreConstants as Official} from "./officialMeshCoreConstants";

describe("Direkttext-Ende-zu-Ende am lokalen NodeClient",()=>{
 it("sendet nur nach exakter Kontaktwahl und persistiert keinen Text",async()=>{
  const key="001122334455"+"66".repeat(26);
  const sent:number[][]=[];
  const node=new NodeClient();
  node.connected=true;node.protocol=3;
  node.stations=[{key,name:"Lokaler Kontakt",type:1,seen:0,source:"Lokaler Companion"}];
  node.transport={
   close:vi.fn(async()=>{}),
   send:vi.fn(async frame=>{
    sent.push([...frame]);
    queueMicrotask(()=>node.receive(new Uint8Array([
     Official.ResponseCodes.MessageSent,0,0,0,0,0,0,0,0,0,
    ])));
   }),
  };
  const secret="nur lokal";
  await node.sendContactText(key,secret);
  expect(sent).toHaveLength(1);
  expect(sent[0][0]).toBe(Official.CommandCodes.SendTxtMsg);
  expect(sent[0].slice(7,13)).toEqual([0x00,0x11,0x22,0x33,0x44,0x55]);
  expect(JSON.stringify(node.events)).not.toContain(secret);
  expect(node.events[0].detail).toContain("keine Funkzustellung");
 });
 it("verweigert unbekannte Ziele vor dem Gerätekommando",async()=>{
  const node=new NodeClient();
  node.connected=true;node.protocol=3;
  node.transport={close:async()=>{},send:vi.fn(async()=>{})};
  await expect(node.sendContactText("11".repeat(32),"Test")).rejects.toThrow(/lokalen Kontakt/);
  expect(node.transport.send).not.toHaveBeenCalled();
 });
});
