import{describe,expect,it}from"vitest";
import{comparisonSegments}from"./ObserverComparison";

describe("Beacon-kompatibler Observervergleich",()=>{
  it("berechnet disjunkte Anteile der Paket-Vereinigungsmenge",()=>{
    const parts=comparisonSegments({total_packets:10,only_a:2,both:5,only_b:3});
    expect(parts.map(x=>x.percent)).toEqual([20,50,30]);
    expect(parts.reduce((sum,x)=>sum+x.count,0)).toBe(10);
  });
});
