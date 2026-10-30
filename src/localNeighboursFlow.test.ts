import{describe,expect,it,vi}from"vitest";
import{NodeClient}from"./node";
import{officialMeshCoreConstants as Official}from"./officialMeshCoreConstants";

const key="0011223344556677"+"88".repeat(24);
function response(tag:number){
 const frame=new Uint8Array(23);frame[0]=Official.PushCodes.BinaryResponse;
 const v=new DataView(frame.buffer);v.setUint32(2,tag,true);v.setUint16(6,1,true);v.setUint16(8,1,true);
 frame.set([1,2,3,4,5,6,7,8],10);v.setUint32(18,12,true);frame[22]=8;return frame;
}
describe("Repeater-Nachbarabfrage Ende-zu-Ende",()=>{
 it("ordnet nur die getaggte Binärantwort zu",async()=>{
  const node=new NodeClient();node.connected=true;node.protocol=3;
  node.stations=[{key,name:"Repeater",type:2,seen:0,source:"Lokaler Companion"}];
  const sent:number[][]=[],tag=0x10203040;
  node.transport={close:async()=>{},send:vi.fn(async frame=>{
   sent.push([...frame]);queueMicrotask(()=>{
    const ack=new Uint8Array(10);ack[0]=Official.ResponseCodes.MessageSent;
    const v=new DataView(ack.buffer);v.setUint32(2,tag,true);v.setUint32(6,100,true);node.receive(ack);
    queueMicrotask(()=>node.receive(response(tag)));
   });
  })};
  const result=await node.requestRepeaterNeighbours(key);
  expect(sent[0][0]).toBe(Official.CommandCodes.SendBinaryReq);
  expect(sent[0][33]).toBe(Official.BinaryRequestTypes.GetNeighbours);
  expect(result.neighbours[0]).toEqual({publicKeyPrefix:"0102030405060708",heardSecondsAgo:12,snr:2});
  expect(node.contactNeighbours).toHaveLength(1);
 });
 it("verweigert nicht als Repeater geladene Ziele",async()=>{
  const node=new NodeClient();node.connected=true;node.protocol=3;
  node.stations=[{key,name:"Chat",type:1,seen:0,source:"Lokaler Companion"}];
  node.transport={close:async()=>{},send:vi.fn(async()=>{})};
  await expect(node.requestRepeaterNeighbours(key)).rejects.toThrow(/Repeaterkontakt/);
  expect(node.transport.send).not.toHaveBeenCalled();
 });
});
