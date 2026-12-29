import {describe,expect,it} from "vitest";
import {parseEvidenceRows,validateEvidenceCatalog} from "./observerEvidenceCatalog";
const row={observer_id:"HE-A",lat:50.5,lon:8.5,source:"Synthetische Freigabe",verified_on:"2025-01-01"};
describe("zentraler freigegebener Analysedatenkatalog",()=>{
 it("validiert Typ, Herkunft und Gültigkeit vor Übernahme",()=>{
  const result={kind:"geo",revision:"a".repeat(32),expires_at:new Date(Date.now()+3600000).toISOString(),rows:[row]};
  expect(validateEvidenceCatalog("geo",result).rows).toEqual([row]);
  expect(()=>validateEvidenceCatalog("rf",result)).toThrow();
  expect(()=>validateEvidenceCatalog("geo",{...result,expires_at:"2020-01-01T00:00:00Z"})).toThrow();
  expect(()=>validateEvidenceCatalog("geo",{...result,rows:[{...row,lat:120}]})).toThrow();
 });
 it("lässt leere serverseitige Kataloge, aber keinen leeren importierten Katalog zu",()=>{
  expect(validateEvidenceCatalog("geo",{kind:"geo",revision:"",rows:[]}).rows).toEqual([]);
  expect(()=>parseEvidenceRows("geo","[]")).toThrow();
  expect(()=>validateEvidenceCatalog("geo",{kind:"geo",revision:"",rows:[row]})).toThrow();
 });
});
