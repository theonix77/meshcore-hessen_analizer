import{describe,expect,it}from"vitest";
import{LocalLongRecording,localLongReplay,parseLongRecording,LONG_VCR_LIMIT}from"./localLongRecording";
import{groupReplayEntries}from"./PacketHistoryReplay";
import type{LocalEvent}from"./node";
const event=(i:number):LocalEvent=>({id:String(i),at:new Date(1577836800000+i).toISOString(),type:"Empfang",source:"Lokaler Companion",provenance:"local",timeBasis:"browser-receipt",detail:"PRIVATE_CONTENT",snr:-2,rssi:-98});
describe("explicit bounded long VCR",()=>{
 it("records beyond the ordinary monitor buffer, with no free text or imported input",()=>{
  const capture=new LocalLongRecording();
  capture.record(event(0));expect(capture.events).toHaveLength(0);
  capture.start(new Date(1577836800000));
  for(let i=0;i<1005;i++)capture.record(event(i));
  capture.record({...event(1006),provenance:"imported"});
  expect(capture.events).toHaveLength(1005);
  capture.stop();
  const data=capture.export();expect(data).not.toContain("PRIVATE_CONTENT");
  const imported=parseLongRecording(data);expect(imported).toHaveLength(1005);
  expect(imported[0].origin).toContain("nicht live verifiziert");
  expect(groupReplayEntries(localLongReplay(capture.events),LONG_VCR_LIMIT)).toHaveLength(1005);
  expect(capture.clear()).toBe(true);
 });
 it("stops at the explicit limit instead of silently evicting old entries",()=>{
  const capture=new LocalLongRecording();
  capture.start();
  for(let i=0;i<LONG_VCR_LIMIT+1;i++)capture.record(event(i));
  expect(capture.events).toHaveLength(LONG_VCR_LIMIT);
  expect(capture.active).toBe(false);expect(capture.reason).toBe("limit");
  expect(capture.events[0].at).toBe(event(0).at);
 });
});
