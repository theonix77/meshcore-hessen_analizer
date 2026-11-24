import {describe,expect,it} from "vitest";
import {collateLocalNeighbourPages,filterLocalNeighbourEvidence,localNeighbourEvidenceCsv,
 type NeighbourEvidencePage} from "./localNeighbourEvidence";

const repeater="00".repeat(32);
const shared="aabbccddeeff";
const contacts=[
 {key:shared+"11".repeat(26),name:"Repeater A",type:2},
 {key:shared+"22".repeat(26),name:"Repeater B",type:2},
 {key:"112233445566"+"33".repeat(26),name:"=HYPERLINK(\"https://test.invalid\")",type:2},
];
const entry=(prefix:string,snr:number)=>({publicKeyPrefix:prefix,heardSecondsAgo:35,snr});
function page(at:string,offset:number,total:number,neighbours:ReturnType<typeof entry>[]):NeighbourEvidencePage{
 return {at,key:repeater,result:{total,offset,order:2,prefixBytes:6,requestedCount:20,neighbours}};
}

describe("seitenübergreifender, browserlokaler GET_NEIGHBOURS-Bericht",()=>{
 it("verbindet nur die abgefragten Positionen und verwechselt eine 6-Byte-Kollision nie mit einem eindeutigen Repeater",()=>{
  const pages=[
   page("2026-11-24T09:00:00.000Z",0,4,[entry(shared,1),entry("112233445566",2)]),
   page("2026-11-24T09:01:00.000Z",2,4,[entry("abcdef012345",3),entry(shared,4)]),
  ];
  const result=collateLocalNeighbourPages(pages,contacts,repeater,2,6);
  expect(result.pages).toBe(2);
  expect(result.completePositions).toBe(true);
  expect(result.rows.map(r=>r.position)).toEqual([0,1,2,3]);
  expect(result.rows[0].assignment).toBe("ambiguous");
  expect(result.rows[0].matches.map(m=>m.name)).toEqual(["Repeater A","Repeater B"]);
  expect(result.rows[1].assignment).toBe("unique");
  expect(result.rows[2].assignment).toBe("unknown");
  expect(filterLocalNeighbourEvidence(result.rows,"hyperlink","unique")).toHaveLength(1);
  expect(filterLocalNeighbourEvidence(result.rows,"","ambiguous")).toHaveLength(2);
 });
 it("meldet nicht geladene Bereiche und niemals vollständige Netzabdeckung",()=>{
  const result=collateLocalNeighbourPages([
   page("2026-11-24T09:00:00.000Z",2,7,[entry(shared,0)]),
  ],contacts,repeater,2,6);
  expect(result.completePositions).toBe(false);
  expect(result.missing).toEqual([{from:0,to:1},{from:3,to:6}]);
  expect(result.reportedTotal).toBe(7);
 });
 it("markiert unterschiedliche Gesamtzahlen und überlappende zeitversetzte Seiten",()=>{
  const older=page("2026-11-24T09:00:00.000Z",0,2,[entry(shared,0)]);
  const newer=page("2026-11-24T09:05:00.000Z",0,3,[entry("112233445566",5)]);
  const result=collateLocalNeighbourPages([newer,older],contacts,repeater,2,6);
  expect(result.conflictingTotals).toBe(true);
  expect(result.reportedTotal).toBeNull();
  expect(result.completePositions).toBe(false);
  expect(result.overlappingPages).toBe(true);
  expect(result.rows).toHaveLength(1);
  expect(result.rows[0].prefix).toBe("112233445566");
  expect(result.rows[0].at).toBe(newer.at);
 });
 it("mischt keine verschiedenen Repeater, Sortierungen oder Präfixbreiten",()=>{
  const base=page("2026-11-24T09:00:00.000Z",0,1,[entry(shared,1)]);
  const wrongKey={...base,key:"ff".repeat(32)};
  const wrongOrder={...base,result:{...base.result,order:1 as const}};
  const wrongWidth={...base,result:{...base.result,prefixBytes:8}};
  const result=collateLocalNeighbourPages([base,wrongKey,wrongOrder,wrongWidth],contacts,repeater,2,6);
  expect(result.pages).toBe(1);
  expect(result.rows).toHaveLength(1);
 });
 it("verhindert Formel-Injektion in Namen beim CSV-Export",()=>{
  const result=collateLocalNeighbourPages([
   page("2026-11-24T09:00:00.000Z",0,1,[entry("112233445566",1)]),
  ],contacts,repeater,2,6);
  const csv=localNeighbourEvidenceCsv(result.rows);
  expect(csv).toContain("\"'=HYPERLINK");
  expect(csv).toContain("sample_at;neighbour_prefix");
  expect(csv.split("\r\n")).toHaveLength(2);
 });
});
