import {describe,expect,it} from "vitest";
import {validateMHCPage} from "./mhcHistoryPage";

const make=()=>({
 sessions:[{
  id:"a".repeat(32),label:"Autorisierter Test",
  starts_at:"2026-10-29T15:00:00Z",ends_at:"2026-10-29T15:10:00Z",
  status:"finished",receipts:1,paths_truncated:false,
  expected_observers:["HE-A"],observers:[{observer_id:"HE-A",status:"observed",receipts:1,
   average_rssi:-90.5,average_snr:6,first_seen:"2026-10-29T15:03:00Z"}],
  paths:[{path:["aa","1234","123456","12345678"],receipts:1,observers:1}],
 }],has_more:false,next_cursor:"0",
});
describe("Geschützte MHC-Historie",()=>{
 it("validiert reale verschachtelte Daten vor Anzeige und CSV",()=>{
  expect(validateMHCPage(make()).sessions).toHaveLength(1);
 });
 it("weist abgeschnittene Antworten, fehlerhafte Pfade und ungültige Status zurück",()=>{
  for(const bad of [
   {...make(),has_more:true,next_cursor:"0"},
   {...make(),next_cursor:1},
   {...make(),sessions:[{...make().sessions[0],observers:[null]}]},
   {...make(),sessions:[{...make().sessions[0],paths:[{path:["garbage"],receipts:1,observers:1}]}]},
   {...make(),sessions:[{...make().sessions[0],paths_truncated:"false"}]},
   {...make(),sessions:[{...make().sessions[0],status:"authenticated"}]},
   {...make(),sessions:[{...make().sessions[0],receipts:NaN}]},
  ])expect(()=>validateMHCPage(bad)).toThrow(/unvollständig|widersprüchlich/);
 });
 it("validiert öffentliche Scope-Belege, Mehrdeutigkeit und historische Unbekannte",()=>{
  const base=make(), session=base.sessions[0];
  const entry={observer_id:"HE-A",receipts:1,state:"ambiguous",names:["#HE","#he"]};
  expect(validateMHCPage({...base,sessions:[{...session,scopes:[entry],scopes_truncated:false}]}).sessions[0].scopes).toEqual([entry]);
  for(const scope of [{...entry,state:"candidate"},{...entry,names:["#HE","$secret"]},{...entry,names:["#HE","#HE"]},{...entry,state:"not_present"}, {...entry,receipts:0}]){
   expect(()=>validateMHCPage({...base,sessions:[{...session,scopes:[scope],scopes_truncated:false}]})).toThrow();
  }
 });
 it("behält den BIGINT-Cursor verlustfrei als dezimale Zeichenfolge",()=>{
  const page={sessions:[],has_more:true,next_cursor:"18446744073709551615"};
  expect(validateMHCPage(page).next_cursor).toBe("18446744073709551615");
 });
});
