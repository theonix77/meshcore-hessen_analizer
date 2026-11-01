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

 it("kennzeichnet mögliche Kurzpräfix-Kandidaten, ohne Eindeutigkeit zu behaupten",()=>{
  const csv=packetPathResolutionCsv([{
   hash:"f1e299",state:"ambiguous",matches:[
    {id:"a".repeat(64),prefix_evidence:"full_prefix_match",name:"Mit 3 Byte belegt"},
    {id:"b".repeat(64),prefix_evidence:"short_prefix_possible",name:"Nur 1 Byte bekannt"}
   ]
  }],false);
  expect(csv).toContain("prefix_evidence");
  expect(csv).toContain("full_prefix_match");
  expect(csv).toContain("short_prefix_possible");
  expect(csv).not.toContain(";unique;");
 });
 it("markiert fehlende Präfixbelege als unzureichend statt eindeutig",()=>{
  const csv=packetPathResolutionCsv([{hash:"f1e299",state:"insufficient_prefix",matches:[]}],false);
  expect(csv).toContain("insufficient_prefix");
 });
});
