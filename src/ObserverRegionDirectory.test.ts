import{expect,it}from "vitest";
import{regionDirectoryCsv,validateRegionDirectory}from "./ObserverRegionDirectory";
const row={key:"HE",receipts:2,observers:2,verified_nodes:1,first_seen:"2026-10-28T10:00:00Z",last_seen:"2026-10-28T11:00:00Z",receipt_id:"9007199254740999"};
const result={source:"admin_observer_metadata" as const,hours:24,since:"2026-10-28T00:00:00Z",until:"2026-10-29T00:00:00Z",regions:[row],observers:[],nodes:[],regions_truncated:true,observers_truncated:false,nodes_truncated:false};
it("validiert getrennte Regionen und exakte Beleg-IDs; CSV kennzeichnet Begrenzungen",()=>{
 expect(validateRegionDirectory(result,24).regions[0].receipt_id).toBe("9007199254740999");
 expect(regionDirectoryCsv(result)).toContain("WEITERE GRUPPEN NICHT EXPORTIERT");
 expect(regionDirectoryCsv(result)).toContain("9007199254740999");
 expect(()=>validateRegionDirectory({...result,regions:[{...row,verified_nodes:3}]},24)).toThrow();
 expect(()=>validateRegionDirectory({...result,region:"HE"},24)).toThrow();
});
