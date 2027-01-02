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
import {LocalLongRecording} from "./localLongRecording";
import { officialMeshCoreConstants as Official } from "./officialMeshCoreConstants";
import { planTrace } from "./routeValidation";
import { parseDeviceInfo, traceCapabilities, type DeviceInfo } from "./deviceInfo";
import { readBatteryMilliVolts } from "./meshcoreBattery";
import {measureCompanionClock,type LocalCompanionClock} from "./localCompanionClock";
import {parseLocalChannelInfo,encodeLocalChannelText,type LocalChannel} from "./localChannels";
import {decodeLocalCompanionStats,type LocalCompanionStats,type StatsType} from "./localDeviceStats";
import {decodeLocalChannelDatagram,type LocalChannelDatagram} from "./localChannelDatagram";
import {decodeLocalMessageMetadata} from "./localMessageMetadata";
import {encodeLocalContactText} from "./localContactMessages";
import {decodeLocalStatusResponse,encodeLocalStatusRequest,type LocalContactStatus} from "./localContactStatus";
import {decodeLocalTelemetryResponse,encodeLocalTelemetryRequest,type LocalTelemetry} from "./localTelemetry";
import {binaryResponseTag,decodeLocalNeighbours,encodeLocalNeighbourRequest,resolveLocalNeighbour,type LocalNeighbours,type LocalNeighbourOrder}from"./localNeighbours";
export interface LocalEvent {
  id: string;
  at: string;
  type: string;
  source: string;
  provenance?: "local" | "imported" | "derived" | "unknown";
  /** Companion version, when the device actually reported it. */
  firmware?: string;
  protocolVersion?: number;
  connectionId?: number;
  /** at is browser receipt time for live frames, historical timestamp for imports. */
  timeBasis?: "browser-receipt" | "recorded" | "unknown";
  uncertainty?: string;
  snr?: number;
  rssi?: number;
  /** A received TRACE_DATA packet is not itself a confirmed hop measurement. */
  traceMatch?: "matched" | "unmatched" | "invalid-auth" | "path-mismatch" | "unsupported-width";
  packet?: Packet;
  datagram?: Omit<LocalChannelDatagram, "snr">;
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
  provenance?: "local" | "imported" | "derived" | "unknown";
  protocolVersion?: number;
  replyAt?: string;
  timeBasis?: "browser-send" | "recorded" | "unknown";
  uncertainty?: string;
}
type Pending = {
  accept: (b: Uint8Array) => boolean;
  resolve: (b: Uint8Array) => void;
  reject: (e: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};
type StatusPending={key:string;resolve:(value:LocalContactStatus)=>void;reject:(error:Error)=>void;timer:ReturnType<typeof setTimeout>};
type TelemetryPending={key:string;resolve:(value:LocalTelemetry)=>void;reject:(error:Error)=>void;timer:ReturnType<typeof setTimeout>};
type NeighbourPending={key:string;tag?:number;count:number;offset:number;order:LocalNeighbourOrder;prefixBytes:number;resolve:(value:LocalNeighbours)=>void;reject:(error:Error)=>void;timer:ReturnType<typeof setTimeout>};
export class NodeClient {
  transport?: Transport;
  connected = false;
  busy = false;
  stations: Station[] = [];
  info?: ReturnType<typeof selfInfo>;
  deviceInfo?: DeviceInfo;
  firmware = "Unbekannt";
  batteryMilliVolts?: number;
  companionClock?:LocalCompanionClock;
  channels: LocalChannel[] = [];
  deviceStats: {at:string;stats:LocalCompanionStats}[] = [];
  contactStatuses:{at:string;key:string;stats:LocalContactStatus}[]=[];
  contactTelemetry:{at:string;key:string;telemetry:LocalTelemetry}[]=[];
  contactNeighbours:{at:string;key:string;result:LocalNeighbours}[]=[];
  protocol = 0;
  connectionKind?: "ble" | "serial";
  currentConnectionId?: number;
  lastReceivedAt?: string;
  lastConnectedAt?: string;
  lastDisconnectAt?: string;
  connectionError = "";
  events: LocalEvent[] = [];
  readonly longRecording=new LocalLongRecording();
  startLongRecording(){this.longRecording.start();this.emit()}
  stopLongRecording(){this.longRecording.stop();this.emit()}
  clearLongRecording(){this.longRecording.clear();this.emit()}
  tests: Test[] = [];
  onChange = () => {};
  private pending?: Pending;
  private statusPending?:StatusPending;
  private telemetryPending?:TelemetryPending;
  private neighbourPending?:NeighbourPending;
  private active?: Test;
  private traceTimer?: ReturnType<typeof setTimeout>;
  private lastSend = 0;
  // Ignore callbacks from transports that belong to an older connection.
  private connectionGeneration = 0;
  // A new port must not open until the old transport has released its resources.
  private closing: Promise<void> = Promise.resolve();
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
        provenance: "local" as const,
        ...(this.currentConnectionId!==undefined?{connectionId:this.currentConnectionId}:{}),
        timeBasis: "browser-receipt" as const,
        uncertainty: "Browser-Empfangszeit; Zeitpunkt der Funkübertragung nicht unabhängig verifiziert.",
        ...(this.connected && this.firmware!=="Unbekannt" ? {firmware:this.firmware}:{}),
        ...(this.protocol>0?{protocolVersion:this.protocol}:{}),
        detail,
        ...extra,
      },
      ...this.events,
    ].slice(0, 1000);
    this.longRecording.record(this.events[0]);
    this.emit();
  }
  async connect(kind: "ble" | "serial") {
    if (this.busy || this.transport)
      throw Error("Bitte bestehende Verbindung zuerst trennen.");
    this.busy = true;
    const generation = ++this.connectionGeneration;
    this.connectionError = "";
    this.connectionKind = kind;
    this.lastReceivedAt = undefined;
    this.emit();
    try {
      await this.closing;
      if (generation !== this.connectionGeneration)
        throw Error("Verbindungsaufbau wurde abgebrochen.");
      this.stations = [];
      this.info = undefined;
      this.deviceInfo = undefined;
      this.protocol = 0;
      this.firmware = "Unbekannt";
      this.batteryMilliVolts = undefined;
      this.companionClock=undefined;
      this.channels = [];
      this.deviceStats = [];
      this.contactStatuses=[];
      this.contactTelemetry=[];
      this.contactNeighbours=[];
      const opened = await (kind === "ble" ? openBLE : openSerial)(
        (b) => { if (generation === this.connectionGeneration) this.receive(b); },
        () => { if (generation === this.connectionGeneration) void this.lost(); },
      );
      if (generation !== this.connectionGeneration) {
        await opened.close();
        throw Error("Verbindungsaufbau wurde abgebrochen.");
      }
      this.transport = opened;
      this.currentConnectionId = generation;
      // Official Companion protocol: APP_START must be the first command.
      // Await its self-info response before querying the firmware version.
      const start = new Uint8Array([
        Official.CommandCodes.AppStart, 0, 0, 0, 0, 0, 0, 0,
        ...new TextEncoder().encode("Hessen Analyzer"),
      ]);
      this.info = selfInfo(await this.request(start, (b) => b[0] === Official.ResponseCodes.SelfInfo));
      const device = await this.request(
        new Uint8Array([Official.CommandCodes.DeviceQuery, 3]),
        (b) => b[0] === Official.ResponseCodes.DeviceInfo,
      );
      this.deviceInfo = parseDeviceInfo(device);
      // DeviceInfo byte 1 is a response FORMAT revision, not firmware semver.
      this.protocol = this.deviceInfo.formatVersion; // legacy persisted label
      this.firmware = this.deviceInfo.firmwareVersion || "Unbekannt";
      await this.request(new Uint8Array([Official.CommandCodes.GetContacts]), (b) => b[0] === Official.ResponseCodes.EndOfContacts, 20000);
      // A USB/BLE disconnect may arrive in the same task as the final reply.
      // Never claim a live connection whose transport has already been revoked.
      if (generation !== this.connectionGeneration || this.transport !== opened)
        throw Error("Verbindung während der Geräteinitialisierung getrennt.");
      this.connected = true;
      this.lastConnectedAt = new Date().toISOString();
      this.event("Verbindung", "Gerätedaten gelesen.");
    } catch (e) {
      // The current attempt may already have been invalidated by a manual
      // disconnect or a transport-loss callback during device initialization.
      // Do not run cleanup twice or overwrite a deliberate disconnect status.
      if (generation === this.connectionGeneration) {
        await this.lost("error");
        this.connectionError=e instanceof Error?e.message:String(e);
      }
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
      if (b[0] === Official.ResponseCodes.Error && this.pending) {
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
      if (b[0] === Official.ResponseCodes.Contact || b[0] === Official.PushCodes.NewAdvert) {
        const s = contact(b);
        this.stations = [
          ...this.stations.filter((x) => x.key !== s.key),
          s,
        ].slice(-5000);
        this.emit();
      }
      if (b[0] === Official.PushCodes.Advert) {
        // PUSH_CODE_ADVERT: 1 byte code plus complete 32-byte public key.
        if (b.length < 33) throw Error("Stationsankündigung ohne vollständige 32-Byte-Kennung.");
        this.event(
          "Advert",
          "Kennung beobachtet; Kontaktliste kann älter sein.",
          { source: hex(b.slice(1, 33)) },
        );
      }
      if (b[0] === Official.PushCodes.LogRxData) {
        if (b.length < 5) throw Error("Empfangslog unvollständig.");
        this.event("Empfang", "Funkpaket am eigenen Node beobachtet.", {
          snr: signed(b[1]) / 4,
          rssi: signed(b[2]),
          packet: packet(b.slice(3)),
        });
      }
      if (b[0] === Official.ResponseCodes.ChannelDataRecv) {
        // MeshCore 0x1B contains opaque channel data. The Analyzer only
        // retains the documented header fields and on-node SNR.
        const {snr, ...datagram} = decodeLocalChannelDatagram(b);
        this.event("Kanal-Datagramm",
          "Empfangenes Kanal-Datagramm: Kanal " + datagram.channelIndex +
          ", Datentyp 0x" + datagram.dataType.toString(16).padStart(4,"0") +
          ", " + datagram.payloadBytes + " Nutzdatenbytes; Empfang " +
          (datagram.route==="direct"?"direkt":"per Flood") +
          ". Kein Inhalt, Absender oder bestätigter Pfad gespeichert.",
          {snr, datagram});
      }
      if ([
        Official.ResponseCodes.ContactMsgRecv,
        Official.ResponseCodes.ChannelMsgRecv,
        Official.ResponseCodes.ContactMsgRecvV3,
        Official.ResponseCodes.ChannelMsgRecvV3,
      ].some(code=>code===b[0])) {
        const metadata=decodeLocalMessageMetadata(b);
        const route=metadata.route==="direct"?"direkt":metadata.pathHops+" Hop(s) laut Companion";
        this.event(
          metadata.kind==="contact"?"Kontakt-Nachrichtenmetadaten":"Kanal-Nachrichtenmetadaten",
          "Manuell abgerufene Nachricht: "+metadata.textBytes+
          " Inhaltsbyte(s) verworfen, Typ "+metadata.textType+", "+route+
          ", Senderzeit "+metadata.senderTimestamp+". Kein Text oder Kontaktpräfix gespeichert.",
          metadata.snr===undefined?{}:{snr:metadata.snr},
        );
      }
      if (b[0] === Official.PushCodes.MessagesWaiting)
        this.event(
          "Nachricht",
          "Das Gerät meldet wartende Nachrichten. Inhalte werden nicht automatisch ausgelesen.",
        );
      if (b[0] === Official.PushCodes.Ack)
        this.event(
          "Bestätigung",
          "Empfangsbestätigung beobachtet; ohne zugehörigen Sendetest keine Zustellzuordnung.",
        );
      if (b[0] === Official.PushCodes.ControlData) {
        // Official MeshCore Companion ControlData push (0x8E).
        // Log metadata only; control payload may be sensitive.
        this.event("Steuerdaten", "Companion-Steuerdaten empfangen; Inhalte werden nicht gespeichert.");
      }
      if (b[0] === Official.PushCodes.TraceData) {
        const reply = traceReply(b);
        const active = this.active;
        const sameTag = !!active && Number(active.id) === reply.tag;
        let traceMatch: NonNullable<LocalEvent["traceMatch"]> =
          reply.flags === 3 ? "unsupported-width" : "unmatched";
        if (active && sameTag) {
          if (reply.auth !== 0) {
            traceMatch = "invalid-auth";
          } else {
            const width = active.hashWidth ?? 1;
            const forward = active.route.map(k=>k.slice(0,width*2).toLowerCase());
            const expected = [...forward,...forward.slice(0,-1).reverse()];
            // A new contact can introduce a hash collision while an earlier
            // trace request is in flight. Revalidate against current contacts
            // before treating the reply as evidence for named repeaters.
            const currentPlan=planTrace(this.stations,active.route,width,this.supportsMultibyte());
            traceMatch = currentPlan.valid &&
              currentPlan.path.length === expected.length &&
              currentPlan.path.every((hash,i)=>hash === expected[i]) &&
              reply.flags === Math.log2(width) &&
              reply.hashes.length === expected.length &&
              reply.hashes.every((hash,i)=>hash.toLowerCase() === expected[i])
              ? "matched" : "path-mismatch";
          }
        }
        const descriptions:Record<NonNullable<LocalEvent["traceMatch"]>,string> = {
          matched:"Passende Trace-Antwort zum aktiven Test beobachtet; kein dauerhafter Online-Nachweis.",
          unmatched:"Trace-Rahmen beobachtet, keinem aktiven Test-Tag zugeordnet; kein Hop-Nachweis.",
          "invalid-auth":"Trace-Tag passt, Auth-Wert nicht gültig; keine bestätigte Messung.",
          "path-mismatch":"Trace-Tag passt, Hashbreite, Kontakthash oder Antwortpfad nicht eindeutig; kein Hop-Nachweis.",
          "unsupported-width":"8-Byte-Trace-Rahmen beobachtet; aktive 8-Byte-Tests nicht freigegeben.",
        };
        // Final SNR is local reception signal strength, not a verified hop SNR.
        this.event("Trace",descriptions[traceMatch],{snr:reply.lastSnr,traceMatch});
        if (sameTag && traceMatch==="path-mismatch") {
          this.finish("Protokollfehler",
            "Tag passt, aber Hashbreite, Kontakthash oder Antwortpfad sind nicht mehr eindeutig.");
        } else if (active && sameTag && traceMatch==="matched") {
          active.reply = reply;
          active.replyAt = new Date().toISOString();
          this.finish("Antwort empfangen",
            "Passende Trace-Antwort; keine Nachrichtenzustellbestätigung.");
        }
      }
      if (b[0] === Official.PushCodes.PathUpdate)
        this.event("Pfadaktualisierung", "Der Companion meldet eine lokale Pfadänderung; Inhalte werden nicht als bestätigte Funkstrecke interpretiert.");
      if (b[0] === Official.PushCodes.RawData)
        this.event("Rohdaten", "Lokale Rohdatenbenachrichtigung empfangen; Payload wird nicht gespeichert.");
      if (b[0] === Official.PushCodes.StatusResponse) {
        const pending=this.statusPending;
        if(pending && b.length>=8 && hex(b.slice(2,8))===pending.key.slice(0,12)){
          const stats=decodeLocalStatusResponse(b,pending.key);
          this.statusPending=undefined;clearTimeout(pending.timer);
          this.contactStatuses=[
            {at:new Date().toISOString(),key:pending.key,stats},
            ...this.contactStatuses.filter(x=>x.key!==pending.key),
          ].slice(0,50);
          pending.resolve(stats);
          this.event("Kontaktstatus","Statusdaten des ausdrücklich gewählten Kontakts empfangen; Momentaufnahme, kein Online- oder Zustellnachweis.");
        }else{
          this.event("Statusantwort","Nicht zugeordnete Statusantwort empfangen; Inhalte nicht als Kontaktstatus gespeichert.");
        }
      }
      if (b[0] === Official.PushCodes.TelemetryResponse) {
        const pending=this.telemetryPending;
        if(pending&&b.length>=8&&hex(b.slice(2,8))===pending.key.slice(0,12)){
          const telemetry=decodeLocalTelemetryResponse(b,pending.key);
          this.telemetryPending=undefined;clearTimeout(pending.timer);
          this.contactTelemetry=[{at:new Date().toISOString(),key:pending.key,telemetry},...this.contactTelemetry.filter(x=>x.key!==pending.key)].slice(0,50);
          pending.resolve(telemetry);
          this.event("Kontakttelemetrie","Telemetrie des ausdrücklich gewählten Kontakts empfangen; Rohdaten nicht gespeichert, kein Online- oder Standortnachweis.");
        }else this.event("Telemetrieantwort","Nicht zugeordnete Telemetrieantwort empfangen; Payload nicht gespeichert.");
      }
      if (b[0] === Official.PushCodes.BinaryResponse) {
        const pending=this.neighbourPending;
        if(pending&&pending.tag!==undefined&&binaryResponseTag(b)===pending.tag){
          const result={...decodeLocalNeighbours(b,pending.tag,pending.prefixBytes),offset:pending.offset,requestedCount:pending.count,order:pending.order};
          this.neighbourPending=undefined;clearTimeout(pending.timer);
          this.contactNeighbours=[{at:new Date().toISOString(),key:pending.key,result},...this.contactNeighbours.filter(x=>!(x.key===pending.key&&x.result.offset===pending.offset&&x.result.order===pending.order&&x.result.prefixBytes===pending.prefixBytes))].slice(0,50);
          pending.resolve(result);
          this.event("Repeater-Nachbarn","Getaggte Nachbarantwort des ausdrücklich gewählten Repeaters ausgewertet; kein direkter Link- oder Online-Nachweis.");
        }else this.event("Binärantwort", "Nicht zugeordnete Binärantwort empfangen; Inhalte werden nicht gespeichert.");
      }
      if (b[0] === Official.PushCodes.PathDiscoveryResponse)
        this.event("Pfadsuche", "Antwort einer Pfadsuche empfangen; ohne explizite Anfragezuordnung kein bestätigter Pfad.");
      if (b[0] === Official.PushCodes.ContactDeleted) {
        if (b.length < 33) throw Error("Kontaktlöschung ohne vollständige 32-Byte-Kennung.");
        const deleted=hex(b.slice(1,33));
        this.stations=this.stations.filter(station=>station.key!==deleted);
        this.event("Kontaktänderung", "Der Companion meldet einen entfernten Kontakt.",{source:deleted});
      }
      if (b[0] === Official.PushCodes.ContactsFull)
        this.event("Kontaktgrenze", "Der Companion meldet eine volle Kontaktliste.");
      // Only a successfully parsed frame from the current transport updates
      // this timestamp; import and historical recordings never touch it.
      if ([Official.ResponseCodes.Contact,Official.ResponseCodes.EndOfContacts,Official.ResponseCodes.SelfInfo,Official.ResponseCodes.DeviceInfo,Official.ResponseCodes.ContactMsgRecv,Official.ResponseCodes.ChannelMsgRecv,Official.ResponseCodes.NoMoreMessages,Official.ResponseCodes.ContactMsgRecvV3,Official.ResponseCodes.ChannelMsgRecvV3,Official.ResponseCodes.ChannelDataRecv,...Object.values(Official.PushCodes)].some(code=>code===b[0]))
        this.lastReceivedAt=new Date().toISOString();
    } catch (e) {
      this.event("Protokollfehler", String(e));
      if (
        b[0] === Official.PushCodes.TraceData &&
        this.active &&
        b.length >= 8 &&
        view(b).getUint32(4, true) === Number(this.active.id)
      )
        this.finish("Protokollfehler", "Antwortformat ungültig.");
    }
  }
  traceCapabilities() { return traceCapabilities(this.deviceInfo); }
  supportsMultibyte() { return this.traceCapabilities().confirmedMultibyte; }
  /** Manually fetch exactly one queued item. Message text and contact prefix are discarded. */
  async readNextMessageMetadata():Promise<"empty"|"message"|"datagram">{
    if(!this.connected || !this.transport || this.protocol<3)
      throw Error("Nachrichtenmetadaten nur mit kompatiblem verbundenen Companion lesbar.");
    if(this.busy || this.active || this.pending)
      throw Error("Gerät ist beschäftigt; keine Nachricht abgerufen.");
    this.busy=true;this.emit();
    try{
      const accepted=[
        Official.ResponseCodes.ContactMsgRecv,
        Official.ResponseCodes.ChannelMsgRecv,
        Official.ResponseCodes.NoMoreMessages,
        Official.ResponseCodes.ContactMsgRecvV3,
        Official.ResponseCodes.ChannelMsgRecvV3,
        Official.ResponseCodes.ChannelDataRecv,
      ] as number[];
      const frame=await this.request(
        new Uint8Array([Official.CommandCodes.SyncNextMessage]),
        b=>accepted.includes(b[0]),
      );
      if(frame[0]===Official.ResponseCodes.NoMoreMessages)return "empty";
      if(frame[0]===Official.ResponseCodes.ChannelDataRecv)return "datagram";
      return "message";
    }finally{this.busy=false;this.emit();}
  }

  /** Official GET_STATS: local-only counters, no radio command. */
  async readDeviceStats(type:StatsType):Promise<LocalCompanionStats>{
    if(!this.connected || !this.transport || this.protocol<3)
      throw Error("Gerätestatistik nur mit kompatiblem verbundenen Companion lesbar.");
    if(this.busy || this.active || this.pending)
      throw Error("Gerät beschäftigt; keine neue Statistikabfrage gestartet.");
    if(type!==0&&type!==1&&type!==2)
      throw Error("Unbekannter Gerätestatistiktyp.");
    this.busy=true;this.emit();
    try{
      const frame=await this.request(
        new Uint8Array([Official.CommandCodes.GetStats,type]),
        b=>b[0]===Official.ResponseCodes.Stats && b[1]===type,
      );
      const decoded=decodeLocalCompanionStats(frame);
      this.deviceStats=[
        ...this.deviceStats.filter(x=>x.stats.type!==type),
        {at:new Date().toISOString(),stats:decoded},
      ].sort((a,b)=>a.stats.type-b.stats.type);
      this.lastReceivedAt=new Date().toISOString();
      this.event("Gerätestatus","Lokale Companion-Zähler gelesen; keine Funkreichweite oder Zustellung bestätigt.");
      return decoded;
    }finally{this.busy=false;this.emit();}
  }

  /** GET_CHANNEL does return secrets, but we keep only the local name/index. */
  async loadChannels(): Promise<LocalChannel[]> {
    if (!this.connected || !this.transport || this.protocol<3)
      throw Error("Kanalabfrage benötigt einen kompatiblen verbundenen Companion.");
    if (this.busy || this.active || this.pending)
      throw Error("Gerät ist beschäftigt; Kanalabfrage später wiederholen.");
    const reported = this.deviceInfo?.maxChannels;
    if (!Number.isInteger(reported) || reported===undefined || reported<1 || reported>32)
      throw Error("Gemeldete Kanalanzahl fehlt oder wurde für diese Version nicht geprüft.");
    this.busy=true;
    this.channels=[];
    this.emit();
    const results:LocalChannel[]=[];
    try {
      for(let idx=0;idx<reported;idx++){
        const response=await this.request(
          new Uint8Array([Official.CommandCodes.GetChannel,idx]),
          b=>b[0]===Official.ResponseCodes.ChannelInfo,
        );
        const channel=parseLocalChannelInfo(response);
        if(channel.index!==idx)
          throw Error("Companion gab einen anderen Kanalindex als angefragt zurück.");
        if(channel.name)results.push(channel);
      }
      this.channels=results;
      this.event("Gerätestatus",results.length+" lokale Kanalnamen gelesen; Geheimnisse nicht übernommen.");
      return [...results];
    } catch(e) {
      this.channels=[];
      throw e;
    } finally {
      this.busy=false;this.emit();
    }
  }


  /** Explicit meshcore.js GET_NEIGHBOURS request to one exact local repeater. */
  async requestRepeaterNeighbours(contactKey:string,count=20,offset=0,order:LocalNeighbourOrder=2,prefixBytes=8):Promise<LocalNeighbours>{
    if(!this.connected||!this.transport||this.protocol<3)throw Error("Nachbarabfrage benötigt einen kompatiblen verbundenen Companion.");
    if(this.busy||this.active||this.pending||this.statusPending||this.telemetryPending||this.neighbourPending)throw Error("Gerät ist beschäftigt; Nachbarabfrage nicht gestartet.");
    const normalized=contactKey.trim().toLowerCase();
    const matches=this.stations.filter(contact=>contact.key.toLowerCase()===normalized&&contact.type===2);
    if(matches.length!==1)throw Error("Nachbarziel muss genau einem vollständigen lokalen Repeaterkontakt entsprechen.");
    if(Date.now()-this.lastSend<15000)throw Error("Mindestens 15 Sekunden Abstand zwischen aktiven Sendetests einhalten.");
    const command=encodeLocalNeighbourRequest(normalized,count,offset,order,prefixBytes);
    this.busy=true;this.lastSend=Date.now();this.emit();
    let resolveResult!:(value:LocalNeighbours)=>void,rejectResult!:(error:Error)=>void;
    const result=new Promise<LocalNeighbours>((resolve,reject)=>{resolveResult=resolve;rejectResult=reject;});
    void result.catch(()=>{});
    this.neighbourPending={key:normalized,count,offset,order,prefixBytes,resolve:resolveResult,reject:rejectResult,timer:setTimeout(()=>{
      if(this.neighbourPending?.key===normalized){this.neighbourPending=undefined;rejectResult(Error("Keine passende Nachbarantwort im erwarteten Zeitfenster."));}
    },120000)};
    try{
      const sent=await this.request(command,b=>b[0]===Official.ResponseCodes.MessageSent&&b.length>=10);
      const pending=this.neighbourPending;
      if(pending?.key===normalized){
        pending.tag=view(sent).getUint32(2,true);clearTimeout(pending.timer);
        const timeout=Math.min(120000,Math.max(10000,view(sent).getUint32(6,true)+5000));
        pending.timer=setTimeout(()=>{if(this.neighbourPending?.key===normalized){this.neighbourPending=undefined;rejectResult(Error("Keine passende Nachbarantwort im erwarteten Zeitfenster."));}},timeout);
      }
      return await result;
    }catch(e){
      if(this.neighbourPending?.key===normalized){clearTimeout(this.neighbourPending.timer);this.neighbourPending=undefined;rejectResult(e instanceof Error?e:Error(String(e)));}
      throw e;
    }finally{this.busy=false;this.emit();}
  }

  /** Explicit telemetry request; decoded values stay browser-local. */
  async requestContactTelemetry(contactKey:string):Promise<LocalTelemetry>{
    if(!this.connected||!this.transport||this.protocol<3)throw Error("Telemetrie benötigt einen kompatiblen verbundenen Companion.");
    if(this.busy||this.active||this.pending||this.statusPending||this.telemetryPending)throw Error("Gerät ist beschäftigt; Telemetrieanfrage nicht gestartet.");
    const normalized=contactKey.trim().toLowerCase();
    if(this.stations.filter(x=>x.key.toLowerCase()===normalized).length!==1)throw Error("Telemetrieziel muss genau einem vollständigen lokalen Kontakt entsprechen.");
    if(resolveLocalNeighbour(normalized.slice(0,12),this.stations).state!=="unique")throw Error("Das 6-Byte-Antwortpräfix des Telemetrieziels ist in der lokalen Kontaktliste nicht eindeutig. Keine Funkanfrage gesendet.");
    if(Date.now()-this.lastSend<15000)throw Error("Mindestens 15 Sekunden Abstand zwischen aktiven Sendetests einhalten.");
    this.busy=true;this.lastSend=Date.now();this.emit();
    let resolveResult!:(value:LocalTelemetry)=>void,rejectResult!:(error:Error)=>void;
    const result=new Promise<LocalTelemetry>((resolve,reject)=>{resolveResult=resolve;rejectResult=reject;});
    void result.catch(()=>{});
    this.telemetryPending={key:normalized,resolve:resolveResult,reject:rejectResult,timer:setTimeout(()=>{
      if(this.telemetryPending?.key===normalized){this.telemetryPending=undefined;rejectResult(Error("Keine passende Telemetrieantwort im erwarteten Zeitfenster."));}
    },120000)};
    try{
      const sent=await this.request(encodeLocalTelemetryRequest(normalized),b=>b[0]===Official.ResponseCodes.MessageSent&&b.length>=10);
      if(this.telemetryPending?.key===normalized){
        clearTimeout(this.telemetryPending.timer);
        const timeout=Math.min(120000,Math.max(10000,view(sent).getUint32(6,true)+5000));
        this.telemetryPending.timer=setTimeout(()=>{
          if(this.telemetryPending?.key===normalized){this.telemetryPending=undefined;rejectResult(Error("Keine passende Telemetrieantwort im erwarteten Zeitfenster."));}
        },timeout);
      }
      return await result;
    }catch(e){
      if(this.telemetryPending?.key===normalized){clearTimeout(this.telemetryPending.timer);this.telemetryPending=undefined;rejectResult(e instanceof Error?e:Error(String(e)));}
      throw e;
    }finally{this.busy=false;this.emit();}
  }

  /** Explicit active radio request for one exact local repeater/room contact. */
  async requestContactStatus(contactKey:string):Promise<LocalContactStatus>{
    if(!this.connected || !this.transport || this.protocol<3)throw Error("Kontaktstatus benötigt einen kompatiblen verbundenen Companion.");
    if(this.busy || this.active || this.pending || this.statusPending || this.telemetryPending)throw Error("Gerät ist beschäftigt; Statusanfrage nicht gestartet.");
    const normalized=contactKey.trim().toLowerCase();
    const matches=this.stations.filter(contact=>contact.key.toLowerCase()===normalized&&(contact.type===2||contact.type===3));
    if(matches.length!==1)throw Error("Statusziel muss genau einem lokalen Repeater- oder Room-Kontakt entsprechen.");
    if(resolveLocalNeighbour(normalized.slice(0,12),this.stations).state!=="unique")throw Error("Das 6-Byte-Antwortpräfix des Statusziels ist in der lokalen Kontaktliste nicht eindeutig. Keine Funkanfrage gesendet.");
    if(Date.now()-this.lastSend<15000)throw Error("Mindestens 15 Sekunden Abstand zwischen aktiven Sendetests einhalten.");
    this.busy=true;this.lastSend=Date.now();this.emit();
    let resolveResult!:(value:LocalContactStatus)=>void,rejectResult!:(error:Error)=>void;
    const result=new Promise<LocalContactStatus>((resolve,reject)=>{resolveResult=resolve;rejectResult=reject;});
    void result.catch(()=>{});
    this.statusPending={key:normalized,resolve:resolveResult,reject:rejectResult,timer:setTimeout(()=>{
      if(this.statusPending?.key===normalized){this.statusPending=undefined;rejectResult(Error("Keine passende Statusantwort im erwarteten Zeitfenster."));}
    },120000)};
    try{
      const sent=await this.request(encodeLocalStatusRequest(normalized),b=>b[0]===Official.ResponseCodes.MessageSent&&b.length>=10);
      if(this.statusPending?.key===normalized){
        clearTimeout(this.statusPending.timer);
        const timeout=Math.min(120000,Math.max(10000,view(sent).getUint32(6,true)+5000));
        this.statusPending.timer=setTimeout(()=>{
          if(this.statusPending?.key===normalized){this.statusPending=undefined;rejectResult(Error("Keine passende Statusantwort im erwarteten Zeitfenster."));}
        },timeout);
      }
      return await result;
    }catch(e){
      if(this.statusPending?.key===normalized){clearTimeout(this.statusPending.timer);this.statusPending=undefined;rejectResult(e instanceof Error?e:Error(String(e)));}
      throw e;
    }finally{this.busy=false;this.emit();}
  }

  /** User-confirmed direct text to one exact local contact; never persisted. */
  async sendContactText(contactKey:string,text:string):Promise<void>{
    if(!this.connected || !this.transport || this.protocol<3)
      throw Error("Direktnachricht benötigt einen kompatiblen verbundenen Companion.");
    if(this.busy || this.active || this.pending)
      throw Error("Gerät ist beschäftigt; Direktnachricht nicht versendet.");
    const normalized=contactKey.trim().toLowerCase();
    const matches=this.stations.filter(contact=>contact.key.toLowerCase()===normalized);
    if(matches.length!==1)
      throw Error("Ziel muss genau einem vollständigen lokalen Kontakt entsprechen.");
    if(Date.now()-this.lastSend<15000)
      throw Error("Mindestens 15 Sekunden Abstand zwischen aktiven Sendetests einhalten.");
    const command=encodeLocalContactText(normalized,text,Math.floor(Date.now()/1000));
    this.busy=true;this.lastSend=Date.now();this.emit();
    try{
      await this.request(command,b=>b[0]===Official.ResponseCodes.MessageSent&&b.length>=10);
      this.event("Nachricht","Direkttext an Companion übergeben; keine Funkzustellung bestätigt.");
    }finally{this.busy=false;this.emit();}
  }

  /** User-confirmed channel text: a device OK is NOT an RF delivery receipt. */
  async sendChannelText(channelIndex:number, text:string): Promise<void> {
    if(!this.connected || !this.transport || this.protocol<3)
      throw Error("Kanalversand benötigt einen kompatiblen verbundenen Companion.");
    if(this.busy || this.active || this.pending)
      throw Error("Gerät ist beschäftigt; Kanalnachricht nicht versendet.");
    if(!this.channels.some(c=>c.index===channelIndex&&c.name))
      throw Error("Kanal muss vorher ausdrücklich vom Gerät gelesen werden.");
    if(Date.now()-this.lastSend<15000)
      throw Error("Mindestens 15 Sekunden Abstand zwischen aktiven Sendetests einhalten.");
    const command=encodeLocalChannelText(channelIndex,text,Math.floor(Date.now()/1000));
    this.busy=true;
    this.lastSend=Date.now();
    this.emit();
    try {
      await this.request(command,b=>b[0]===Official.ResponseCodes.Ok);
      // Never put user text, channel names or keys into LocalEvent/history.
      this.event("Nachricht","Kanaltext an Companion übergeben; keine Funkzustellung bestätigt.");
    } finally {
      this.busy=false;this.emit();
    }
  }

  /** Official GET_BATTERY_VOLTAGE: a device-local read, not a radio send. */
  async readBatteryVoltage(): Promise<number> {
    if (!this.connected || !this.transport)
      throw Error("Batteriespannung nur mit verbundenem Companion lesbar.");
    if (this.busy || this.active || this.pending)
      throw Error("Gerät ist beschäftigt; Batteriespannung später erneut abfragen.");
    this.busy = true;
    this.batteryMilliVolts = undefined;
    this.emit();
    try {
      const response = await this.request(
        new Uint8Array([Official.CommandCodes.GetBatteryVoltage]),
        (b) => b[0] === Official.ResponseCodes.BatteryVoltage,
      );
      const milliVolts = readBatteryMilliVolts(response);
      this.batteryMilliVolts = milliVolts;
      this.lastReceivedAt = new Date().toISOString();
      this.event("Gerätestatus", "Batteriespannung lokal gelesen; kein berechneter Ladezustand.");
      return milliVolts;
    } finally {
      this.busy = false;
      this.emit();
    }
  }
  /** Read-only GET_DEVICE_TIME on the selected local Companion.
   * Does not set device time or transmit any radio messages. */
  async readCompanionClock():Promise<LocalCompanionClock>{
    if(!this.connected || !this.transport || this.protocol<3)
      throw Error("Companion-Uhrzeit nur mit kompatiblem verbundenen Gerät lesbar.");
    if(this.busy || this.active || this.pending)
      throw Error("Gerät ist beschäftigt; Uhrzeitdiagnose später erneut abfragen.");
    this.busy=true;this.emit();
    try{
      const start=Date.now();
      const frame=await this.request(
        new Uint8Array([Official.CommandCodes.GetDeviceTime]),
        b=>b[0]===Official.ResponseCodes.CurrTime,
      );
      const sample=measureCompanionClock(frame,start,Date.now());
      this.companionClock=sample;
      this.lastReceivedAt=new Date().toISOString();
      this.event("Gerätestatus","Companion-Uhrzeit nur lokal gelesen; Uhr nicht verändert.");
      return sample;
    }finally{this.busy=false;this.emit();}
  }
  async trace(route: string[], width = 1) {
    if (!this.connected || this.busy || this.active || this.protocol < 3)
      throw Error("Node nicht bereit oder Trace-Protokoll nicht unterstützt.");
    if (!this.traceCapabilities().widths.includes(width as 1 | 2 | 4))
      throw Error("Die gewählte Trace-Hashbreite ist durch die gemeldeten Geräteinformationen nicht bestätigt.");
    if (Date.now() - this.lastSend < 15000)
      throw Error("Mindestens 15 Sekunden zwischen Sendetests warten.");
    const preflight = planTrace(this.stations, route, width, this.supportsMultibyte());
    if (!preflight.valid)
      throw Error(preflight.errors.join(" "));
    const path = preflight.path;
    const tag = crypto.getRandomValues(new Uint32Array(1))[0];
    const command = traceCommand(tag, path, width);
    this.lastSend = Date.now();
    this.active = {
      id: String(tag),
      at: new Date().toISOString(),
      route: [...route],
      hashWidth: width,
      status: "Vorbereitet",
      firmware: this.firmware,
      ...(this.protocol>0?{protocolVersion:this.protocol}:{}),
      timeBasis: "browser-send",
      uncertainty: "Zeitpunkt der Anfrage aus Browseruhr; Antwortzeit separat gespeichert, kein Zustellbeleg.",
      source: "Lokaler Companion",
      provenance: "local",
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
        this.active.status = "An Gerät übergeben";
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
    if (this.active && this.pending) {
      const request = this.pending;
      this.pending = undefined;
      clearTimeout(request.timer);
      request.reject(Error("Trace-Anfrage beendet."));
    }
    if (this.active) {
      this.active.status = status;
      this.active.detail = detail;
      this.active = undefined;
    }
    this.emit();
  }
  private lost(reason:"unexpected"|"manual"|"error"="unexpected"): Promise<void> {
    // Invalidate old BLE/USB callback closures before closing the transport.
    ++this.connectionGeneration;
    const stale = this.transport;
    this.transport = undefined;
    this.connected = false;
    this.batteryMilliVolts=undefined;
    this.companionClock=undefined;
    this.channels=[];
    this.deviceStats=[];
    this.contactStatuses=[];
    this.contactTelemetry=[];
    this.contactNeighbours=[];
    if(this.neighbourPending){
      const pending=this.neighbourPending;this.neighbourPending=undefined;clearTimeout(pending.timer);
      pending.reject(Error("Verbindung während der Nachbaranfrage verloren."));
    }
    if(this.telemetryPending){
      const pending=this.telemetryPending;this.telemetryPending=undefined;clearTimeout(pending.timer);
      pending.reject(Error("Verbindung während der Telemetrieanfrage verloren."));
    }
    if(this.statusPending){
      const pending=this.statusPending;this.statusPending=undefined;clearTimeout(pending.timer);
      pending.reject(Error("Verbindung während der Statusanfrage verloren."));
    }
    this.connectionKind=undefined;
    this.currentConnectionId=undefined;
    this.lastDisconnectAt=new Date().toISOString();
    if(reason==="unexpected")
      this.connectionError="Die Verbindung zum lokalen Companion wurde unerwartet getrennt. Erneutes Verbinden ist nur manuell möglich.";
    if(reason==="manual") this.connectionError="";
    this.finish("Abgebrochen", reason==="manual"?"Manuell getrennt.":"Verbindung verloren.");
    if (this.pending) {
      const request = this.pending;
      this.pending = undefined;
      clearTimeout(request.timer);
      request.reject(Error("Verbindung verloren."));
    }
    this.event("Verbindung", reason==="manual"?"Manuell getrennt.":"Verbindung getrennt. Erneutes Verbinden nur manuell.");
    const cleanup = stale ? stale.close().catch(() => {}) : Promise.resolve();
    this.closing = Promise.all([this.closing, cleanup]).then(() => {});
    return this.closing;
  }
  async disconnect() {
    await this.lost("manual");
  }
}
