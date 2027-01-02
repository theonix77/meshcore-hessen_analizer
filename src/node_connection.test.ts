import { afterEach, expect, it, vi } from "vitest";
import { NodeClient } from "./node";
import { openSerial, type Transport } from "./transport";
import { hopEvidence } from "./hopEvidence";
import { exportTests, importTests, saveHistory, loadHistory } from "./storage";
import { compareTraces } from "./traceComparison";

vi.mock("./transport", async (importOriginal) => {
  const original = await importOriginal<typeof import("./transport")>();
  return { ...original, openSerial: vi.fn() };
});
afterEach(() => vi.clearAllMocks());

function fakeCompanion(autoAckTrace = true, firmware = "v1.12.0") {
  const commands: number[][] = [];
  const close = vi.fn(async () => {});
  let drop = () => {};
  let receive = (_data: Uint8Array) => {};
  const device = new Uint8Array(80);
  device[0] = 13;
  device[1] = 3;
  device.set(new TextEncoder().encode(firmware), 60);
  const self = new Uint8Array(80);
  self[0] = 5;
  self.set(new TextEncoder().encode("PC Node"), 58);
  const transport: Transport = {
    close,
    send: vi.fn(async bytes => {
      commands.push([...bytes]);
      queueMicrotask(() => {
        switch(bytes[0]) {
          case 1: receive(self); break;
          case 22: receive(device); break;
          case 4: receive(Uint8Array.from([4])); break;
          case 36: {
            if (!autoAckTrace) break;
            const tag=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(1,true);
            const ack=new Uint8Array(10);
            const view=new DataView(ack.buffer);
            ack[0]=6;
            view.setUint32(2,tag,true);
            view.setUint32(6,1000,true);
            receive(ack);
            break;
          }
        }
      });
    }),
  };
  vi.mocked(openSerial).mockImplementation(async (rx, disconnected) => {
    receive=rx;
    drop=disconnected;
    return transport;
  });
  return {commands,close,disconnect:()=>drop(),deliver:(data:Uint8Array)=>receive(data)};
}

it("initialisiert ausschließlich den PC-Companion in offiziell dokumentierter Reihenfolge",async()=>{
  const f=fakeCompanion();
  const node=new NodeClient();
  await node.connect("serial");
  expect(f.commands.map(c=>c[0])).toEqual([1,22,4]);
  expect(f.commands[0].slice(1,8)).toEqual([0,0,0,0,0,0,0]);
  expect(node.connected).toBe(true);
  expect(node.protocol).toBe(3);
  expect(node.info?.name).toBe("PC Node");
  expect(node.firmware).toContain("v1.12.0");
  await node.disconnect();
  expect(f.close).toHaveBeenCalledOnce();
});

it("gibt nach realitätsnah simuliertem USB-Abbruch den Port für eine neue Verbindung frei",async()=>{
  const f=fakeCompanion();
  const node=new NodeClient();
  await node.connect("serial");
  f.disconnect();
  await Promise.resolve();
  expect(node.connected).toBe(false);
  expect(f.close).toHaveBeenCalledOnce();
  const next=fakeCompanion();
  await expect(node.connect("serial")).resolves.toBeUndefined();
  expect(node.connected).toBe(true);
  await node.disconnect();
  expect(next.close).toHaveBeenCalledOnce();
});

it("gibt eine unvollständige Geräteantwort als Protokollfehler zurück, statt den Node verbunden zu melden",async()=>{
  const close=vi.fn(async()=>{});
  vi.mocked(openSerial).mockImplementation(async (rx)=>{
    return {close,send:async(bytes)=>{
      queueMicrotask(()=>{
        if(bytes[0]===1) {
          const info=new Uint8Array(60);info[0]=5;
          rx(info);
        } else if(bytes[0]===22) rx(Uint8Array.from([13]));
      });
    }};
  });
  const node=new NodeClient();
  await expect(node.connect("serial")).rejects.toThrow("Unvollständige Geräteinformation");
  expect(node.connected).toBe(false);
  expect(close).toHaveBeenCalled();
});

