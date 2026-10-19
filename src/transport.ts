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
export function serialError(error: unknown): Error {
  const e = error instanceof Error ? error : new Error(String(error));
  if (e.name === "NotFoundError") return new Error("Keine serielle Schnittstelle ausgewählt oder Auswahl abgebrochen. Geräteauswahl erneut öffnen.");
  if (e.name === "NotAllowedError") return new Error("Zugriff auf die serielle Schnittstelle wurde verweigert. Browserberechtigung für dieses Gerät prüfen.");
  if (e.name === "AbortError") return new Error("Die serielle Geräteauswahl oder Portöffnung wurde abgebrochen.");
  if (e.name === "NotSupportedError") return new Error("Serielle Schnittstelle wird in diesem Browser oder durch dieses Gerät nicht unterstützt.");
  if (e.name === "SecurityError") return new Error("Serieller Zugriff blockiert. HTTPS/localhost, Browserberechtigungen und Richtlinien prüfen.");
  if (e.name === "InvalidStateError") return new Error("Serielle Schnittstelle ist bereits geöffnet. Andere Verbindung in diesem Browser zuerst trennen.");
  if (e.name === "NetworkError" || /failed to open serial port/i.test(e.message))
    return new Error("USB-Port konnte nicht geöffnet werden. Mögliche Ursachen: anderer Prozess hält den Port, Betriebssystemberechtigung, Gerät getrennt oder ungeeignete Firmware. Portbelegung und Geräte-Manager prüfen; aus dieser Meldung allein ist die Ursache nicht bestimmbar.");
  return new Error("Serielle Verbindung fehlgeschlagen: " + e.message);
}
export async function openSerial(
  receive: Receiver,
  disconnected: () => void,
): Promise<Transport> {
  if (typeof isSecureContext === "undefined" || !isSecureContext) {
    throw new Error("Web Serial benötigt einen sicheren Browserkontext: localhost oder gültiges HTTPS. HTTP über eine LAN-IP genügt nicht.");
  }
  if (!("serial" in navigator) || !navigator.serial) {
    throw new Error("Dieser Browser unterstützt Web Serial nicht. Für den PC-Node einen geeigneten Chromium-Browser verwenden.");
  }
  let port: SerialPort;
  try {
    port = await navigator.serial.requestPort();
    await port.open({ baudRate: 115200 });
  } catch (error) {
    throw serialError(error);
  }
  if (!port.readable || !port.writable) {
    await port.close().catch(() => {});
    throw new Error("Gerät hat keinen nutzbaren seriellen Lese-/Schreibkanal. Firmwaremodus prüfen.");
  }
  let reader: ReadableStreamDefaultReader<Uint8Array>;
  try {
    reader = port.readable.getReader();
  } catch (e) {
    await port.close().catch(() => {});
    throw serialError(e);
  }
  const decoder = new SerialDecoder();
  let closing = false;
  let reported = false;
  const notifyDisconnect = () => {
    if (closing || reported) return;
    reported = true;
    disconnected();
  };
  // Browser USB detach can occur while a reader is waiting for data.
  port.addEventListener?.("disconnect", notifyDisconnect);
  const loop = (async () => {
    try {
      while (!closing) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value) decoder.push(value).forEach(receive);
      }
    } finally {
      reader.releaseLock();
      notifyDisconnect();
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
      port.removeEventListener?.("disconnect", notifyDisconnect);
      await port.close();
    },
  };
}
