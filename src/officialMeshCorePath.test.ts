import { describe, expect, it } from "vitest";
import { meshCorePathFromBytes } from "./officialMeshCorePath";
import { packet } from "./protocol";

describe("official meshcore.js MIT MeshCorePath adapter", () => {
  it("parses one-byte public packet path",()=>{
    expect(meshCorePathFromBytes(new Uint8Array([0xab,0xcd]),2)).toEqual({
      hashSize:1,hashCount:2,hashes:["ab","cd"],
    });
  });
  it("parses two- and three-byte hash codes without conflating trace widths",()=>{
    expect(meshCorePathFromBytes(new Uint8Array([0xab,0xcd,0xef,0x01]),0x42)).toEqual({
      hashSize:2,hashCount:2,hashes:["abcd","ef01"],
    });
    expect(meshCorePathFromBytes(new Uint8Array([0x01,0x02,0x03]),0x81)).toEqual({
      hashSize:3,hashCount:1,hashes:["010203"],
    });
  });
  it("rejects truncated data, reserved sizes and oversized paths",()=>{
    expect(()=>meshCorePathFromBytes(new Uint8Array([0xab]),0x02)).toThrow();
    expect(()=>meshCorePathFromBytes(new Uint8Array([0xab]),0xff)).toThrow();
    expect(()=>meshCorePathFromBytes(new Uint8Array(65),0x41)).toThrow();
    expect(()=>meshCorePathFromBytes(new Uint8Array(64),0x43)).toThrow();
  });
  it("supports empty public path and rejects untrusted inputs",()=>{
    expect(meshCorePathFromBytes(new Uint8Array(0),0)).toEqual({
      hashSize:1,hashCount:0,hashes:[],
    });
    expect(()=>meshCorePathFromBytes(new Uint8Array(0),-1)).toThrow();
    expect(()=>meshCorePathFromBytes(new Uint8Array(0),Infinity)).toThrow();
    expect(()=>meshCorePathFromBytes(new Uint8Array(0),256)).toThrow();
  });
  it("feeds actual packet() path hashes used by Routing and Monitor",()=>{
    const frame=new Uint8Array([0x01,0x02,0xab,0xcd,0x99]); // Flood + 2 x one-byte hashes
    const result=packet(frame);
    expect(result.hashes).toEqual(["ab","cd"]);
    expect(result.payloadBytes).toBe(1);
  });
});