it("ignoriert verspätete USB-Abbruchmeldungen und Daten des vorherigen Ports",async()=>{
  const old=fakeCompanion();
  const node=new NodeClient();
  await node.connect("serial");
  await node.disconnect();
  const current=fakeCompanion();
  await node.connect("serial");
  old.disconnect();
  old.deliver(Uint8Array.from([131]));
  await Promise.resolve();
  expect(node.connected).toBe(true);
  expect(current.close).not.toHaveBeenCalled();
  expect(node.events.filter(e=>e.type==="Nachricht")).toHaveLength(0);
  await node.disconnect();
  expect(old.close).toHaveBeenCalledTimes(1);
  expect(current.close).toHaveBeenCalledTimes(1);
});

it("ignoriert verspätetes Disconnect nach Verbindungswechsel auch während Anfrage",async()=>{
  const first=fakeCompanion();
  const node=new NodeClient();
  await node.connect("serial");
  first.disconnect();
  const second=fakeCompanion();
  await node.connect("serial");
  first.disconnect();
  first.deliver(Uint8Array.from([131]));
  expect(node.connected).toBe(true);
  await node.disconnect();
  expect(second.close).toHaveBeenCalledOnce();
});

function response(tag:number,hash=0xab):Uint8Array {
  // 0x89, reserved, one path hash, width=1, tag, auth=0, hash, SNR, last SNR
  const raw=new Uint8Array(15);
  raw[0]=137;raw[2]=1;
  new DataView(raw.buffer).setUint32(4,tag,true);
  raw[12]=hash;raw[13]=0xd8;raw[14]=0xe8;
  return raw;
}
const repeater="ab"+"11".repeat(31);
it("ordnet Trace-Antwort nur exakt passendem Tag und vollständigem Pfad zu",async()=>{
  const radio=fakeCompanion();
  const node=new NodeClient();
  await node.connect("serial");
  node.stations=[{key:repeater,name:"Test-Repeater",type:2,seen:0,source:"Lokaler Kontakt"}];
  await node.trace([repeater]);
  const cmd=radio.commands.find(c=>c[0]===36);
  expect(cmd).toBeDefined();
  const tag=new DataView(Uint8Array.from(cmd!).buffer).getUint32(1,true);
  expect(node.tests[0].status).toBe("An Gerät übergeben");
  radio.deliver(response((tag+1)>>>0));
  expect(node.tests[0].status).toBe("An Gerät übergeben");
  radio.deliver(response(tag));
  expect(node.tests[0].status).toBe("Antwort empfangen");
  expect(node.tests[0].reply?.snrs).toEqual([-10]);
  expect(node.tests[0].reply?.lastSnr).toBe(-6);
  await node.disconnect();
});
it("verwahrt verspätete Trace-Antwort getrennt und verwechselt sie nicht mit einer neuen Messung",async()=>{
  const radio=fakeCompanion();
  const node=new NodeClient();
  await node.connect("serial");
  node.stations=[{key:repeater,name:"Repeater",type:2,seen:0,source:"Lokaler Kontakt"}];
  await node.trace([repeater]);
  const cmd=radio.commands.find(c=>c[0]===36)!;
  const tag=new DataView(Uint8Array.from(cmd).buffer).getUint32(1,true);
  node.abort();
  radio.deliver(response(tag));
  expect(node.tests[0].status).toBe("Abgebrochen");
  expect(node.tests[0].reply).toBeUndefined();
  await expect(node.trace([repeater])).rejects.toThrow("15 Sekunden");
  expect(radio.commands.filter(c=>c[0]===36)).toHaveLength(1);
  await node.disconnect();
});
it("abweichender gemeldeter Trace-Hash wird als Protokollfehler statt Erfolg markiert",async()=>{
  const radio=fakeCompanion();
  const node=new NodeClient();
  await node.connect("serial");
  node.stations=[{key:repeater,name:"Repeater",type:2,seen:0,source:"Lokaler Kontakt"}];
  await node.trace([repeater]);
  const cmd=radio.commands.find(c=>c[0]===36)!;
  const tag=new DataView(Uint8Array.from(cmd).buffer).getUint32(1,true);
  radio.deliver(response(tag,0xcd));
  expect(node.tests[0].status).toBe("Protokollfehler");
  expect(node.tests[0].reply).toBeUndefined();
  await node.disconnect();
});

