import { describe, expect, it } from "vitest";
import { bucketizeLiteScope, liteScopeSignalDistribution } from "./litescopeStats";
import type { LocalEvent } from "./node";

const make = (id:string, provenance:"local"|"imported"|"unknown", snr?:number, rssi?:number):LocalEvent => ({
  id, at:"2026-10-27T12:00:00Z",
  type: provenance==="imported"?"Import":"RX",
  source: provenance==="local"?"Lokaler Companion":provenance==="imported"?
    "Lokale Aufzeichnung (nicht live verifiziert)":"Unbekannt",
  provenance, detail:"Metadaten", snr, rssi,
});
describe("liteScope signal histogram MIT integration", () => {
  it("creates equal-width bins and clamps to the edges", () => {
    const result=bucketizeLiteScope([-10,0,5,10,100],0,10,2);
    expect(result.map(x=>x.count)).toEqual([1,4]);
    expect(result[0]).toMatchObject({lower:0,upper:5});
    expect(result[1]).toMatchObject({lower:5,upper:10});
  });
  it("ignores nonfinite observations without NaN bins", () => {
    expect(bucketizeLiteScope([NaN,Infinity,-Infinity,1],0,4,4)
      .map(x=>x.count)).toEqual([0,1,0,0]);
  });
  it("rejects invalid histogram configurations", () => {
    for(const [min,max,count] of [[0,0,2],[1,0,2],[0,1,0],[0,1,100],[NaN,5,2]])
      expect(()=>bucketizeLiteScope([1],min,max,count)).toThrow();
  });
  it("separates local reception from unverified imported events",()=>{
    const events=[
      make("a","local",-7,-90),
      make("b","imported",20,-70),
      make("c","unknown",3,-87),
      make("d","local",undefined,undefined),
      make("e","local",NaN,Number.POSITIVE_INFINITY),
      make("f","local",33,-141),
    ];
    const local=liteScopeSignalDistribution(events,"snr","local");
    expect(local.included).toBe(1);
    expect(local.excluded).toBe(3);
    expect(local.buckets.reduce((sum,b)=>sum+b.count,0)).toBe(1);
    const imported=liteScopeSignalDistribution(events,"snr","imported");
    expect(imported.included).toBe(1);
    expect(imported.excluded).toBe(0);
    const rssi=liteScopeSignalDistribution(events,"rssi","local");
    expect(rssi.included).toBe(1);
  });
  it("never uses station IDs, raw packet payloads or path data",()=>{
    const events=[{...make("evt","local",0,-110),
      packet: {route:"Flood",hashes:["aa"],width:1,type:1,version:1,scopes:[],payloadBytes:100}}] as LocalEvent[];
    const data=liteScopeSignalDistribution(events,"snr","local");
    const json=JSON.stringify(data);
    expect(data.included).toBe(1);
    expect(json).not.toContain("evt");
    expect(json).not.toContain("aa");
    expect(json).not.toContain("payload");
  });
});
