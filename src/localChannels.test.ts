import {describe,expect,it} from "vitest";
import {parseLocalChannelInfo,encodeLocalChannelText} from "./localChannels";
import {NodeClient} from "./node";
import {officialMeshCoreConstants as Official} from "./officialMeshCoreConstants";
import {createLocalTestMarker} from "./localTestMarker";

function channelFrame(index:number,name:string):Uint8Array{
 const b=new Uint8Array(50);
 b[0]=Official.ResponseCodes.ChannelInfo;
 b[1]=index;
 b.set(new TextEncoder().encode(name),2);
 b.fill(0x9f,34,50); // secret must never reach the returned object
 return b;
}
describe("Official MeshCore local channels - privacy and controlled sending",()=>{
 it("shows channel name and index, never the 16-byte key",()=>{
  expect(parseLocalChannelInfo(channelFrame(3,"#HE-Test"))).toEqual({index:3,name:"#HE-Test"});
  expect(Object.keys(parseLocalChannelInfo(channelFrame(1,"Public")))).toEqual(["index","name"]);
  expect(()=>parseLocalChannelInfo(new Uint8Array(49))).toThrow();
  expect(()=>parseLocalChannelInfo(new Uint8Array(51))).toThrow();
  const malformed=channelFrame(1,"Public");malformed[2]=0xff;
  expect(()=>parseLocalChannelInfo(malformed)).toThrow();
 });
 it("encodes the command, channel index, uint32le clock and explicit payload",()=>{
  const b=encodeLocalChannelText(2,"TEST-HE",0x12345678);
  expect([...b]).toEqual([3,0,2,0x78,0x56,0x34,0x12,...new TextEncoder().encode("TEST-HE")]);
  expect(()=>encodeLocalChannelText(999,"TEST",120)).toThrow();
  expect(()=>encodeLocalChannelText(1," ",120)).toThrow();
  expect(()=>encodeLocalChannelText(1,"x".repeat(81),120)).toThrow();
  expect(()=>encodeLocalChannelText(1,"Zeile\n2",120)).toThrow();
 });
 it("lists channels only after a local request and never sends them to a server",async()=>{
  const n=new NodeClient();
  const cmds:number[][]=[];
  n.connected=true;n.protocol=3;
  n.deviceInfo={formatVersion:3,maxChannels:2};
  n.transport={
   async send(b:Uint8Array){
    cmds.push([...b]);
    if(b[0]===Official.CommandCodes.GetChannel){
     n.receive(channelFrame(b[1],b[1]===0?"Public":"#HE-Test"));
    } else if(b[0]===Official.CommandCodes.SendChannelTxtMsg){
     n.receive(new Uint8Array([Official.ResponseCodes.Ok]));
    }
   },
   async close(){},
  };
  await expect(n.loadChannels()).resolves.toEqual([{index:0,name:"Public"},{index:1,name:"#HE-Test"}]);
  await expect(n.sendChannelText(1,"PRIVATE_PAYLOAD_92")).resolves.toBeUndefined();
  expect(cmds.map(x=>x[0])).toEqual([31,31,3]);
  expect(n.events.some(x=>x.type==="Nachricht")).toBe(true);
  expect(n.events.map(x=>x.detail).join(" ")).not.toContain("PRIVATE_PAYLOAD_92");
  expect(n.events.every(x=>!x.detail.includes("Public")&&!x.detail.includes("#HE-Test"))).toBe(true);
 });
 it("MHC-Session-Kennung wird nie allein durch Vorbereitung gesendet",async()=>{
  const n=new NodeClient();
  n.connected=true;n.protocol=3;n.deviceInfo={formatVersion:3,maxChannels:1};
  const sent:number[][]=[];
  n.transport={
   async send(frame:Uint8Array){
    sent.push([...frame]);
    if(frame[0]===Official.CommandCodes.GetChannel){
     n.receive(channelFrame(0,"#HE-Eigener-Test"));
    }else if(frame[0]===Official.CommandCodes.SendChannelTxtMsg){
     n.receive(new Uint8Array([Official.ResponseCodes.Ok]));
    }
   },async close(){},
  };
  const marker=createLocalTestMarker(10,new Uint8Array([1,2,3,4,5]));
  expect(marker).toBe("MHC-0102030405");
  expect(sent).toHaveLength(0);
  await n.loadChannels();
  expect(sent.map(x=>x[0])).toEqual([Official.CommandCodes.GetChannel]);
  // The MHC UI's explicit second radio action is represented only here.
  await n.sendChannelText(0,marker);
  expect(sent.map(x=>x[0])).toEqual([Official.CommandCodes.GetChannel,Official.CommandCodes.SendChannelTxtMsg]);
  expect(new TextDecoder().decode(Uint8Array.from(sent[1]).subarray(7))).toBe(marker);
  expect(n.events.map(x=>x.detail).join("|")).not.toContain(marker);
  await expect(n.sendChannelText(0,marker)).rejects.toThrow(/15 Sekunden/);
 });
 it("fails closed before radio use when channel wasn't explicitly loaded",async()=>{
  const n=new NodeClient();
  await expect(n.sendChannelText(1,"TEST")).rejects.toThrow();
 });
});
