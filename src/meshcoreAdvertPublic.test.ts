import { describe, expect, it } from "vitest";
import { parseMeshCoreAdvertPublicFlags } from "./meshcoreAdvertPublic";
import { packet } from "./protocol";
import { publicPacketMetadata, publicEventMetadata } from "./privacy";
import type { LocalEvent } from "./node";

const advertFrame=(flags: number) => {
  const bytes=new Uint8Array(2+101);
  bytes[0]=0x11; // flood=1, advert type=4, version bits=0
  bytes[1]=0; // 1-byte hashes, no path
  bytes[2+100]=flags; // 32-byte pubkey + 4 time + 64 signature
  return bytes;
};
describe("official meshcore.js MIT ADVERT parser",()=>{
  it("recognizes ADVERT roles without retaining keys or names",()=>{
    for (const [code, role] of [
      [0,"Unbekannt"],[1,"Chat"],[2,"Repeater"],[3,"Raum"],[4,"Sensor"],
      [5,"Nicht dokumentiert"],
    ] as const) {
      const flags=parseMeshCoreAdvertPublicFlags(advertFrame(code));
      expect(flags).toMatchObject({typeCode:code,role,signatureStatus:"nicht geprüft"});
    }
  });
  it("recognizes public optional feature flags without location or identity bytes",()=>{
    const bytes=advertFrame(0xf2); // repeater + 4 option bits
    bytes.fill(0xab,2,2+100); // fake identity/signature never exported
    const flags=parseMeshCoreAdvertPublicFlags(bytes);
    expect(flags).toMatchObject({
      role:"Repeater",locationFlag:true,nameFlag:true,
      capability1Flag:true,capability2Flag:true,
    });
    expect(JSON.stringify(flags)).not.toContain("abab");
    expect(Object.keys(flags??{})).not.toContain("name");
  });
  it("returns null for other packet types, future versions and incomplete frames",()=>{
    const normal=advertFrame(2);
    normal[0]=0x01;
    expect(parseMeshCoreAdvertPublicFlags(normal)).toBeNull();
    normal[0]=0x51; // future version, type4
    expect(parseMeshCoreAdvertPublicFlags(normal)).toBeNull();
    expect(parseMeshCoreAdvertPublicFlags(advertFrame(2).slice(0,-1))).toBeNull();
  });
  it("integrates with packet inspection without polluting safe monitor exports",()=>{
    const frame=advertFrame(0x12);
    const p=packet(frame);
    expect(p.advert).toMatchObject({role:"Repeater",locationFlag:true});
    const safe=publicPacketMetadata(p);
    expect(safe).toBeDefined();
    expect(safe).not.toHaveProperty("advert");
    const e={id:"example",at:"2026-10-27T12:00:00Z",
      type:"Advert",source:"Lokaler Companion",detail:"local",
      packet:p} as LocalEvent;
    expect(publicEventMetadata(e).packet).not.toHaveProperty("advert");
  });
});
