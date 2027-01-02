import {describe,expect,it} from "vitest";
import {decodeLocalCompanionStats} from "./localDeviceStats";
import {NodeClient} from "./node";
import {officialMeshCoreConstants as Official} from "./officialMeshCoreConstants";

describe("offizielle lokal gelesene Core/Radio/Packets-Statistiken",()=>{
 it("dekodiert Core mit int-little-endian und begrenzt Frames",()=>{
  const b=new Uint8Array(11);b[0]=24;b[1]=0;
  new DataView(b.buffer).setUint16(2,3940,true);
  new DataView(b.buffer).setUint32(4,777,true);
  new DataView(b.buffer).setUint16(8,3,true);b[10]=2;
  expect(decodeLocalCompanionStats(b)).toEqual({type:0,data:{batteryMilliVolts:3940,uptimeSecs:777,errors:3,queueLen:2}});
  expect(()=>decodeLocalCompanionStats(b.subarray(0,10))).toThrow();
 });
 it("dekodiert signed radio metrics und TX/RX airtime ohne Vorzeichenfehler",()=>{
  const b=new Uint8Array(14);b[0]=24;b[1]=1;
  const d=new DataView(b.buffer);d.setInt16(2,-112,true);b[4]=0xa6;b[5]=0xf0;
  d.setUint32(6,1234,true);d.setUint32(10,987,true);
  expect(decodeLocalCompanionStats(b)).toEqual({type:1,data:{noiseFloor:-112,lastRssi:-90,lastSnr:-4,txAirSecs:1234,rxAirSecs:987}});
 });
 it("akzeptiert Packet-Counters mit und ohne optionalen Fehlerzähler",()=>{
  const b=new Uint8Array(30);b[0]=24;b[1]=2;
  for(let i=0;i<7;i++)new DataView(b.buffer).setUint32(2+i*4,i+1,true);
  expect(decodeLocalCompanionStats(b)).toEqual({type:2,data:{recv:1,sent:2,nSentFlood:3,nSentDirect:4,nRecvFlood:5,nRecvDirect:6,nRecvErrors:7}});
  expect(decodeLocalCompanionStats(b.subarray(0,26)).type).toBe(2);
  expect(()=>decodeLocalCompanionStats(b.subarray(0,27))).toThrow();
 });
 it("sendet nur an verbundenen Companion und verwirft fremde Statistiktypen",async()=>{
  const n=new NodeClient();
  await expect(n.readDeviceStats(1)).rejects.toThrow("verbunden");
  n.connected=true;n.protocol=3;n.transport={
   async send(cmd:Uint8Array){
    expect([...cmd]).toEqual([Official.CommandCodes.GetStats,1]);
    const b=new Uint8Array(14);b[0]=24;b[1]=1;n.receive(b);
   },
   async close(){},
  };
  const result=await n.readDeviceStats(1);
  expect(result.type).toBe(1);
  expect(n.deviceStats).toHaveLength(1);
 });
});
