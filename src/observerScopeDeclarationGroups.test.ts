import {describe,it,expect} from "vitest";
import {scopeDeclarationGroups,type ScopeSelfReport} from "./observerScopeDeclarationGroups";
const now=Date.parse("2026-01-01T10:00:00Z");
const base:ScopeSelfReport={repeater_id:"a".repeat(64),region:"HE",broker_source:"one",reported_at:"2026-01-01T09:30:00Z",reported_scope_names:["HE"],name_case_preserved:true,reported_wildcard:true};
describe("named scope self-declarations",()=>{
 it("keeps exact case and disagreements separate",()=>{
  const results=scopeDeclarationGroups([base,{...base,broker_source:"two",reported_scope_names:["he"],reported_wildcard:false}],"HE",1,now);
  expect(results[0].state).toBe("conflicting");expect(results[0].wildcard).toBe("conflicting");
  expect(scopeDeclarationGroups([base],"he",1,now)[0].state).toBe("not_listed");
 });
 it("does not interpret legacy names or out-of-window reports",()=>{
  expect(scopeDeclarationGroups([{...base,name_case_preserved:false}],"HE",1,now)[0].state).toBe("unknown");
  expect(scopeDeclarationGroups([{...base,reported_at:"2026-01-01T08:00:00Z"}],"HE",1,now)).toEqual([]);
  expect(scopeDeclarationGroups([base],"*",1,now)).toEqual([]);
 });
});
