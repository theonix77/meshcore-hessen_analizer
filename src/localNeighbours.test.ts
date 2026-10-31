import{describe,expect,it,vi}from"vitest";
import{binaryResponseTag,decodeLocalNeighbours,encodeLocalNeighbourRequest,resolveLocalNeighbour}from"./localNeighbours";

describe("offizielle Repeater-Nachbarabfrage",()=>{
 it("kodiert nur vollständige lokale Zielkennungen",()=>{
  vi.spyOn(crypto,"getRandomValues").mockImplementation(a=>{(a as Uint8Array).fill(0x5a);return a});
  const frame=encodeLocalNeighbourRequest("11".repeat(32),10,513,3,12);
  expect(frame[0]).toBe(50);expect(frame[33]).toBe(6);expect(frame[35]).toBe(10);expect(new DataView(frame.buffer).getUint16(36,true)).toBe(513);expect(frame[38]).toBe(3);expect(frame[39]).toBe(12);expect(frame.length).toBe(44);
  expect(()=>encodeLocalNeighbourRequest("11")).toThrow();
 });
 it("ordnet die Binärantwort per Tag zu und prüft Längen",()=>{
  const frame=new Uint8Array(6+4+13);frame[0]=0x8c;
  new DataView(frame.buffer).setUint32(2,0x12345678,true);
  new DataView(frame.buffer).setUint16(6,3,true);
  new DataView(frame.buffer).setUint16(8,1,true);
  frame.set(new Uint8Array([1,2,3,4,5,6,7,8]),10);
  new DataView(frame.buffer).setUint32(18,90,true);frame[22]=0xf0;
  expect(binaryResponseTag(frame)).toBe(0x12345678);
  expect(decodeLocalNeighbours(frame,0x12345678)).toEqual({total:3,prefixBytes:8,neighbours:[{publicKeyPrefix:"0102030405060708",heardSecondsAgo:90,snr:-4}]});
  expect(()=>decodeLocalNeighbours(frame,1)).toThrow();
  expect(()=>decodeLocalNeighbours(frame.slice(0,-1),0x12345678)).toThrow();
 }); it("kennzeichnet lokale Präfixauflösung eindeutig oder mehrdeutig",()=>{
  const contacts=[{key:"aabbccdd"+"11".repeat(28),name:"A",type:2},{key:"aabbccdd"+"22".repeat(28),name:"B",type:2},{key:"11223344"+"33".repeat(28),name:"C",type:2}];
  expect(resolveLocalNeighbour("11223344",contacts).state).toBe("unique");
  expect(resolveLocalNeighbour("aabbccdd",contacts).state).toBe("ambiguous");
  expect(resolveLocalNeighbour("deadbeef",contacts).state).toBe("unknown");
  const sharedSixBytes="aabbccddeeff";
  const sixByteCollision=[
   {key:sharedSixBytes+"11".repeat(26),name:"Sechs-A",type:2},
   {key:sharedSixBytes+"22".repeat(26),name:"Sechs-B",type:2},
  ];
  const resolved=resolveLocalNeighbour(sharedSixBytes,sixByteCollision);
  expect(resolved.state).toBe("ambiguous");
  expect(resolved.matches).toHaveLength(2);
 });
});
