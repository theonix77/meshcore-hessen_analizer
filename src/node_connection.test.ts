import { afterEach, expect, it, vi } from "vitest";
import { NodeClient } from "./node";
import { openSerial, type Transport } from "./transport";

vi.mock("./transport", async (importOriginal) => {
  const original = await importOriginal<typeof import("./transport")>();
  return { ...original, openSerial: vi.fn() };
});
afterEach(() => vi.clearAllMocks());

function fakeCompanion() {
  const commands: number[][] = [];
  const close = vi.fn(async () => {});
  let drop = () => {};
  let receive = (_data: Uint8Array) => {};
  const device = new Uint8Array(80);
  device[0] = 13;
  device[1] = 3;
  device.set(new TextEncoder().encode("v1.12.0"), 60);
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
