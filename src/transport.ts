import { SerialDecoder } from "./protocol";
export interface Transport {
  send(b: Uint8Array): Promise<void>;
  close(): Promise<void>;
}
export type Receiver = (b: Uint8Array) => void;
export function capabilities() {
  return {
    secure: isSecureContext,
    ble: isSecureContext && "bluetooth" in navigator,
    serial: isSecureContext && "serial" in navigator,
  };
}
const uuid = (n: string) => `6e40000${n}-b5a3-f393-e0a9-e50e24dcca9e`;
export async function openBLE(
  receive: Receiver,
  disconnected: () => void,
): Promise<Transport> {
  const device = await navigator.bluetooth.requestDevice({
    filters: [{ services: [uuid("1")] }],
  });
  device.addEventListener("gattserverdisconnected", disconnected);
  try {
    const server = await device.gatt!.connect(),
      service = await server.getPrimaryService(uuid("1"));
    const tx = await service.getCharacteristic(uuid("2")),
      rx = await service.getCharacteristic(uuid("3"));
    rx.addEventListener("characteristicvaluechanged", () => {
      const d = rx.value!;
      receive(new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice());
    });
    await rx.startNotifications();
    return {
      send: async (b) => {
        await tx.writeValueWithResponse(b as unknown as BufferSource);
      },
      close: async () => {
        device.gatt?.disconnect();
      },
    };
  } catch (e) {
    device.gatt?.disconnect();
    throw e;
  }
}
export async function openSerial(
  receive: Receiver,
  disconnected: () => void,
): Promise<Transport> {
  const port = await navigator.serial.requestPort();
  await port.open({ baudRate: 115200 });
  const reader = port.readable!.getReader();
  const decoder = new SerialDecoder();
  let closing = false;
  const loop = (async () => {
    try {
      while (!closing) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value) decoder.push(value).forEach(receive);
      }
    } finally {
      reader.releaseLock();
      if (!closing) disconnected();
    }
  })();
  void loop.catch(() => {});
  return {
    send: async (b) => {
      const writer = port.writable!.getWriter();
      try {
        await writer.write(
          new Uint8Array([60, b.length & 255, b.length >> 8, ...b]),
        );
      } finally {
        writer.releaseLock();
      }
    },
    close: async () => {
      closing = true;
      await reader.cancel().catch(() => {});
      await loop.catch(() => {});
      await port.close();
    },
  };
}
