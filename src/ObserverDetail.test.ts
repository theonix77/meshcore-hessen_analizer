import{describe,expect,it}from"vitest";
import{observerDetailCsv}from"./ObserverDetail";

describe("Observer-Detail-Export",()=>{
  it("schützt tabellarische Werte vor Tabellenkalkulationsformeln",()=>{
    const csv=observerDetailCsv({source:"admin_observer_metadata",observer_id:"=CMD()",region:"HE",window_hours:24,first_seen:"2026-10-29T00:00:00Z",last_seen:"2026-10-29T01:00:00Z",count:1,unique_packets:1,clock_samples:0,hourly:[],packet_profiles:[],recent_packets:[],recent_packets_truncated:false,broker_sources:[],verified_nodes:[],verified_nodes_truncated:false,coverage_points:[{id:"+FORMULA",role:2,latitude:50,longitude:8,observations:1,first_seen:"2026-10-29T00:00:00Z",last_seen:"2026-10-29T01:00:00Z"}],coverage_points_truncated:false,evidence:"Test"});
    expect(csv).toContain("'=CMD()");
    expect(csv).not.toContain(";=CMD();");
    expect(csv).toContain("'+FORMULA");
    expect(csv).toContain('"Breitengrad";"Längengrad"');
    expect(csv).toContain("Paketbeleg-ID");
    expect(csv).toContain(';"50";"8"');
  });
  it("exportiert den vollständigen 64-Bit-Empfangscursor ohne Zahlkonvertierung",()=>{
    const receipt="9007199254740993";
    const csv=observerDetailCsv({
      source:"admin_observer_metadata",observer_id:"HE-A",region:"HE",window_hours:24,
      first_seen:"2026-10-29T00:00:00Z",last_seen:"2026-10-29T01:00:00Z",
      count:1,unique_packets:1,clock_samples:0,hourly:[],packet_profiles:[],
      recent_packets:[{id:receipt,received_at:"2026-10-29T00:00:00Z",packet_fingerprint:"a".repeat(64)}],
      recent_packets_truncated:false,broker_sources:[],verified_nodes:[],verified_nodes_truncated:false,
      coverage_points:[],coverage_points_truncated:false,evidence:"Test"
    });
    expect(csv).toContain("Paketbeleg-ID");
    expect(csv).toContain(receipt);
    const lines=csv.split("\r\n").map(line=>line.split(";"));
    expect(lines[0]?.length).toBe(lines[1]?.length);
    expect(lines[0]?.length).toBe(lines[2]?.length);
  });
});
