import{describe,expect,it}from"vitest";
import{packetPathResolutionCsv}from"./packetPathResolutionCsv";
describe("Paketpfad-Auflösung",()=>{
 it("exportiert jede Kollision und schützt Namen",()=>{
  const csv=packetPathResolutionCsv([{hash:"aa",state:"ambiguous",matches:[{id:"1".repeat(64),name:"=FORMEL"},{id:"2".repeat(64),name:"B"}]}],false);
  expect(csv.split("\r\n")).toHaveLength(3);
  expect(csv).toContain("ambiguous");
  expect(csv).toContain("'=FORMEL");
 });
 it("kennzeichnet einen begrenzten Katalog ohne Scheineindeutigkeit",()=>{
  const csv=packetPathResolutionCsv([{hash:"bb",state:"limited",matches:[]}],true);
  expect(csv).toContain("limited");
  expect(csv).toContain("true");
 });
});