it("HOP-07: neuer Kontakt mit gleichem Hash während laufendem Trace verhindert falschen Routennachweis",async()=>{
 const radio=fakeCompanion(),node=new NodeClient();
 await node.connect("serial");
 node.stations=[{key:repeater,name:"Repeater A",type:2,seen:0,source:"Lokaler Kontakt"}];
 await node.trace([repeater]);
 const command=radio.commands.find(c=>c[0]===36)!;
 const tag=new DataView(Uint8Array.from(command).buffer).getUint32(1,true);
 expect(node.tests[0].status).toBe("An Gerät übergeben");
 // The local contact list can change independently of the in-flight radio test.
 node.stations=[...node.stations,{
  key:"ab"+"22".repeat(31),name:"Repeater B",type:2,seen:0,source:"Lokaler Kontakt"
 }];
 radio.deliver(response(tag));
 expect(node.events[0].traceMatch).toBe("path-mismatch");
 expect(node.tests[0].status).toBe("Protokollfehler");
 expect(node.tests[0].reply).toBeUndefined();
 await node.disconnect();
});

it("kennzeichnet vor Geräte-ACK nur 'Vorbereitet', erst danach 'An Gerät übergeben'",async()=>{
  const radio=fakeCompanion();
  const node=new NodeClient();
  await node.connect("serial");
  node.stations=[{key:repeater,name:"Repeater",type:2,seen:0,source:"Lokaler Kontakt"}];
  const sending=node.trace([repeater]);
  expect(node.tests[0].status).toBe("Vorbereitet");
  await sending;
  expect(node.tests[0].status).toBe("An Gerät übergeben");
  expect(node.tests[0].reply).toBeUndefined();
  node.abort();
  expect(node.tests[0].status).toBe("Abgebrochen");
  await node.disconnect();
});

it("meldet ohne Geräte-ACK einen Sendefehler statt einen bestätigten Funk-Trace",async()=>{
  const radio=fakeCompanion(false);
  const node=new NodeClient();
  await node.connect("serial");
  node.stations=[{key:repeater,name:"Repeater",type:2,seen:0,source:"Lokaler Kontakt"}];
  vi.useFakeTimers();
  try {
    const sending=node.trace([repeater]);
    expect(node.tests[0].status).toBe("Vorbereitet");
    await vi.advanceTimersByTimeAsync(8001);
    await sending;
    expect(node.tests[0].status).toBe("Fehler");
    expect(node.tests[0].reply).toBeUndefined();
    expect(node.tests[0].detail).toContain("Gerät antwortet nicht");
    expect(radio.commands.filter(c=>c[0]===36)).toHaveLength(1);
  } finally {
    vi.useRealTimers();
    await node.disconnect();
  }
});

