import { it, expect, vi, afterEach } from "vitest";
import { capabilities, openBLE, openSerial, serialError } from "./transport";
afterEach(() => vi.unstubAllGlobals());
it("erkennt fehlende Browser-APIs und unsicheren Kontext", () => {
  vi.stubGlobal("navigator", {});
  vi.stubGlobal("isSecureContext", true);
  expect(capabilities()).toEqual({ secure: true, ble: false, serial: false });
  vi.stubGlobal("navigator", { serial: {}, bluetooth: {} });
  vi.stubGlobal("isSecureContext", false);
  expect(capabilities().ble).toBe(false);
});
it("BLE schreibt nur nach Auswahl, übernimmt Frame-Ausschnitt, meldet Abbruch", async () => {
  let receiveNotification = () => {};
  let disconnect = () => {};
  const rx = {
    value: new DataView(new Uint8Array([9, 137, 0, 8]).buffer, 1, 2),
    addEventListener: vi.fn((_: string, cb: () => void) => {
      receiveNotification = cb;
    }),
    startNotifications: vi.fn(async () => {}),
  };
  const tx = { writeValueWithResponse: vi.fn(async () => {}) };
  const service = {
    getCharacteristic: vi.fn(async (uuid: string) =>
      uuid.startsWith("6e400002") ? tx : rx,
    ),
  };
  const gatt = {
    connect: vi.fn(async () => ({ getPrimaryService: async () => service })),
    disconnect: vi.fn(() => disconnect()),
  };
  const device = {
    gatt,
    addEventListener: vi.fn((_: string, cb: () => void) => {
      disconnect = cb;
    }),
  };
  const requestDevice = vi.fn(async () => device);
  vi.stubGlobal("navigator", { bluetooth: { requestDevice } });
  const receive = vi.fn(),
    lost = vi.fn();
  const t = await openBLE(receive, lost);
  expect(requestDevice).toHaveBeenCalledOnce();
  receiveNotification();
  expect(receive).toHaveBeenCalledWith(new Uint8Array([137, 0]));
  await t.send(new Uint8Array([22, 3]));
  expect(tx.writeValueWithResponse).toHaveBeenCalledOnce();
  await t.close();
  expect(lost).toHaveBeenCalledOnce();
});
it("USB umrahmt Befehle und gibt Reader/Writer beim Schließen frei", async () => {
  let finish: (v: { done: boolean }) => void = () => {};
  const reader = {
    read: vi.fn(
      () =>
        new Promise((r) => {
          finish = r;
        }),
    ),
    cancel: vi.fn(async () => finish({ done: true })),
    releaseLock: vi.fn(),
  };
  const writer = { write: vi.fn(async () => {}), releaseLock: vi.fn() };
  const port = {
    open: vi.fn(async () => {}),
    close: vi.fn(async () => {}),
    readable: { getReader: () => reader },
    writable: { getWriter: () => writer },
  };
  vi.stubGlobal("isSecureContext", true);
  vi.stubGlobal("navigator", {
    serial: { requestPort: vi.fn(async () => port) },
  });
  const t = await openSerial(vi.fn(), vi.fn());
  await t.send(new Uint8Array([22, 3]));
  expect(writer.write).toHaveBeenCalledWith(new Uint8Array([60, 2, 0, 22, 3]));
  await t.close();
  expect(reader.cancel).toHaveBeenCalledOnce();
  expect(reader.releaseLock).toHaveBeenCalledOnce();
  expect(port.close).toHaveBeenCalledOnce();
});

it("unterscheidet Portbelegung und Auswahlabbruch ohne Hardwareursache zu erfinden", async () => {
  expect(serialError(new DOMException("User cancelled", "NotFoundError")).message).toContain("ausgewählt");
  expect(serialError(new Error("Failed to execute 'open' on 'SerialPort': Failed to open serial port.")).message).toContain("Mögliche Ursachen");
  const port = { open: vi.fn(async () => { throw new Error("Failed to open serial port."); }) };
  vi.stubGlobal("isSecureContext", true);
  vi.stubGlobal("navigator", { serial: { requestPort: vi.fn(async () => port) } });
  await expect(openSerial(vi.fn(), vi.fn())).rejects.toThrow("USB-Port konnte nicht geöffnet");
});

it("meldet fehlenden Secure Context und nicht unterstützte Browser ohne Device-Dialog",async()=>{
  vi.stubGlobal("navigator", {});
  vi.stubGlobal("isSecureContext", false);
  await expect(openSerial(vi.fn(),vi.fn())).rejects.toThrow("sicheren Browserkontext");
  vi.stubGlobal("isSecureContext", true);
  await expect(openSerial(vi.fn(),vi.fn())).rejects.toThrow("unterstützt Web Serial nicht");
});
it("unterscheidet verweigerte Berechtigung und Browserabbruch",()=>{
  expect(serialError(new DOMException("denied","NotAllowedError")).message).toContain("verweigert");
  expect(serialError(new DOMException("cancelled","AbortError")).message).toContain("abgebrochen");
});
