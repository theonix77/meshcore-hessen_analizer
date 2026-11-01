import{describe,expect,it}from"vitest";
import{networkCsv}from"./observerNetworkCsv";

describe("Node-Explorer-Export",()=>{
  it("neutralisiert Formeln in öffentlichen ADVERT-Namen",()=>{
    const csv=networkCsv([{id:"a".repeat(64),prefix:"aa",role:2,observations:1,observers:1,flood_adverts:1,direct_adverts:0,last_seen:"2026-10-29T00:00:00Z",name:"=WEBSERVICE(\"https://example.invalid\")"}]);
    expect(csv).toContain("'=WEBSERVICE");
    expect(csv).not.toContain(";=WEBSERVICE");
    expect(csv).toContain("advert_clock_drift_seconds");
    expect(csv).toContain('"flood_adverts";"direct_adverts"');
    expect(csv).toContain("known_collision_in_loaded_catalog");
    const known=networkCsv([{id:"a".repeat(64),prefix:"aa",role:2,observations:1,observers:1,flood_adverts:1,direct_adverts:0,last_seen:"2026-10-29T00:00:00Z",prefix_collision_known:true}]);
    expect(known).toContain(';"candidate_collision";');
    expect(csv).toContain(';"not_observed_in_loaded_catalog";');
  });
});
