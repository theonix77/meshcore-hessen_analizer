import{describe,expect,it}from"vitest";
import{networkCsv}from"./observerNetworkCsv";

describe("Node-Explorer-Export",()=>{
  it("neutralisiert Formeln in öffentlichen ADVERT-Namen",()=>{
    const csv=networkCsv([{id:"a".repeat(64),prefix:"aa",role:2,observations:1,observers:1,last_seen:"2026-10-29T00:00:00Z",name:"=WEBSERVICE(\"https://example.invalid\")"}]);
    expect(csv).toContain("'=WEBSERVICE");
    expect(csv).not.toContain(";=WEBSERVICE");
  });
});
