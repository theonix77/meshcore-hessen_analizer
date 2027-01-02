import {describe,expect,it} from "vitest";
import {encodeLocalContactText} from "./localContactMessages";
import {officialMeshCoreConstants as Official} from "./officialMeshCoreConstants";

describe("lokaler Direkttext",()=>{
 const key="001122334455"+"66".repeat(26);
 it("kodiert das offizielle Wire-Format mit sechs Kennungsbytes",()=>{
  const frame=encodeLocalContactText(key,"Test",0x12345678);
  expect([...frame.slice(0,13)]).toEqual([
   Official.CommandCodes.SendTxtMsg,0,0,0x78,0x56,0x34,0x12,
   0x00,0x11,0x22,0x33,0x44,0x55,
  ]);
  expect(new TextDecoder().decode(frame.slice(13))).toBe("Test");
 });
 it("verwirft unvollständige Kennungen, Steuerzeichen und überlange Texte",()=>{
  expect(()=>encodeLocalContactText("0011","Test",1)).toThrow(/32-Byte/);
  expect(()=>encodeLocalContactText(key,"Test\nText",1)).toThrow(/Steuerzeichen/);
  expect(()=>encodeLocalContactText(key,"ä".repeat(41),1)).toThrow(/80 UTF-8/);
 });
});
