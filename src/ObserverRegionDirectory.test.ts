import{expect,it}from "vitest";
import{regionDirectoryCsv,validateRegionDirectory,regionSignalCsv,regionPathCsv,regionTrafficCsv,regionNodeRoleCsv}from "./ObserverRegionDirectory";
const row={key:"HE",receipts:2,observers:2,verified_nodes:1,first_seen:"2026-10-28T10:00:00Z",last_seen:"2026-10-28T11:00:00Z",receipt_id:"9007199254740999"};
const globalSignal={samples:2,missing_or_invalid:1,minimum:0,maximum:0,mean:0,buckets:[{lower:0,upper:5,count:2}]};
const result={source:"admin_observer_metadata" as const,hours:24,since:"2026-10-28T00:00:00Z",until:"2026-10-29T00:00:00Z",regions:[row],observers:[{...row,key:"HE-A",receipts:1,observers:1,receipt_id:"1"},{...row,key:"HE-B",receipts:1,observers:1,receipt_id:"2"},{...row,key:"RP-B",receipts:1,observers:1,receipt_id:"3"}],observer_regions:[{observer_id:"HE-A",regions:[{region:"HE",receipts:1}],truncated:false},{observer_id:"HE-B",regions:[{region:"HE",receipts:1}],truncated:false},{observer_id:"RP-B",regions:[{region:"RP",receipts:1}],truncated:false}],nodes:[],regions_truncated:true,observers_truncated:false,nodes_truncated:false,node_roles:[{role:2,nodes:1}],rssi_distribution:{...globalSignal,buckets:[{lower:0,upper:10,count:2}]},snr_distribution:globalSignal,traffic_overview:{total:3,unique_frames:2,observers:3,region_groups:2,hourly:[{hour:"2026-10-28T10:00:00Z",receipts:3,unique_frames:2,observers:3,rssi_samples:2,snr_samples:2,average_rssi:0,average_snr:0}],regions:[{region:"HE",hour:"2026-10-28T10:00:00Z",receipts:2}]}};
it("validiert getrennte Regionen und exakte Beleg-IDs; CSV kennzeichnet Begrenzungen",()=>{
 expect(validateRegionDirectory(result,24).regions[0].receipt_id).toBe("9007199254740999");
 expect(regionDirectoryCsv(result)).toContain("WEITERE GRUPPEN NICHT EXPORTIERT");
 expect(regionDirectoryCsv(result)).toContain("9007199254740999");
 expect(()=>validateRegionDirectory({...result,regions:[{...row,verified_nodes:3}]},24)).toThrow();
 expect(()=>validateRegionDirectory({...result,region:"HE"},24)).toThrow();
});

it("prüft die regionalen Verteilungsgrenzen und exportiert das tatsächliche Stundenprofil",()=>{
 const d={samples:2,missing_or_invalid:0,minimum:0,maximum:3.75,mean:1.875,buckets:[{lower:0,upper:5,count:2}]};
 const r={...result,traffic_overview:undefined,observer_regions:undefined,observers:result.observers.slice(0,2),region:"HE",rssi_distribution:{...d,buckets:[{lower:0,upper:10,count:2}]},snr_distribution:d,hourly:[{hour:"2026-10-28T10:00:00Z",receipts:2,unique_frames:1,observers:2,rssi_samples:2,snr_samples:2,average_rssi:1.875,average_snr:1.875}],path_distribution:{hashed:1,empty:0,trace:1,unclassified:0,widths:[{value:2,receipts:1}],lengths:[{value:2,receipts:1}],hourly:[{hour:"2026-10-28T10:00:00Z",hashed:1,empty:0,trace:1,unclassified:0,multi_byte:1}]}};
 expect(validateRegionDirectory(r,24,"HE").hourly).toHaveLength(1);
 expect(regionSignalCsv(r)).toContain("Eindeutige Frames in Stunde");
 expect(regionSignalCsv(r)).toContain("RSSI-Messwerte");
 expect(()=>validateRegionDirectory({...r,hourly:[{...r.hourly[0],rssi_samples:1}]},24,"HE")).toThrow();
 expect(regionPathCsv(r)).toContain("Mehrbytepfade");
 expect(()=>validateRegionDirectory({...r,path_distribution:{...r.path_distribution,hashed:2}},24,"HE")).toThrow();
 expect(()=>validateRegionDirectory({...r,snr_distribution:{...d,samples:3}},24,"HE")).toThrow();
});

it("vergleicht alle Empfangsregionen in derselben UTC-Stunde und kennzeichnet abgeschnittene Einzelserien",()=>{
 expect(validateRegionDirectory(result,24).traffic_overview?.total).toBe(3);
 expect(regionTrafficCsv(result)).toContain("Gesamtzeitraum");
 expect(regionNodeRoleCsv(result)).toContain("Repeater");
 expect(regionTrafficCsv(result)).toContain("Weitere Regionen nicht einzeln aufgeschlüsselt");
 expect(()=>validateRegionDirectory({...result,regions_truncated:false},24)).toThrow();
 expect(()=>validateRegionDirectory({...result,traffic_overview:{...result.traffic_overview,regions:[...result.traffic_overview.regions,...result.traffic_overview.regions]}},24)).toThrow();
 expect(()=>validateRegionDirectory({...result,traffic_overview:{...result.traffic_overview,total:2}},24)).toThrow();
});

it("verweigert überlange oder außerhalb des Zeitfensters liegende Serverantworten",()=>{
 expect(()=>validateRegionDirectory({...result,until:"2026-11-29T00:00:00Z"},24)).toThrow();
 expect(()=>validateRegionDirectory({...result,traffic_overview:{...result.traffic_overview,hourly:[{...result.traffic_overview.hourly[0],hour:"2026-11-29T00:00:00Z"}]}},24)).toThrow();
});

it("verbindet die exakte globale Observer-Rangliste mit den belegten Regionen",()=>{
 const valid=validateRegionDirectory(result,24);expect(valid.observers).toHaveLength(3);
 expect(regionDirectoryCsv(valid)).toContain("Observer-Regionsbeleg");
 expect(()=>validateRegionDirectory({...result,observer_regions:result.observer_regions.slice(0,2)},24)).toThrow();
 expect(()=>validateRegionDirectory({...result,observer_regions:[{...result.observer_regions[0],regions:[{region:"HE",receipts:2}]},...result.observer_regions.slice(1)]},24)).toThrow();
});
