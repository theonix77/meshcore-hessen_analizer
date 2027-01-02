import {describe,expect,it}from"vitest";
import {createLocalTestMarker}from"./localTestMarker";

describe("Manuelle, nicht automatisch zugeordnete Mesh-Health-Testkennung",()=>{
 it("verwendet das dokumentierte Präfix und erlaubt 6 bis 16 Hexstellen",()=>{
  expect(createLocalTestMarker(6,new Uint8Array([0x13,0xab,0x00]))).toBe("MHC-13AB00");
  expect(createLocalTestMarker(16,new Uint8Array(8).fill(0xef))).toBe("MHC-EFEFEFEFEFEFEFEF");
 });
 it("verwirft unzulässige Längen und ungeeignete Testdaten",()=>{
  expect(()=>createLocalTestMarker(5)).toThrow();
  expect(()=>createLocalTestMarker(17)).toThrow();
  expect(()=>createLocalTestMarker(6,new Uint8Array(2))).toThrow();
 });
});
