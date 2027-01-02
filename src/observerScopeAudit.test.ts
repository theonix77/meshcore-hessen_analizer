import {expect,it} from "vitest";
import {evaluateScope,parseScopeDeclarations,type ScopeAnchor} from "./observerScopeAudit";
const id="ab".repeat(32),start=Date.parse("2026-12-29T00:00:00Z"),until=start+3600000;
const declaration={repeater_id:id,source:"Autorisierte Repeater-Konfiguration",declared_at:"2026-12-29T00:00:00Z",scope_codes:["1234","abcd"],wildcard:false,observation_ids:["9007199254740993","2","3"]};
const anchor:ScopeAnchor={anchor_id:declaration.observation_ids[0],anchor_received_at:"2026-12-29T00:30:00Z",packet_version:0,packet_type:5,route_type:0,transport_code1:"1234",scope_state:"unresolved",path_resolution_limited:false,path_hashes:["ab"],path_resolutions:[{hash:"ab",state:"unique",matches:[{id,prefix_evidence:"full_prefix_match"}]}]};
it("verwendet exakt autorisierte IDs und valide deklarierte Codes",()=>{
 expect(parseScopeDeclarations(JSON.stringify([declaration]),until)).toEqual([declaration]);
 for(const rows of [[declaration,declaration],[{...declaration,scope_codes:["123"]}],[{...declaration,observation_ids:["18446744073709551616"]}],[{...declaration,wildcard:"false"}]]){
  expect(()=>parseScopeDeclarations(JSON.stringify(rows),until)).toThrow();
 }
});
it("trennt beobachtete Scope-Codes, Wildcard-Prüfhinweise und fehlende Belege",()=>{
 const refs=new Map<string,ScopeAnchor>([[anchor.anchor_id,anchor],["2",{...anchor,anchor_id:"2",route_type:1,scope_state:"unscoped"}]]);
 const r=evaluateScope(declaration,refs,start,until);
 expect(r.observed_codes).toEqual(["1234"]);expect(r.not_observed).toEqual(["abcd"]);expect(r.wildcard_hint).toBe(true);expect(r.excluded).toBe(1);
});
it("verweigert begrenzte, mehrdeutige, veraltete und Direct-Pfad-Belege",()=>{
 for(const a of [{...anchor,path_resolution_limited:true},{...anchor,path_resolutions:[{...anchor.path_resolutions[0],state:"ambiguous"}]},{...anchor,anchor_received_at:"2026-12-28T23:59:00Z"},{...anchor,route_type:2},{...anchor,packet_version:1},{...anchor,packet_type:9}]){
  expect(evaluateScope(declaration,new Map([[anchor.anchor_id,a]]),start,until).comparable).toBe(0);
 }
});
