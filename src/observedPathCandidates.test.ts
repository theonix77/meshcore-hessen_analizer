import {describe,expect,it} from "vitest";
import {compareObservedPaths,observedPathCandidateCsv} from "./observedPathCandidates";

describe("Belegbasierte Pfadvarianten ohne erfundene Funkstrecke",()=>{
 it("erkennt gemeinsame Präfixe nur bei gleicher Breite und öffentlicher Hashfolge",()=>{
  expect(compareObservedPaths(["aa","BB"],["AA","bb","cc"])).toMatchObject({relation:"anchor-prefix",sharedPrefixHops:2});
  expect(compareObservedPaths(["aa","bb","cc"],["aa","bb"])).toMatchObject({relation:"candidate-prefix",sharedPrefixHops:2});
  expect(compareObservedPaths(["aa","bb"],["aa","cc"])).toMatchObject({relation:"different",sharedPrefixHops:1});
  expect(compareObservedPaths(["aa"],["aa"])).toMatchObject({relation:"same",sharedPrefixHops:1});
 });
 it("meldet unterschiedliche Hashbreite oder fehlende Pfade als nicht vergleichbar",()=>{
  for(const path of [[],["aabb"],["??"],["aa","bbbb"]]){
   expect(compareObservedPaths(["aa","bb"],path)).toMatchObject({relation:"incomparable",sharedPrefixHops:0});
  }
 });
 it("schützt OBSERVER-Kennungen im heruntergeladenen CSV gegen Formel-Injektion",()=>{
  const csv=observedPathCandidateCsv(["aa"],[{
   id:"9007199254740993",observer_id:'=HYPERLINK("https://example.invalid")',
   received_at:"2026-10-29T10:00:00Z",offset_ms:100,exact_frame:false,path_hashes:["aa","bb"],
  }]);
  expect(csv).toContain('"\'=HYPERLINK(""https://example.invalid"")"');
  expect(csv).toContain('"Ankerfolge ist Präfix des Kandidaten"');
  expect(csv).not.toContain("packet_payload");
  expect(csv).toContain("receipt_id");
  expect(csv).toContain("9007199254740993");
  expect(csv.split("\r\n")).toHaveLength(2);
 });
});
