import {
  contact,
  hex,
  packet,
  selfInfo,
  signed,
  traceCommand,
  traceReply,
  view,
  type Station,
  type TraceReply,
  type Packet,
} from "./protocol";
import { openBLE, openSerial, type Transport } from "./transport";
export interface LocalEvent {
  id: string;
  at: string;
  type: string;
  source: string;
  snr?: number;
  rssi?: number;
  packet?: Packet;
  detail: string;
}
export interface Test {
  id: string;
  at: string;
  route: string[];
  status: string;
  firmware: string;
  hashWidth?: number;
  reply?: TraceReply;
  detail: string;
  source: string;
}
type Pending = {
  accept: (b: Uint8Array) => boolean;
  resolve: (b: Uint8Array) => void;
  reject: (e: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};
export class NodeClient {
  transport?: Transport;
  connected = false;
  busy = false;
  stations: Station[] = [];
  info?: ReturnType<typeof selfInfo>;
  firmware = "Unbekannt";
  protocol = 0;
  events: LocalEvent[] = [];
  tests: Test[] = [];
  onChange = () => {};
  private pending?: Pending;
  private active?: Test;
  private traceTimer?: ReturnType<typeof setTimeout>;
  private lastSend = 0;
  private emit() {
    this.onChange();
  }
  private event(type: string, detail: string, extra: Partial<LocalEvent> = {}) {
    this.events = [
      {
        id: crypto.randomUUID(),
        at: new Date().toISOString(),
        type,
        source: "Lokaler Companion",
        detail,
        ...extra,
      },
      ...this.events,
    ].slice(0, 1000);
    this.emit();
  }
  async connect(kind: "ble" | "serial") {
    if (this.busy || this.transport)
      throw Error("Bitte bestehende Verbindung zuerst trennen.");
    this.busy = true;
    this.emit();
    try {
      this.stations = [];
      this.info = undefined;
      this.protocol = 0;
      this.firmware = "Unbekannt";
      this.transport = await (kind === "ble" ? openBLE : openSerial)(
        (b) => this.receive(b),
        () => this.lost(),
      );
      const device = await this.request(
        new Uint8Array([22, 3]),
        (b) => b[0] === 13,
      );
      this.protocol = device[1] ?? 0;
      this.firmware =
        new TextDecoder()
          .decode(
            device.length >= 80 ? device.slice(60, 80) : device.slice(8, 60),
          )
          .split("\0")[0]
          .trim() || "Nicht geliefert";
      const start = new Uint8Array([
        1,
        1,
        0,
        0,
        0,
        0,
        0,
        0,
        ...new TextEncoder().encode("Hessen Analyzer"),
      ]);
      this.info = selfInfo(await this.request(start, (b) => b[0] === 5));
      await this.request(new Uint8Array([4]), (b) => b[0] === 4, 20000);
      this.connected = true;
      this.event("Verbindung", "Gerätedaten gelesen.");
    } catch (e) {
      await this.disconnect();
      throw e;
    } finally {
      this.busy = false;
      this.emit();
    }
  }
  private request(
    command: Uint8Array,
    accept: Pending["accept"],
    timeout = 8000,
  ) {
    if (this.pending)
      return Promise.reject(Error("Geräteanfrage läuft bereits."));
    return new Promise<Uint8Array>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending = undefined;
        reject(Error("Gerät antwortet nicht. Bitte neu verbinden."));
      }, timeout);
      this.pending = { accept, resolve, reject, timer };
      this.transport!.send(command).catch((e) => {
        if (this.pending?.timer === timer) {
          clearTimeout(timer);
          this.pending = undefined;
          reject(e);
        }
      });
    });
  }
  receive(b: Uint8Array) {
    try {
      if (!b.length) throw Error("Leerer Rahmen.");
      if (b[0] === 1 && this.pending) {
        const p = this.pending;
        this.pending = undefined;
        clearTimeout(p.timer);
        p.reject(Error(`Gerätefehler ${b[1] ?? "unbekannt"}`));
      } else if (this.pending?.accept(b)) {
        const p = this.pending;
        this.pending = undefined;
        clearTimeout(p.timer);
        p.resolve(b);
      }
      if (b[0] === 3 || b[0] === 138) {
        const s = contact(b);
        this.stations = [
          ...this.stations.filter((x) => x.key !== s.key),
          s,
        ].slice(-5000);
        this.emit();
      }
      if (b[0] === 128) {
        this.event(
          "Advert",
          "Kennung beobachtet; Kontaktliste kann älter sein.",
          { source: hex(b.slice(1, 33)) },
        );
      }
      if (b[0] === 136) {
        if (b.length < 5) throw Error("Empfangslog unvollständig.");
        this.event("Empfang", "Funkpaket am eigenen Node beobachtet.", {
          snr: signed(b[1]) / 4,
          rssi: signed(b[2]),
          packet: packet(b.slice(3)),
        });
      }
      if (b[0] === 131)
        this.event(
          "Nachricht",
          "Das Gerät meldet wartende Nachrichten. Inhalte werden nicht automatisch ausgelesen.",
        );
      if (b[0] === 130)
        this.event(
          "Bestätigung",
          "Empfangsbestätigung beobachtet; ohne zugehörigen Sendetest keine Zustellzuordnung.",
        );
      if (b[0] === 137) {
        const reply = traceReply(b);
        this.event("Trace", "Trace-Antwort empfangen.", { snr: reply.lastSnr });
        if (
          this.active &&
          Number(this.active.id) === reply.tag &&
          reply.auth === 0
        ) {
          const forward = this.active.route.map((k) =>
            k.slice(0, (this.active!.hashWidth ?? 1) * 2),
          );
          const expected = [...forward, ...forward.slice(0, -1).reverse()];
          if (
            reply.flags !== Math.log2(this.active.hashWidth ?? 1) ||
            reply.hashes.join(",") !== expected.join(",")
          ) {
            this.finish(
              "Protokollfehler",
              "Tag passt, aber Antwortpfad weicht von der Anfrage ab.",
            );
            return;
          }
          this.active.reply = reply;
          this.finish(
            "Antwort empfangen",
            "Passende Trace-Antwort; keine Nachrichtenzustellbestätigung.",
          );
        }
      }
    } catch (e) {
      this.event("Protokollfehler", String(e));
      if (
        b[0] === 137 &&
        this.active &&
        b.length >= 8 &&
        view(b).getUint32(4, true) === Number(this.active.id)
      )
        this.finish("Protokollfehler", "Antwortformat ungültig.");
    }
  }
  supportsMultibyte() {
    const v = this.firmware.match(/(?:^|\s)v?(\d+)\.(\d+)\.(\d+)/);
    return (
      !!v && (Number(v[1]) > 1 || (Number(v[1]) === 1 && Number(v[2]) >= 11))
    );
  }
  async trace(route: string[], width = 1) {
    if (!this.connected || this.busy || this.active || this.protocol < 3)
      throw Error("Node nicht bereit oder Trace-Protokoll nicht unterstützt.");
    if (Date.now() - this.lastSend < 15000)
      throw Error("Mindestens 15 Sekunden zwischen Sendetests warten.");
    if (width !== 1 && !this.supportsMultibyte())
      throw Error(
        "Mehrbyte-Trace benötigt eine erkennbare Firmwareversion ab 1.11.0.",
      );
    const hashes = route.map((key) => {
      if (!this.stations.some((s) => s.key === key && s.type === 2))
        throw Error("Route enthält unbekannten Repeater.");
      const h = key.slice(0, width * 2);
      if (this.stations.filter((s) => s.key.startsWith(h)).length !== 1)
        throw Error(
          `Hash ${h} ist mehrdeutig. Route nicht sicher adressierbar.`,
        );
      return h;
    });
    if (new Set(route).size !== route.length)
      throw Error("Repeater darf in der Hinroute nur einmal vorkommen.");
    // Return via the same intermediate repeaters. Trace path is a complete round trip.
    const path = [...hashes, ...hashes.slice(0, -1).reverse()];
    const tag = crypto.getRandomValues(new Uint32Array(1))[0];
    const command = traceCommand(tag, path, width);
    this.lastSend = Date.now();
    this.active = {
      id: String(tag),
      at: new Date().toISOString(),
      route: [...route],
      hashWidth: width,
      status: "An Gerät übergeben",
      firmware: this.firmware,
      source: "Lokaler Companion",
      detail: "Noch keine Funkantwort.",
    };
    this.tests = [this.active, ...this.tests].slice(0, 200);
    this.busy = true;
    this.emit();
    this.traceTimer = setTimeout(
      () =>
        this.finish(
          "Zeitüberschreitung",
          "Keine passende Antwort. Ursache nicht nachweisbar.",
        ),
      60000,
    );
    try {
      const sent = await this.request(
        command,
        (b) =>
          b[0] === 6 && b.length >= 10 && view(b).getUint32(2, true) === tag,
        8000,
      );
      if (this.active) {
        this.active.detail = "Gerät meldet Sendung; Funkantwort noch offen.";
        clearTimeout(this.traceTimer);
        this.traceTimer = setTimeout(
          () =>
            this.finish(
              "Zeitüberschreitung",
              "Keine passende Antwort. Ursache nicht nachweisbar.",
            ),
          Math.min(
            120000,
            Math.max(10000, view(sent).getUint32(6, true) + 5000),
          ),
        );
        this.emit();
      }
    } catch (e) {
      if (this.active) this.finish("Fehler", String(e));
    } finally {
      this.busy = false;
      this.emit();
    }
  }
  abort() {
    this.finish(
      "Abgebrochen",
      "Lokales Warten beendet. Bereits gesendete Funkpakete können nicht zurückgerufen werden.",
    );
  }
  private finish(status: string, detail: string) {
    clearTimeout(this.traceTimer);
    if (this.active) {
      this.active.status = status;
      this.active.detail = detail;
      this.active = undefined;
    }
    this.emit();
  }
  private lost() {
    this.connected = false;
    this.finish("Abgebrochen", "Verbindung verloren.");
    if (this.pending) {
      clearTimeout(this.pending.timer);
      this.pending.reject(Error("Verbindung verloren."));
      this.pending = undefined;
    }
    this.event(
      "Verbindung",
      "Verbindung getrennt. Erneutes Verbinden nur manuell.",
    );
  }
  async disconnect() {
    const t = this.transport;
    this.transport = undefined;
    this.lost();
    await t?.close();
  }
}
