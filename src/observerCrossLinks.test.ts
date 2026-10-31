import{describe,expect,it}from"vitest";
import{observerLinkTarget,verifiedAdvertNodeTarget}from"./observerCrossLinks";

describe("geschützte Observer-Querverweise",()=>{
 it("öffnet nur signaturgeprüfte vollständige ADVERT-Identitäten",()=>{
  const id="ab".repeat(32);
  expect(verifiedAdvertNodeTarget({advert_node_id:id,advert_verified:true})).toBe(id);
  expect(verifiedAdvertNodeTarget({advert_node_id:id,advert_verified:false})).toBeNull();
  expect(verifiedAdvertNodeTarget({advert_node_id:"ab12",advert_verified:true})).toBeNull();
 });
 it("weist leere oder überlange Observer-Ziele zurück",()=>{
  expect(observerLinkTarget({observer_id:"obs-hessen",region:"HE"})).toEqual({observerId:"obs-hessen",region:"HE"});
  expect(observerLinkTarget({observer_id:""})).toBeNull();
  expect(observerLinkTarget({observer_id:"x".repeat(129)})).toBeNull();
  expect(observerLinkTarget({observer_id:"ok",region:"x".repeat(33)})).toBeNull();
 });
});
