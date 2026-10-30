import{describe,expect,it}from"vitest";
import{observerAuditCsv}from"./observerAuditCsv";

describe("quellenübergreifender Routing-Audit-Export",()=>{
 it("exportiert Pfad, Scope und Wiederholungskandidaten formelsicher",()=>{
  const csv=observerAuditCsv({path_profiles:[{hash_size:2,hop_count:3,packet_type:9,route_type:1,count:4,observers:2}],repeat_candidates:[{observer_id:"=evil",packet_fingerprint:"aabb",first_seen:"2026-10-30T00:00:00Z",last_seen:"2026-10-30T00:00:01Z",receipts:2}],scope_profiles:[{scope_state:"unresolved",transport_code1:"1234",route_type:0,count:1,observers:1}]});
  expect(csv).toContain("path_profile");expect(csv).toContain("repeat_candidate");expect(csv).toContain("scope_profile");
  expect(csv).toContain("'=evil");expect(csv).not.toContain(";=evil");
 });
});
