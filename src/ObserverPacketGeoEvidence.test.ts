import{describe,expect,it}from"vitest";
import{historicalPacketLocations}from"./ObserverPacketGeoEvidence";
import{type PacketPathResolution}from"./packetPathResolutionCsv";
const anchor="2027-01-01T10:00:00Z";
const row:PacketPathResolution={hash:"ab",state:"unique",matches:[{id:"a".repeat(64),prefix_evidence:"full_prefix_match",location:{receipt_id:"3",received_at:"2027-01-01T09:00:00Z",latitude:50.6,longitude:8.7,prefix:"ab"}}]};
describe("historical packet locations",()=>{
 it("groups repeated positions by verified identity and excludes ambiguous or limited results",()=>{
  expect(historicalPacketLocations([row,{...row,state:"ambiguous"},row],false,anchor)[0].positions).toEqual([1,3]);
  expect(historicalPacketLocations([row],true,anchor)).toEqual([]);
 });
 it("does not display later or invalid locations",()=>{
  const changed=(properties:Partial<NonNullable<typeof row.matches[0]["location"]>>):PacketPathResolution=>({...row,matches:[{...row.matches[0],location:{...row.matches[0].location!,...properties}}]});
  expect(historicalPacketLocations([changed({received_at:"2027-01-01T11:00:00Z"}),changed({latitude:91}),changed({received_at:"2026-11-01T09:00:00Z"})],false,anchor)).toEqual([]);
 });
});