it("UI-04: USB-Status und Empfangszeit gelten nur für die aktuelle Verbindung",async()=>{
 const first=fakeCompanion();
 const node=new NodeClient();
 expect(node.connectionKind).toBeUndefined();
 expect(node.lastReceivedAt).toBeUndefined();
 await node.connect("serial");
 expect(node.connectionKind).toBe("serial");
 expect(node.lastConnectedAt).toBeTruthy();
 expect(node.lastReceivedAt).toBeTruthy();
 const before=node.lastReceivedAt;
 first.disconnect();
 await Promise.resolve();
 expect(node.connected).toBe(false);
 expect(node.connectionKind).toBeUndefined();
 expect(node.currentConnectionId).toBeUndefined();
 expect(node.connectionError).toContain("unerwartet");
 expect(node.lastReceivedAt).toBe(before);
 const second=fakeCompanion();
 await node.connect("serial");
 expect(node.connected).toBe(true);
 expect(node.connectionKind).toBe("serial");
 expect(node.connectionError).toBe("");
 second.deliver(Uint8Array.from([131]));
 expect(node.events.find(e=>e.type==="Nachricht")?.connectionId).toBe(node.currentConnectionId);
 await node.disconnect();
 expect(node.connectionError).toBe("");
});

it("NODE-03: meldet Firmware-/Modellwerte nur aus tatsächlich empfangenen Gerätenachrichten",async()=>{
  const radio=fakeCompanion(true,"v1.14.1");
  const node=new NodeClient();
  await node.connect("serial");
  expect(node.deviceInfo?.formatVersion).toBe(3);
  expect(node.deviceInfo?.firmwareVersion).toBe("v1.14.1");
  expect(node.deviceInfo?.model).toBeUndefined();
  expect(node.deviceInfo?.pathHashMode).toBeUndefined();
  expect(node.traceCapabilities().confirmedMultibyte).toBe(true);
  await node.disconnect();
  expect(radio.close).toHaveBeenCalledOnce();
});
it("NODE-05: ältere und unbekannte Companion-Versionen verhindern Mehrbyte-Trace bereits vor dem USB-Senden",async()=>{
  for(const firmware of ["v1.10.9","nicht-gemeldet"]){
    const radio=fakeCompanion(true,firmware);
    const node=new NodeClient();
    await node.connect("serial");
    node.stations=[{key:repeater,name:"Test",type:2,seen:0,source:"Lokaler Kontakt"}];
    expect(node.traceCapabilities().widths).toEqual(firmware==="nicht-gemeldet"?[]:[1]);
    if(firmware==="nicht-gemeldet") {
      await expect(node.trace([repeater],1)).rejects.toThrow("nicht bestätigt");
    }
    await expect(node.trace([repeater],2)).rejects.toThrow("nicht bestätigt");
    expect(radio.commands.some(cmd=>cmd[0]===36)).toBe(false);
    await node.disconnect();
  }
});

it("HOP-07: unangeforderter 8-Byte-Trace wird nur als beobachteter Rahmen erfasst",async()=>{
 const radio=fakeCompanion();
 const node=new NodeClient();await node.connect("serial");
 radio.deliver(Uint8Array.from([137,0,8,3,7,0,0,0,0,0,0,0,
  0x11,0x22,0x33,0x44,0x55,0x66,0x77,0x88,0xf8,0xfc]));
 expect(node.tests).toHaveLength(0);
 expect(node.events[0]).toMatchObject({type:"Trace",traceMatch:"unsupported-width",snr:-1});
 await node.disconnect();
});
it("HOP-07: Fremd-Tag, ungültige Auth und falscher Pfad bleiben unbestätigt",async()=>{
 const radio=fakeCompanion(),node=new NodeClient();
 await node.connect("serial");
 node.stations=[{key:repeater,name:"Repeater",type:2,seen:0,source:"Lokaler Kontakt"}];
 await node.trace([repeater]);
 const cmd=radio.commands.find(c=>c[0]===36)!;
 const tag=new DataView(Uint8Array.from(cmd).buffer).getUint32(1,true);
 radio.deliver(response((tag+1)>>>0));
 expect(node.events[0].traceMatch).toBe("unmatched");
 expect(node.tests[0].status).toBe("An Gerät übergeben");
 const badAuth=response(tag);new DataView(badAuth.buffer).setUint32(8,1,true);
 radio.deliver(badAuth);
 expect(node.events[0].traceMatch).toBe("invalid-auth");
 expect(node.tests[0].reply).toBeUndefined();
 expect(node.tests[0].status).toBe("An Gerät übergeben");
 radio.deliver(response(tag,0xcd));
 expect(node.events[0].traceMatch).toBe("path-mismatch");
 expect(node.tests[0].status).toBe("Protokollfehler");
 expect(node.tests[0].reply).toBeUndefined();
 await node.disconnect();
});
it("HOP-07: passende Funkantwort wird getrennt von beobachtetem Ereignis bestätigt",async()=>{
 const radio=fakeCompanion(),node=new NodeClient();
 await node.connect("serial");
 node.stations=[{key:repeater,name:"Repeater",type:2,seen:0,source:"Lokaler Kontakt"}];
 await node.trace([repeater]);
 const cmd=radio.commands.find(c=>c[0]===36)!;
 const tag=new DataView(Uint8Array.from(cmd).buffer).getUint32(1,true);
 radio.deliver(response(tag));
 expect(node.events[0].traceMatch).toBe("matched");
 expect(node.tests[0]).toMatchObject({status:"Antwort empfangen",hashWidth:1});
 expect(node.tests[0].reply?.snrs).toEqual([-10]);
 await node.disconnect();
});

