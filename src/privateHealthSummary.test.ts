import {describe,expect,it} from "vitest";
import {privateHealthSummaryHtml} from "./privateHealthSummary";

describe("Privacy: lokale, aggregierte MHC-Berichtsdatei",()=>{
 it("enthält ausschließlich aggregierte Quoten und keine Identifikatoren oder Texte",()=>{
  const html=privateHealthSummaryHtml({
   id:"secret-session-id",label:"TOP-SECRET=1",status:"beobachtet",
   starts_at:"2026-10-29T12:00:00Z",ends_at:"2026-10-29T12:03:00Z",
   expected_observers:["SECRET_OBSERVER_A","B"],
   observers:[
    {observer_id:"SECRET_OBSERVER_A",status:"beobachtet",receipts:23},
    {observer_id:"B",status:"nicht beobachtet",receipts:0},
   ],
  });
  expect(html).toContain("50 %");
  expect(html).toContain("Mit passendem Paketempfang");
  for(const forbidden of ["TOP-SECRET","SECRET_OBSERVER_A","secret-session-id","observer_id","packet_fingerprint","<script"]){
   expect(html).not.toContain(forbidden);
  }
  expect(html).toContain("default-src &#39;none&#39;".replaceAll("&#39;","'"));
 });
 it("markiert Inhaltskandidaten ohne Empfängeridentitäten im offline Bericht",()=>{
  const result=privateHealthSummaryHtml({
    id:"private",label:"confidential",starts_at:"2026-10-29T12:00:00Z",
    ends_at:"2026-10-29T12:02:00Z",status:"beobachtet",match_mode:"content",
    expected_observers:["observer-top-secret"],
    observers:[{observer_id:"observer-top-secret",status:"beobachtet",receipts:1}],
  });
  expect(result).toContain("nur Beobachtungskandidat, kein Weiterleitungsbeweis");
  expect(result).not.toContain("observer-top-secret");
  expect(result).not.toContain("confidential");
 });
 it("schreibt ohne definierte Zielgruppe keine erfundene Prozentzahl",()=>{
  const html=privateHealthSummaryHtml({
   id:"x",label:"",starts_at:"",ends_at:"",status:"nicht bestimmbar",
   expected_observers:[],observers:[{observer_id:"private",status:"beobachtet",receipts:1}],
  });
  expect(html).toContain("Keine Zielgruppe definiert");
  expect(html).toContain("Nicht bestimmbar");
  expect(html).not.toContain("private");
 });
});
