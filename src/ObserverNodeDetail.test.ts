import{describe,expect,it}from"vitest";
import{duration}from"./ObserverNodeDetail";

describe("Observer-Node-Analyse",()=>{
  it("formatiert lange Empfangspausen ohne Online-Behauptung",()=>{
    expect(duration((26*60+5)*60_000)).toBe("1 T 2 Std.");
    expect(duration(35*60_000)).toBe("35 Min.");
  });
});