for(const width of [1,2,4] as const){
 it(`HOP-07: bestätigte ${width}-Byte-Antwort nur nach Tag-, Flags- und Pfadprüfung`,async()=>{
  const radio=fakeCompanion();
  const node=new NodeClient();await node.connect("serial");
  node.stations=[{key:repeater,name:"Repeater",type:2,seen:0,source:"Lokaler Kontakt"}];
  await node.trace([repeater],width);
  const cmd=radio.commands.find(c=>c[0]===36)!;
  expect(cmd[9]).toBe(Math.log2(width));
  const tag=new DataView(Uint8Array.from(cmd).buffer).getUint32(1,true);
  const frame=new Uint8Array(13+width+1);
  frame[0]=137;frame[2]=width;frame[3]=Math.log2(width);
  new DataView(frame.buffer).setUint32(4,tag,true);
  const hash=Uint8Array.from(repeater.slice(0,width*2).match(/../g)!,s=>parseInt(s,16));
  frame.set(hash,12);
  frame[12+width]=0xdc;frame[frame.length-1]=0xe8;
  radio.deliver(frame);
  expect(node.events[0]).toMatchObject({type:"Trace",traceMatch:"matched",snr:-6});
  expect(node.tests[0]).toMatchObject({status:"Antwort empfangen",hashWidth:width});
  expect(node.tests[0].reply?.hashes).toEqual([repeater.slice(0,width*2)]);
  expect(node.tests[0].reply?.snrs).toEqual([-9]);
  await node.disconnect();
 });
}
it("HOP-07: unvollständiger Trace mit passendem Tag ist ein Protokollfehler",async()=>{
 const radio=fakeCompanion();
 const node=new NodeClient();await node.connect("serial");
 node.stations=[{key:repeater,name:"Repeater",type:2,seen:0,source:"Lokaler Kontakt"}];
 await node.trace([repeater]);
 const cmd=radio.commands.find(c=>c[0]===36)!;
 const tag=new DataView(Uint8Array.from(cmd).buffer).getUint32(1,true);
 radio.deliver(response(tag).slice(0,-1));
 expect(node.tests[0].status).toBe("Protokollfehler");
 expect(node.tests[0].reply).toBeUndefined();
 expect(node.events[0].type).toBe("Protokollfehler");
 await node.disconnect();
});

