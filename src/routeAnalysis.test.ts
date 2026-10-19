import { it, expect } from "vitest";
import { analyzeHashes, packetTypeCounts } from "./routeAnalysis";
import type { LocalEvent } from "./node";
const frame=(route:string,hashes:string[])=>({packet:{route,hashes,scopes:[],payloadBytes:0,width:1,version:1,type:1}}) as Pick<LocalEvent,"packet">;
it("identifiziert lokale eindeutige, unbekannte und kollidierende Repeater-Hashkandidaten ohne Routingnachweis", () => {
  const a="ab"+"00".repeat(31),b="ab"+"11".repeat(31),c="cd"+"22".repeat(31);
  const insights=analyzeHashes([frame("Flood",["ab","cd","ef"]),frame("Direct",["ab"])],[{key:a,name:"A"},{key:b,name:"B"},{key:c,name:"C"}]);
  expect(insights[0]).toMatchObject({hash:"ab",packets:2,confidence:"mehrdeutig"});
  expect(insights.find(x=>x.hash==="cd")).toMatchObject({confidence:"lokaler-kennungsabgleich"});
  expect(insights.find(x=>x.hash==="ef")).toMatchObject({confidence:"unbekannt"});
});
it("zählt ausschließlich tatsächlich verfügbare Pakete",()=>{
 expect(packetTypeCounts([frame("Flood",[]),frame("Direct",[]),frame("Flood",[]),{packet:undefined}])).toEqual([{route:"Flood",count:2},{route:"Direct",count:1}]);
 expect(analyzeHashes([],[])).toEqual([]);
});
