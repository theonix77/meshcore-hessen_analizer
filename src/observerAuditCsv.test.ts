import{describe,expect,it}from"vitest";
import{observerAuditCsv}from"./observerAuditCsv";

describe("quellenübergreifender Routing-Audit-Export",()=>{
 it("exportiert Pfad, Scope und Wiederholungskandidaten formelsicher",()=>{
  const csv=observerAuditCsv({path_profiles:[{latest_observation_id:"9007199254740999",hash_size:2,hop_count:3,packet_type:9,route_type:1,count:4,observers:2}],repeat_candidates:[{latest_observation_id:"9007199254740993",observer_id:"=evil",packet_fingerprint:"aabb",first_seen:"2026-10-30T00:00:00Z",last_seen:"2026-10-30T00:00:01Z",receipts:2}],scope_profiles:[{latest_observation_id:"9007199254740997",scope_state:"unresolved",transport_code1:"1234",route_type:0,count:1,observers:1}],shared_observations:[{packet_fingerprint:"abcd1234",time_bucket:"2026-10-30T00:00:00Z",receipts:3,observers:2,latest_observation_id:"9007199254740995"}],trace_profiles:[{trace_tag:42,first_seen:"2026-10-30T00:00:00Z",last_seen:"2026-10-30T00:00:02Z",observations:3,observers:2,path_variants:2,max_hops:4,latest_observation_id:"99"}]});
  expect(csv).toContain("trace_target_profile");expect(csv).toContain("path_or_trace_target_count");expect(csv).toContain("9007199254740999");expect(csv).toContain("repeat_candidate");expect(csv).toContain("shared_receipt");expect(csv).toContain("9007199254740995");expect(csv).toContain("9007199254740993");expect(csv).toContain("scope_profile");expect(csv).toContain("9007199254740997");expect(csv).toContain("trace_profile");expect(csv).toContain('"42"');
  expect(csv).toContain("'=evil");expect(csv).not.toContain(";=evil");
 });
 it("exportiert abgeschnittene Kataloge und unbekannte Scope-Routen ohne synthetische Flood=0",()=>{
  const csv=observerAuditCsv({
   path_profiles:[],repeat_candidates:[],trace_profiles:[],shared_observations:[],
   scope_profiles:[{latest_observation_id:"9007199254740997",scope_state:"unresolved",count:1,observers:1}],
   catalog_limits:{path_profiles:true,scope_profiles:true},
   repeat_candidates_truncated:true,trace_profiles_truncated:true,shared_observations_truncated:true
  });
  for(const name of ["path_profiles","scope_profiles","repeat_candidates","trace_profiles","shared_observations"]){
   expect(csv).toContain("catalog_limit");
   expect(csv).toContain('"'+name+'"');
  }
  const rows=csv.split("\r\n").map(line=>line.split(";"));
  expect(rows.every(row=>row.length===18)).toBe(true);
  expect(csv).toContain("additional groups not exported");
  const scope=rows.find(row=>row[0]==='"scope_profile"');
  expect(scope?.[9]).toBe('""');
 });

});