it("wartet beim Wiederverbinden den tatsächlichen USB-Portverschluss ab",async()=>{
  const first=fakeCompanion();
  const node=new NodeClient();
  await node.connect("serial");
  let release:()=>void=()=>{};
  first.close.mockImplementation(()=>new Promise<void>(resolve=>{release=resolve;}));
  first.disconnect();
  const next=fakeCompanion();
  const reconnect=node.connect("serial");
  await Promise.resolve();
  expect(vi.mocked(openSerial)).toHaveBeenCalledTimes(1);
  expect(node.connected).toBe(false);
  release();
  await reconnect;
  expect(vi.mocked(openSerial)).toHaveBeenCalledTimes(2);
  expect(node.connected).toBe(true);
  await node.disconnect();
  expect(next.close).toHaveBeenCalledOnce();
});

it("abgebrochene Trace-Anfrage wartet nicht acht Sekunden auf ein ausstehendes Geräte-ACK",async()=>{
  const radio=fakeCompanion(false);
  const node=new NodeClient();
  await node.connect("serial");
  node.stations=[{key:repeater,name:"Repeater",type:2,seen:0,source:"Lokaler Kontakt"}];
  const sending=node.trace([repeater]);
  expect(node.tests[0].status).toBe("Vorbereitet");
  node.abort();
  await sending;
  expect(node.busy).toBe(false);
  expect(node.tests[0].status).toBe("Abgebrochen");
  expect(node.tests[0].reply).toBeUndefined();
  expect(radio.commands.filter(c=>c[0]===36)).toHaveLength(1);
  await node.disconnect();
});

it("passende Trace-Antwort vor Geräte-ACK beendet Anfrage ohne falschen Sendestatus",async()=>{
  const radio=fakeCompanion(false);
  const node=new NodeClient();
  await node.connect("serial");
  node.stations=[{key:repeater,name:"Repeater",type:2,seen:0,source:"Lokaler Kontakt"}];
  const sending=node.trace([repeater]);
  const command=radio.commands.find(c=>c[0]===36)!;
  expect(command).toBeDefined();
  const tag=new DataView(Uint8Array.from(command).buffer).getUint32(1,true);
  radio.deliver(response(tag));
  await sending;
  expect(node.busy).toBe(false);
  expect(node.tests[0].status).toBe("Antwort empfangen");
  expect(node.tests[0].reply?.lastSnr).toBe(-6);
  await node.disconnect();
});

it("markiert nach Abbruch unmittelbar nach letzter Geräteantwort keinen Node als verbunden",async()=>{
  const close=vi.fn(async()=>{});
  const self=new Uint8Array(80);self[0]=5;
  const device=new Uint8Array(80);device[0]=13;device[1]=3;
  vi.mocked(openSerial).mockImplementation(async(receive,disconnected)=>({
    close,
    send:async cmd=>{
      queueMicrotask(()=>{
        if(cmd[0]===1) receive(self);
        else if(cmd[0]===22) receive(device);
        else if(cmd[0]===4){
          receive(Uint8Array.from([4]));
          disconnected(); // loss after ACK, before connect() resumes
        }
      });
    },
  }));
  const node=new NodeClient();
  await expect(node.connect("serial")).rejects.toThrow("während der Geräteinitialisierung getrennt");
  expect(node.connected).toBe(false);
  expect(node.transport).toBeUndefined();
  expect(node.connectionKind).toBeUndefined();
  expect(close).toHaveBeenCalledOnce();
});

it("RX-01: verkürzte Advert-Pushes erzeugen keine Stationskennung",async()=>{
 const radio=fakeCompanion();
 const n=new NodeClient();await n.connect("serial");
 radio.deliver(Uint8Array.from([128,0xaa,0xbb]));
 expect(n.events[0].type).toBe("Protokollfehler");
 expect(n.events.some(e=>e.type==="Advert")).toBe(false);
 const complete=new Uint8Array(33);complete[0]=128;complete.fill(0xab,1);
 radio.deliver(complete);
 expect(n.events[0]).toMatchObject({type:"Advert",source:"ab".repeat(32)});
 await n.disconnect();
});

