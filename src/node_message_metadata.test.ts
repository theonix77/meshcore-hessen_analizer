import {describe,expect,it} from "vitest";
import {NodeClient} from "./node";
import {officialMeshCoreConstants as Official} from "./officialMeshCoreConstants";

describe("manueller Nachrichten-Metadatenpfad",()=>{
 it("übernimmt nur erlaubte Metadaten in den lokalen Monitor",()=>{
  const node=new NodeClient();
  const secret="nicht-speichern";
  const text=[...new TextEncoder().encode(secret)];
  node.receive(new Uint8Array([
   Official.ResponseCodes.ContactMsgRecvV3,
   0xf4,0,0,
   1,2,3,4,5,6,
   3,0,
   1,0,0,0,
   ...text,
  ]));
  const event=node.events[0];
  expect(event.type).toBe("Kontakt-Nachrichtenmetadaten");
  expect(event.snr).toBe(-3);
  expect(event.detail).toContain(text.length+" Inhaltsbyte");
  expect(event.detail).not.toContain(secret);
  expect(JSON.stringify(event)).not.toContain("010203040506");
 });
 it("erzeugt für das Ende der Gerätewarteschlange kein Scheinereignis",()=>{
  const node=new NodeClient();
  node.receive(new Uint8Array([Official.ResponseCodes.NoMoreMessages]));
  expect(node.events).toHaveLength(0);
 });
});
