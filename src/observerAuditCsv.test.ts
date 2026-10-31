import{describe,expect,it}from"vitest";
import{observerAuditCsv}from"./observerAuditCsv";

describe("quellenübergreifender Routing-Audit-Export",()=>{
 it("exportiert Pfad, Scope und Wiederholungskandidaten formelsicher",()=>{
  const csv=observerAuditCsv({path_profiles:[{hash_size:2,hop_count:3,packet_type:9,route_type:1,count:4,observers:2}],repeat_candidates:[{latest_observation_id:"9007199254740993",observer_id:"=evil",packet_fingerprint:"aabb",first_seen:"2026-10-30T00:00:00Z",last_seen:"2026-10-30T00:00:01Z",receipts:2}],scope_profiles:[{scope_state:"unresolved",transport_code1:"1234",route_type:0,count:1,observers:1}],shared_observations:[{packet_fingerprint:"abcd1234",time_bucket:"2026-10-30T00:00:00Z",receipts:3,observers:2,latest_observation_id:"9007199254740995"}],trace_profiles:[{trace_tag:42,first_seen:"2026-10-30T00:00:00Z",last_seen:"2026-10-30T00:00:02Z",observations:3,observers:2,path_variants:2,max_hops:4,latest_observation_id:"99"}]});
  expect(csv).toContain("path_profile");expect(csv).toContain("repeat_candidate");expect(csv).toContain("shared_receipt");expect(csv).toContain("9007199254740995");expect(csv).toContain("9007199254740993");expect(csv).toContain("scope_profile");expect(csv).toContain("trace_profile");expect(csv).toContain(";42;");
  expect(csv).toContain("'=evil");expect(csv).not.toContain(";=evil");
 });
});