it("NODE-06: manuelles Trennen während APP_START bleibt ein einziger Abbruch ohne Fehlerstatus",async()=>{
  let signalStart!:()=>void;
  const started=new Promise<void>(resolve=>{signalStart=resolve;});
  const close=vi.fn(async()=>{});
  vi.mocked(openSerial).mockImplementation(async()=>({
    close,
    send:async bytes=>{if(bytes[0]===1)signalStart();},
  }));
  const node=new NodeClient();
  const connecting=node.connect("serial");
  await started;
  await node.disconnect();
  await expect(connecting).rejects.toThrow("Verbindung verloren");
  expect(node.connected).toBe(false);
  expect(node.transport).toBeUndefined();
  expect(node.busy).toBe(false);
  expect(node.connectionError).toBe("");
  expect(node.events.filter(e=>e.type==="Verbindung").map(e=>e.detail))
    .toEqual(["Manuell getrennt."]);
  expect(close).toHaveBeenCalledOnce();
});

it("HOP-07/RX-06: Companion-ACK → korrelierter Trace → lokale Historie → Import ohne Live-Nachweis",async()=>{
 const radio=fakeCompanion();
 const node=new NodeClient();
 const store=new Map<string,string>();
 vi.stubGlobal("localStorage",{
  getItem:(k:string)=>store.get(k)??null,
  setItem:(k:string,v:string)=>{store.set(k,v);}
 });
 try {
  await node.connect("serial");
  const stations=[{key:repeater,name:"Repeater",type:2,seen:0,source:"Lokaler Kontakt"}];
  node.stations=stations;
  await node.trace([repeater]);
  expect(node.tests[0].status).toBe("An Gerät übergeben");
  expect(node.tests[0].reply).toBeUndefined();
  const cmd=radio.commands.find(c=>c[0]===36)!;
  const tag=new DataView(Uint8Array.from(cmd).buffer).getUint32(1,true);
  radio.deliver(response(tag));
  expect(node.tests[0].status).toBe("Antwort empfangen");
  expect(node.tests[0].reply?.lastSnr).toBe(-6);
  expect(hopEvidence([repeater],stations,node.tests,1)[0].status).toBe("historisch-bestaetigt");
  expect(compareTraces(node.tests[0],node.tests[0]).comparable).toBe(true);
  saveHistory(node.tests);
  const imported=loadHistory();
  expect(imported[0].provenance).toBe("imported");
  expect(imported[0].reply?.lastSnr).toBe(-6);
  expect(hopEvidence([repeater],stations,imported,1)[0].status).toBe("geplant");
  expect(compareTraces(node.tests[0],imported[0]).sourceWarning).toBe(true);
  const archive=exportTests(node.tests);
  expect(importTests(JSON.stringify(archive))[0].provenance).toBe("imported");
  await node.disconnect();
 } finally {vi.unstubAllGlobals();}
});

it("Companion 0x1B appears as a local datagram without leaking channel payload",async()=>{
 const radio=fakeCompanion();
 const node=new NodeClient();
 await node.connect("serial");
 radio.deliver(Uint8Array.from([0x1b,0xe8,0x23,0x42,1,0xff,0x34,0x12,3,
   0x53,0x45,0x43]));
 const event=node.events[0];
 expect(event.type).toBe("Kanal-Datagramm");
 expect(event.snr).toBe(-6);
 expect(event.datagram).toEqual({
   channelIndex:1,dataType:0x1234,payloadBytes:3,route:"direct",
 });
 expect(event.detail).toContain("0x1234");
 expect(event.detail).toContain("3 Nutzdatenbytes");
 expect(JSON.stringify(event)).not.toContain("534543");
 expect(event.packet).toBeUndefined();
 const before=node.events.length;
 radio.deliver(Uint8Array.from([0x1b,0,0,0,1,0xff,0x34,0x12,2,0x41]));
 expect(node.events.length).toBe(before+1);
 expect(node.events[0].type).toBe("Protokollfehler");
 await node.disconnect();
});
