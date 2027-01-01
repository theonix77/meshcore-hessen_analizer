import { describe, it, expect, vi } from "vitest";
import {
  contact,
  packet,
  payloadTypeMeaning,
  selfInfo,
  SerialDecoder,
  traceCommand,
  traceReply,
  view,
} from "./protocol";
import { NodeClient } from "./node";
import { importTests, csv, csvField } from "./storage";
import { importRecording } from "./recordings";
it("Trace-SNR im Funkpaket wird nicht als Repeater-Hash ausgegeben", () => {
  const p = packet(new Uint8Array([38, 2, 248, 8, 0x78,0x56,0x34,0x12,0,0,0,0,0,0xaa,0xbb]));
  expect(p.hashes).toEqual([]);
  expect(p.payloadBytes).toBe(11);
  expect(p.traceTarget).toEqual({width:1,hashes:["aa","bb"],forwardedSnrDb:[-2,2]});
  expect(()=>packet(new Uint8Array([38,2,248,8,0]))).toThrow();
});
it("Mehrbyte-Sendepfade kodieren Flags und Bytebudget", () => {
  expect(Array.from(traceCommand(1, ["abcd", "1234"], 2).slice(9))).toEqual([
    1, 171, 205, 18, 52,
  ]);
  expect(() => traceCommand(1, Array(24).fill("ab".repeat(8)), 8)).toThrow();
});
it("Recording-Import kann keine Trace-Antwort einschleusen", () => {
  const encode = (hex: string) =>
    JSON.stringify({
      version: 1,
      frames: [{ at: "2026-10-19T12:00:00Z", hex }],
    });
  expect(importRecording(encode("88f8a01101ab00"))[0]).toMatchObject({
    type: "Import",
    snr: -2,
    rssi: -96,
  });
  expect(() => importRecording(encode("89000000000000000000000000"))).toThrow();
});
describe("Protokoll-Fixtures (synthetisch, keine Hardware)", () => {
  it("dekodiert Transportcodes und Mehrbyte-Pfade", () => {
    expect(
      packet(
        new Uint8Array([16, 0x34, 0x12, 0, 0, 0x42, 0xab, 0xcd, 0xef, 0x12, 1]),
      ),
    ).toMatchObject({
      route: "Transport-Flood",
      scopes: [4660, 0],
      hashes: ["abcd", "ef12"],
      width: 2,
      payloadBytes: 1,
    });
  });
  it("weist reservierte und abgeschnittene Pfade zurück", () => {
    expect(() => packet(new Uint8Array([1, 0xc1, 1]))).toThrow();
    expect(() => packet(new Uint8Array([1, 0x42, 1]))).toThrow();
  });
  it("trennt fragmentierte serielle Frames und ignoriert Rauschen", () => {
    const d = new SerialDecoder();
    expect(d.push(new Uint8Array([0, 62, 2, 0, 1]))).toEqual([]);
    expect(d.push(new Uint8Array([6, 62, 1, 0, 10]))).toEqual([
      new Uint8Array([1, 6]),
      new Uint8Array([10]),
    ]);
  });
  it("liest Kontakte und Koordinaten an den dokumentierten Offsets", () => {
    const b = new Uint8Array(148);
    b[0] = 3;
    b[1] = 0xaa;
    b[33] = 2;
    b.set(new TextEncoder().encode("Teststation"), 100);
    view(b).setUint32(132, 123456, true);
    view(b).setInt32(136, 50123456, true);
    view(b).setInt32(140, 8123456, true);
    expect(contact(b)).toMatchObject({
      name: "Teststation",
      lat: 50.123456,
      lon: 8.123456,
      seen: 123456,
      type: 2,
    });
  });
  it("liest Funkparameter und Name ohne private Schlüssel", () => {
    const b = new Uint8Array(62);
    b[0] = 5;
    b.set(new TextEncoder().encode("Test"), 58);
    view(b).setUint32(48, 869525, true);
    expect(selfInfo(b)).toMatchObject({ name: "Test", frequency: 869.525 });
    expect(() => selfInfo(b.slice(0,57))).toThrow("Unvollständiger");
    const wrong=b.slice();wrong[0]=13;
    expect(() => selfInfo(wrong)).toThrow("Selbstinformationsantwort");
    const invalid=b.slice();invalid[58]=0xc3;invalid[59]=0x28;
    expect(() => selfInfo(invalid)).toThrow("UTF-8");
  });
  it("baut Trace-Befehl mit Tag und prüft Route", () => {
    expect(Array.from(traceCommand(0x12345678, ["ab", "cd", "ab"]))).toEqual([
      36, 120, 86, 52, 18, 0, 0, 0, 0, 0, 171, 205, 171,
    ]);
    expect(() => traceCommand(1, [])).toThrow();
    expect(() => traceCommand(1, ["abcd"])).toThrow();
  });
  it("wertet negative SNR und Trace-Mehrbyteformat aus", () => {
    const b = new Uint8Array([
      137, 0, 4, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0xab, 0xcd, 0xef, 0x12, 248, 8, 252,
    ]);
    expect(traceReply(b)).toMatchObject({
      tag: 1,
      hashes: ["abcd", "ef12"],
      snrs: [-2, 2],
      lastSnr: -1,
    });
    expect(() => traceReply(b.slice(0, -1))).toThrow();
  });
});
describe("Trace-Zustandsautomat", () => {
  function setup() {
    const n = new NodeClient();
    n.connected = true;
    n.protocol = 3;
    n.deviceInfo = {formatVersion:3,firmwareVersion:"v1.12.0"};
    n.stations = [
      { key: "ab".repeat(32), name: "Test", type: 2, seen: 0, source: "Test" },
    ];
    n.transport = { send: vi.fn(async () => {}), close: vi.fn(async () => {}) };
    return n;
  }
  it("akzeptiert ausschließlich passende Antworten; ACK ist kein Erfolg", async () => {
    const n = setup();
    const p = n.trace([n.stations[0].key]);
    const tag = Number(n.tests[0].id);
    const ack = new Uint8Array([6, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    view(ack).setUint32(2, tag, true);
    n.receive(ack);
    await p;
    expect(n.tests[0].status).toBe("An Gerät übergeben");
    const b = new Uint8Array([137, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 171, 4, 8]);
    view(b).setUint32(4, (tag + 1) >>> 0, true);
    n.receive(b);
    expect(n.tests[0].reply).toBeUndefined();
    view(b).setUint32(4, tag, true);
    n.receive(b);
    expect(n.tests[0].status).toBe("Antwort empfangen");
  });
  it("meldet Geräte-Timeout ohne erfundenen Erfolg", async () => {
    vi.useFakeTimers();
    const n = setup();
    const p = n.trace([n.stations[0].key]);
    await vi.advanceTimersByTimeAsync(8001);
    await p;
    expect(n.tests[0].status).toBe("Fehler");
    expect(n.tests[0].reply).toBeUndefined();
    vi.useRealTimers();
  });
  it("beendet Test bei Disconnect", async () => {
    const n = setup();
    const p = n.trace([n.stations[0].key]);
    await n.disconnect();
    await p;
    expect(n.connected).toBe(false);
    expect(n.tests[0].status).toBe("Abgebrochen");
  });
  it("verhindert Doppelversand und bekannte Hashkollisionen", async () => {
    const n = setup();
    n.stations.push({ ...n.stations[0], key: "ab" + "cd".repeat(31) });
    await expect(n.trace([n.stations[0].key])).rejects.toThrow("mehrdeutig");
    expect(n.transport!.send).not.toHaveBeenCalled();
  });
});
describe("Datensparsamer Import und Export", () => {
  it("entfernt nicht erlaubte Felder", () => {
    const tests = importTests(
      JSON.stringify({
        version: 1,
        tests: [
          {
            id: "1",
            at: "2026-10-19T12:00:00Z",
            route: [],
            status: "Zeitüberschreitung",
            detail: "Keine Antwort",
            firmware: "Test",
            privateKey: "SECRET",
          },
        ],
      }),
    );
    expect(JSON.stringify(tests)).not.toContain("SECRET");
  });
  it("wehrt ungültige Struktur und CSV-Formeln ab", () => {
    expect(() => importTests('{"version":1,"tests":[{}]}')).toThrow();
    expect(
      csv([
        {
          id: "1",
          at: "2026",
          route: [],
          status: "=cmd",
          firmware: "",
          detail: "",
          source: "",
        },
      ]),
    ).toContain('"Unbekannt"');
    // RX-06 must not export an injected test status as metadata.
    expect(csv([{
      id:"1",at:"2026",route:[],status:"=cmd",firmware:"",detail:"",source:"",
    }])).not.toContain("=cmd");
    // CSV cell escaping still protects formula-like values when directly used.
    expect(csvField("=cmd")).toBe('"\'=cmd"');
  });
});

it("Serieller Decoder verarbeitet 200 kB fehlerhafte Gerätebytes ohne großen Spread und synchronisiert neu",()=>{
  const decoder=new SerialDecoder();
  const garbage=new Uint8Array(200_000).fill(0xff);
  const valid=Uint8Array.of(62,3,0,5,17,33);
  const all=new Uint8Array(garbage.length+valid.length);
  all.set(garbage);all.set(valid,garbage.length);
  expect(decoder.push(all)).toEqual([Uint8Array.of(5,17,33)]);
  expect(decoder.push(Uint8Array.of(62,2))).toEqual([]);
  expect(decoder.push(Uint8Array.of(0,8,9))).toEqual([Uint8Array.of(8,9)]);
});

it("ROUTE-01: nur definierte Payload-Version-1-Typen erhalten eine belegte Bezeichnung",()=>{
  for(let type=0;type<=15;type++){
    const meaning=payloadTypeMeaning(type,1);
    expect(meaning.documented).toBe(![12,13,14].includes(type));
  }
  expect(payloadTypeMeaning(2,1).label).toBe("Textnachricht (TXT_MSG)");
  expect(payloadTypeMeaning(2,2)).toMatchObject({documented:false});
  expect(payloadTypeMeaning(15,4).label).not.toContain("RAW_CUSTOM");
  expect(payloadTypeMeaning(-1,1)).toMatchObject({documented:false});
  const raw=Uint8Array.of((6<<2)|1,0,0xaa);
  expect(packet(raw)).toMatchObject({type:6,version:1,route:"Flood",payloadBytes:1});
});

it("NODE-05: direkte Trace-Kodierung muss genauso wie Geräte-Fähigkeiten 8-Byte-Hashes verweigern",()=>{
 expect(()=>traceCommand(1,["ab".repeat(8)],8)).toThrow("Ungültige Trace-Route");
 expect(traceCommand(1,["ab".repeat(4)],4)[9]).toBe(2);
});

it("HOP-07/NODE-05: eingehendes 8-Byte-Trace-Format dekodieren, ohne 8-Byte-Sendefreigabe",()=>{
 // Firmware PUSH_CODE_TRACE_DATA (0x89): byte count 8, flags 3 => 8 bytes/hash.
 // This tests *receiving* a frame, not a supported outbound request.
 const eight=Uint8Array.from([
  0x89,0,8,3, 7,0,0,0, 0,0,0,0,
  0x11,0x22,0x33,0x44,0x55,0x66,0x77,0x88, 0xf8,0xfc
 ]);
 expect(traceReply(eight)).toMatchObject({
  flags:3,tag:7,auth:0,
  hashes:["1122334455667788"],snrs:[-2],lastSnr:-1
 });
 expect(()=>traceCommand(7,["1122334455667788"],8)).toThrow("Ungültige Trace-Route");
 expect(()=>traceReply(eight.slice(0,-1))).toThrow("Ungültige Trace-Antwort");
 const invalidType=eight.slice(); invalidType[0]=0x06;
 expect(()=>traceReply(invalidType)).toThrow("Ungültiger Trace-Antwortrahmen");
 const invalidFlags=eight.slice(); invalidFlags[3]=0x07;
 expect(()=>traceReply(invalidFlags)).toThrow("Ungültige Trace-Antwort");
 const invalidLength=eight.slice(); invalidLength[2]=7;
 expect(()=>traceReply(invalidLength)).toThrow("Ungültige Trace-Antwort");
 const node=new NodeClient();
 node.receive(eight);
 expect(node.tests).toHaveLength(0);
 expect(node.events[0]?.type).toBe("Trace");
});

it("TRACE: nur als signed-byte Viertel-dB kodierbare Messwerte akzeptieren",async()=>{
 const {isCompanionSnr}=await import("./protocol");
 for(const n of [-32,-9.25,0,31.75]) expect(isCompanionSnr(n)).toBe(true);
 for(const n of [-32.25,32,-9.1,0.1,NaN,Infinity,"-9.25"])expect(isCompanionSnr(n)).toBe(false);
});
