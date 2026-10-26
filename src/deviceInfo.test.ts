import { describe, expect, it } from "vitest";
import { parseDeviceInfo, traceCapabilities } from "./deviceInfo";

function device(format: number, firmware="v1.12.0") {
  const bytes = new Uint8Array(format >= 10 ? 82 : format >= 9 ? 81 : 80);
  bytes[0] = 13; bytes[1] = format; bytes[2] = 12; bytes[3] = 4;
  bytes.set(new TextEncoder().encode("build-123"),8);
  bytes.set(new TextEncoder().encode("XIAO Companion"),20);
  bytes.set(new TextEncoder().encode(firmware),60);
  // Never serialize the BLE PIN in any parser result.
  bytes.set([0x12,0x34,0x56,0x78],4);
  if(format>=10) bytes[81]=2;
  return bytes;
}
describe("NODE-03 PACKET_DEVICE_INFO",()=>{
 it("parst Format, Modell, Build und Version an dokumentierten Offsets",()=>{
  const x=parseDeviceInfo(device(10,"v1.14.2"));
  expect(x).toEqual({formatVersion:10,maxContacts:24,maxChannels:4,build:"build-123",
   model:"XIAO Companion",firmwareVersion:"v1.14.2",clientRepeat:false,pathHashMode:2});
  expect(JSON.stringify(x)).not.toMatch(/12345678|blePin|pin/i);
 });
 it("verwechselt Formatversion mit Firmware nicht",()=>{
  expect(parseDeviceInfo(Uint8Array.from([13,2]))).toEqual({formatVersion:2});
 });
 it("verwirft abgeschnittene und ungültige Geräteframes ohne Werte zu erfinden",()=>{
  expect(()=>parseDeviceInfo(device(3).subarray(0,79))).toThrow("Unvollständige");
  expect(()=>parseDeviceInfo(device(10).subarray(0,81))).toThrow("Unvollständige");
  expect(()=>parseDeviceInfo(Uint8Array.from([13]))).toThrow("Unvollständige");
  expect(()=>parseDeviceInfo(Uint8Array.from([12,3]))).toThrow("Ungültige");
 });
});
describe("NODE-05 Trace-Fähigkeiten",()=>{
 it("erlaubt Mehrbyte-Trace nur mit vollständigem Versionsnachweis",()=>{
  expect(traceCapabilities(parseDeviceInfo(device(3,"v1.10.9"))).widths).toEqual([1]);
  expect(traceCapabilities(parseDeviceInfo(device(3,"v1.11.0"))).widths).toEqual([1,2,4]);
  expect(traceCapabilities(parseDeviceInfo(device(10,"v1.14.2"))).confirmedMultibyte).toBe(true);
 });
 it("sperrt Mehrbyte bei unbekannter oder beschädigter Versionsmeldung",()=>{
  for(const firmware of ["","unknown","v1.11","v1.11.0 fake","hello 1.14.0"]){
   expect(traceCapabilities(parseDeviceInfo(device(3,firmware))).widths).toEqual([]);
  }
  expect(traceCapabilities(parseDeviceInfo(Uint8Array.from([13,2]))).widths).toEqual([]);
  expect(traceCapabilities().widths).toEqual([]);
  for (const firmware of ["v1.11.0-rc.1","v2.0.0","v0.99.99","v99.0.0"]){
    expect(traceCapabilities(parseDeviceInfo(device(10,firmware))).widths).toEqual([]);
  }
  expect(traceCapabilities(parseDeviceInfo(device(3,"v1.14.1+build.3"))).widths).toEqual([1,2,4]);
  expect(traceCapabilities(parseDeviceInfo(device(11,"v1.14.1"))).widths).toEqual([]);
  expect(traceCapabilities(parseDeviceInfo(device(10,"v1.14.1"))).widths).not.toContain(8);
 });
 it("leitet die Trace-Breite nicht aus dem Nachrichten-Path-Hash-Modus ab",()=>{
  const x=parseDeviceInfo(device(10,"v1.10.9"));
  expect(x.pathHashMode).toBe(2);
  expect(traceCapabilities(x).widths).toEqual([1]);
 });
});
