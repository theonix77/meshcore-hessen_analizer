import{expect,it}from"vitest";
import{observerTraceCsv}from"./observerTraceCsv";
it("exportiert exakt geladene TRACE-Belege formelsicher",()=>{
 const csv=observerTraceCsv(77,[{id:"9",observer_id:"=observer",region:"HE",received_at:"2026-10-31T10:00:00Z",packet_fingerprint:"aabb",hash_size:2,hop_count:2,path_hashes:["aa","bb"],forwarded_snr_db:[-2,3.75],rssi:-90,snr:7}]);
 expect(csv).toContain('"trace_tag";"observation_id"');expect(csv).toContain('"77";"9"');expect(csv).toContain("'=observer");expect(csv).toContain("aa bb");expect(csv).toContain("forwarded_snr_db");expect(csv).toContain("[-2,3.75]");
});
