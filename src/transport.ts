import { SerialDecoder } from "./protocol";
import { officialMeshCoreConstants as Official } from "./officialMeshCoreConstants";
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

/** Browser- und GATT-Fehler verständlich melden, ohne eine Hardwareursache zu erfinden. */
export function bleError(error: unknown): Error {
  const e = error instanceof Error ? error : new Error(String(error));
  if (e.name === "NotFoundError")
    return Error("Kein Bluetooth-Gerät ausgewählt oder Auswahl abgebrochen.");
  if (e.name === "NotAllowedError")
    return Error("Bluetooth-Zugriff verweigert. Website- und Geräteberechtigungen prüfen.");
  if (e.name === "SecurityError")
    return Error("Bluetooth durch Browser, Sicherheitskontext oder Richtlinie gesperrt.");
  if (e.name === "NotSupportedError")
    return Error("Bluetooth-Dienst oder GATT-Funktion wird nicht unterstützt.");
  if (e.name === "AbortError")
    return Error("Bluetooth-Geräteauswahl oder Verbindungsaufbau abgebrochen.");
  if (e.name === "NetworkError")
    return Error("Bluetooth-Verbindung abgebrochen. Gerät, Abstand und Berechtigung prüfen.");
  if (e.name === "InvalidStateError")
    return Error("Bluetooth-Gerät nicht bereit oder bereits anderweitig verbunden.");
  return Error("Bluetooth-Verbindung fehlgeschlagen. Gerät, GATT-Dienst und Firmware prüfen.");
}
export async function openBLE(
  receive: Receiver,
  disconnected: () => void,
): Promise<Transport> {
  if (typeof isSecureContext === "undefined" || !isSecureContext)
    throw Error("Web Bluetooth benötigt HTTPS oder localhost.");
  if (!("bluetooth" in navigator) || !navigator.bluetooth)
    throw Error("Dieser Browser unterstützt Web Bluetooth nicht.");
  let device: BluetoothDevice;
  try {
    device = await navigator.bluetooth.requestDevice({
      filters: [{ services: [Official.Ble.ServiceUuid] }],
    });
  } catch (error) {
    throw bleError(error);
  }
  if (!device.gatt) throw Error("Das ausgewählte Gerät bietet keinen Bluetooth-GATT-Zugang.");
  const gatt = device.gatt;
  let rx: BluetoothRemoteGATTCharacteristic | undefined;
  let closed = false;
  let lost = false;
  const onValue = () => {
    if (closed || lost || !rx?.value) return;
    const value = rx.value;
    receive(new Uint8Array(value.buffer, value.byteOffset, value.byteLength).slice());
  };
  const onDisconnected = () => {
    if (closed || lost) return;
    lost = true;
    rx?.removeEventListener("characteristicvaluechanged", onValue);
    device.removeEventListener("gattserverdisconnected", onDisconnected);
    disconnected();
  };
  device.addEventListener("gattserverdisconnected", onDisconnected);
  try {
    const server = await gatt.connect();
    const service = await server.getPrimaryService(Official.Ble.ServiceUuid);
    const tx = await service.getCharacteristic(Official.Ble.CharacteristicUuidRx);
    rx = await service.getCharacteristic(Official.Ble.CharacteristicUuidTx);
    rx.addEventListener("characteristicvaluechanged", onValue);
    await rx.startNotifications();
    return {
      send: async (b) => {
        if (closed || lost) throw Error("Bluetooth-Verbindung wurde getrennt.");
        await tx.writeValueWithResponse(b as unknown as BufferSource);
      },
      close: async () => {
        if (closed) return;
        closed = true;
        device.removeEventListener("gattserverdisconnected", onDisconnected);
        rx?.removeEventListener("characteristicvaluechanged", onValue);
        if (gatt.connected && rx) await rx.stopNotifications().catch(() => {});
        gatt.disconnect();
      },
    };
  } catch (error) {
    closed = true;
    device.removeEventListener("gattserverdisconnected", onDisconnected);
    rx?.removeEventListener("characteristicvaluechanged", onValue);
    gatt.disconnect();
    throw bleError(error);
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
          new Uint8Array([Official.SerialFrameTypes.Outgoing, b.length & 255, b.length >> 8, ...b]),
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
