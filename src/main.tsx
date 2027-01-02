import {selectVerifiedLocalRepeater} from "./verifiedLocalRepeater";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import packageInfo from "../package.json";
import darkLogo from "./assets/logo-dark.webp";
import lightLogo from "./assets/logo-light.webp";
import { SidebarStatus } from "./SidebarStatus";
import { NodeClient, type Test } from "./node";
import { capabilities } from "./transport";
import { packet, unhex, type Station } from "./protocol";
import {
  csv,
  download,
  exportTests,
  diagnosticReport,
  importTests,
  loadHistory,
  saveHistory,
} from "./storage";
import { NetworkMap } from "./Map";
import { LocalGeoAnalysis } from "./LocalGeoAnalysis";
import { ManualPacketDecoder } from "./ManualPacketDecoder";
import { RouteBookmarks } from "./RouteBookmarks";
import "./style.css";
import { BackendStatus } from "./BackendStatus";
import { Activity } from "./Activity";
import { ConnectionStatus } from "./ConnectionStatus";
import { DemoPanel } from "./DemoPanel";
import { MonitorPanel } from "./MonitorPanel";
import {LocalLongRecordingPanel} from "./LocalLongRecordingPanel";
import { LocalRxRadar } from "./LocalRxRadar";
import { LocalSearch } from "./LocalSearch";
import type { LocalSearchTarget } from "./localSearch";
import { LocalChannelPanel } from "./LocalChannelPanel";
import { LocalContactMessagePanel } from "./LocalContactMessagePanel";
import { LocalContactStatusPanel } from "./LocalContactStatusPanel";
import { LocalTelemetryPanel } from "./LocalTelemetryPanel";
import { LocalNeighboursPanel } from "./LocalNeighboursPanel";
import { LocalDeviceStatsPanel } from "./LocalDeviceStatsPanel";
import { LiteScopeHashMatrix } from "./LiteScopeHashMatrixPanel";
import { LiteScopeSignalAnalytics } from "./LiteScopeSignalAnalytics";
import { importRecording } from "./recordings";
import { analyzeHashes, packetTypeCounts, summarizePacketTypes, summarizeTransportScopes } from "./routeAnalysis";
import { RoutingBaselinePanel } from "./RoutingBaselinePanel";
import { payloadTypeMeaning } from "./protocol";
import { publicPacketMetadata } from "./privacy";
import { AdminPanel } from "./Admin";
import { planTrace } from "./routeValidation";
import { TraceComparisonPanel } from "./TraceComparisonPanel";
import { structurallyValidTrace } from "./traceComparison";
import { traceEvidence,traceEvidenceText,eventProvenance } from "./provenance";
import { hopEvidence } from "./hopEvidence";
import { activityStats,traceCounts } from "./activityStats";
import { diagnoseLocalTrace } from "./traceDiagnosis";
import { loadFavoriteStations,saveFavoriteStations,toggleFavoriteStation } from "./stationFavorites";
import { applyLocalSettings,exportLocalSettings,getLocalRoutesRaw,parseLocalSettings } from "./localSettings";
import { filterRoutingRecords, filterRoutingRepeaterCandidates, routingScopeValues, routingHashValues } from "./routingFilters";
const node = new NodeClient();
node.tests = loadHistory();
const navigationIcons: Record<string, React.ReactNode> = {
  "Netzkarte": <><path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15"/></>,
  "Paketdecoder": <><path d="m8 6-6 6 6 6m8-12 6 6-6 6M14 4l-4 16"/></>,
  "RF-Analyse": <><path d="M4 20v-4m5 4v-8m5 8V8m5 12V4"/></>,
  "Hashmatrix": <><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></>,
  "Dashboard": <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
  "Mein Node": <><rect x="6" y="7" width="12" height="14" rx="2"/><path d="M12 7V3m-3 13h6m-3-4h.01"/></>,
  "Hop-Test": <><circle cx="5" cy="5" r="2"/><circle cx="19" cy="12" r="2"/><circle cx="5" cy="19" r="2"/><path d="M7 5h4a5 5 0 0 1 5 5v2m1 0h-4a5 5 0 0 0-5 5v2H7"/></>,
  "Paketmonitor": <path d="M3 12h4l3-7 4 14 3-7h4"/>,
  "Regionen & Routing": <><circle cx="12" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><circle cx="19" cy="19" r="2"/><path d="m11 7-5 10m7-10 5 10M7 19h10"/></>,
  "Testhistorie": <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  "Hilfe": <><circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2-3 4m.1 3h.01"/></>,
  "Administration": <><path d="M12 3 4 6v6c0 5 4 8 8 9 4-1 8-4 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/></>,
};
function NavIcon({page}: {page: string}) {
  return <svg className="nav-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{navigationIcons[page]}</svg>;
}
const navigationGroups = [
  {label:"Übersicht", pages:["Dashboard", "Netzkarte", "Mein Node"]},
  {label:"Funk & Pakete", pages:["Paketmonitor", "Paketdecoder", "RF-Analyse"]},
  {label:"Routen & Diagnose", pages:["Regionen & Routing", "Hashmatrix", "Hop-Test", "Testhistorie"]},
  {label:"System", pages:["Hilfe"]},
];
const pages = [...navigationGroups.flatMap(group => group.pages), "Administration"];
function pageFromHash(): string {
  try { return decodeURIComponent(location.hash.slice(1)) || "Dashboard"; }
  catch { return "Dashboard"; }
}
function App() {
  const navRef = useRef<HTMLElement>(null);
  const [routeChoice,setRouteChoice] = useState("");
  const [searchSelection,setSearchSelection]=useState<LocalSearchTarget>();
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    try { return localStorage.getItem("meshcore-theme") === "dark" ? "dark" : "light"; }
    catch { return "light"; }
  }),
    [, render] = useState(0),
    [page, setPage] = useState(
      pageFromHash(),
    ),
    [error, setError] = useState(""),
    [route, setRoute] = useState<string[]>([]),
    [routeSearch,setRouteSearch] = useState(""),
    [favoriteStations,setFavoriteStations] = useState<string[]>(loadFavoriteStations),
    [localSettingsNotice,setLocalSettingsNotice] = useState(""),
    [filter, setFilter] = useState(""),
    [type, setType] = useState(""),
    [since, setSince] = useState(""),
    [raw, setRaw] = useState(""),
    [routingScope, setRoutingScope] = useState(""),
    [routingHash, setRoutingHash] = useState(""),
    [routingRepeater, setRoutingRepeater] = useState(""),
    [decoded, setDecoded] = useState(""),
    [confirm, setConfirm] = useState(false),
    [width, setWidth] = useState(1),
    [persist, setPersist] = useState(false),
    [demo, setDemo] = useState(false),
    [selected, setSelected] = useState<Test[]>([]);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem("meshcore-theme", theme); } catch { /* No persistent storage permitted */ }
  }, [theme]);
  const caps = capabilities();
  useEffect(()=>{if(node.connected)setDemo(false);},[node.connected]);
  const tracePreview = planTrace(node.stations, route, width, node.supportsMultibyte());
  const plannedHops = hopEvidence(route, node.stations, node.tests, width);
  useEffect(() => {
    node.onChange = () => {
      render((n) => n + 1);
      if (persist)
        try {
          saveHistory(node.tests);
        } catch {
          setError("Lokaler Speicher voll oder gesperrt. Bitte exportieren.");
        }
    };
    return () => {
      node.onChange = () => {};
    };
  }, [persist]);
  useEffect(() => {
    const cb = () => {
      setPage(pageFromHash());
      setSearchSelection(undefined);
      setFilter("");
      setSince("");
      setType("");
    };
    addEventListener("hashchange", cb);
    return () => removeEventListener("hashchange", cb);
  }, []);
  useEffect(() => {
    navRef.current?.querySelector<HTMLAnchorElement>('a[aria-current="page"]')
      ?.scrollIntoView({ behavior: "instant", block: "nearest", inline: "nearest" });
  }, [page]);
  const run = async (fn: () => Promise<unknown>) => {
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  const choose = useCallback((s: Station) => {
    if (s.type === 2) {
      setRoute((r) => (r.includes(s.key) ? r : [...r, s.key]));
      location.hash = "Hop-Test";
    }
  }, []);
  // Keep the explicit selection in React state across asynchronous node/status refreshes.
  const routeOptions = node.stations.filter(s => s.type === 2 && !route.includes(s.key) &&
    (s.name+" "+s.key).toLocaleLowerCase("de-DE").includes(routeSearch.trim().toLocaleLowerCase("de-DE"))).slice(0,200);
  const selectedRouteChoice = routeOptions.some(s => s.key === routeChoice) ? routeChoice : "";
  const addRouteChoice = (key:string) => {
    if (key && node.stations.some(s => s.type === 2 && s.key === key))
      setRoute(r => r.includes(key) ? r : [...r, key]);
  };
  const chooseVerifiedObserverRepeater = useCallback((key:string)=>{
    const station=selectVerifiedLocalRepeater(node.stations,key);
    if(!station){
      setError("Observer-Kennung ist nicht mit einem vollständigen, lokal bekannten Repeater-Public-Key identisch. Keine Hop-Route erstellt.");
      return;
    }
    choose(station);
  },[choose,node]);
  const stations = node.stations.filter((s) =>
    (searchSelection?.kind!=="station"||s.key.toLowerCase()===searchSelection.id) &&
    `${s.name} ${s.key}`.toLowerCase().includes(filter.toLowerCase()),
  ).sort((a,b)=>Number(favoriteStations.includes(b.key.toLowerCase()))-Number(favoriteStations.includes(a.key.toLowerCase())));
  const events = node.events.filter(
    (e) =>
      (!type || e.type === type) &&
      (!since || e.at >= new Date(since).toISOString()) &&
      JSON.stringify(e).toLowerCase().includes(filter.toLowerCase()),
  );
  const routingObservations = events.flatMap(e=>{
    const packet=publicPacketMetadata(e.packet);
    return packet?[{event:e,packet}]:[];
  });
  const filteredRoutingObservations = filterRoutingRepeaterCandidates(
    filterRoutingRecords(routingObservations,routingScope,routingHash),routingRepeater
  );
  const filteredRoutingEvents = filteredRoutingObservations.map(({event})=>event);
  // NodeClient mutates a Test when the radio reply arrives. A stable key
  // preserves Leaflet map instances through unrelated RX/UI updates, while
  // still refreshing the map after trace status/reply transitions.
  const mapTraceKey = node.tests.map(t=>t.id+":"+t.status+":"+(t.replyAt??"")).join("|");
  const mapTests = useMemo(()=>node.tests.filter(t=>t.reply),[node.tests,mapTraceKey]);
  const tests = node.tests.filter(
    (t) =>
      (searchSelection?.kind!=="test"||(t.id===searchSelection.id&&t.at===searchSelection.at)) &&
      (!type || t.status === type) &&
      (!since || t.at >= new Date(since).toISOString()) &&
      JSON.stringify(t).toLowerCase().includes(filter.toLowerCase()),
  );
  const selectedVisible = tests.filter(t=>selected.includes(t));
  function openLocalSearchResult(target:LocalSearchTarget){
    const next=target.kind==="station"?"Mein Node":target.kind==="event"?"Paketmonitor":"Testhistorie";
    setSearchSelection(target);setFilter("");setSince("");setType("");setSelected([]);
    // Do not put private local queries or identifiers into the URL. pushState
    // changes only the existing page hash without firing the reset handler.
    if(pageFromHash()!==next)history.pushState(null,"","#"+encodeURIComponent(next));
    setPage(next);
    requestAnimationFrame(()=>document.getElementById("main-content")?.focus());
  }
  const tools = (
    <div className="filters">
      <label>
        Suche
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Kennung, Route oder Quelle"
        />
      </label>
      <label>
        Seit
        <input
          type="datetime-local"
          value={since}
          onChange={(e) => setSince(e.target.value)}
        />
      </label>
      <label>
        Typ / Ergebnis
        <select value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">Alle</option>
          {[
            ...new Set(
              page === "Testhistorie"
                ? node.tests.map((t) => t.status)
                : node.events.map((e) => e.type),
            ),
          ].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
    </div>
  );
  function result(t: Test) {
    const evidence=traceEvidence(t);
    const validReply=structurallyValidTrace(t);
    const displayed=evidence==="confirmed"&&!validReply?"local-unconfirmed":evidence;
    return (
      <article className="panel" key={t.id + t.at}>
        <span className="eyebrow">
          {t.source} · {traceEvidenceText[displayed]} · {new Date(t.at).toLocaleString("de-DE")}
        </span>
        <h3>{t.status==="Antwort empfangen"&&!validReply
          ?"Antwort laut Datensatz – technisch nicht bestätigt":t.status}</h3>
        <p>
          {t.route
            .map(
              (k) =>
                node.stations.find((s) => s.key === k)?.name || k.slice(0, 8),
            )
            .join(" → ")}
        </p>
        <p>{t.detail}</p>
        <section aria-label="Lokale Trace-Diagnose" className="route-preview">
          <h4>{diagnoseLocalTrace(t).headline}</h4>
          <ul>{diagnoseLocalTrace(t).notes.map(note=><li key={note}>{note}</li>)}</ul>
        </section>
        <small>Firmware: {t.firmware}</small>
        {t.reply && validReply && (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Hop / Richtung</th>
                    <th>Hash</th>
                    <th>SNR</th>
                  </tr>
                </thead>
                <tbody>
                  {t.reply.hashes.map((h, i) => (
                    <tr key={i}>
                      <td>
                        {i + 1} · {i < t.route.length ? "Hinweg" : "Rückweg"}
                      </td>
                      <td>{h}</td>
                      <td>{t.reply!.snrs[i]} dB</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              Letzter Empfang am eigenen Node: {t.reply.lastSnr} dB. Die
              Richtungszuordnung folgt der geprüften symmetrischen Testroute;
              unbekannte Hashkollisionen bleiben möglich.
            </p>
          </>
        )}
      </article>
    );
  }
  return (
    <div className="shell">
      <a className="skip-link" href="#main-content" onClick={event=>{event.preventDefault();document.getElementById("main-content")?.focus();}}>Zum Inhalt springen</a>
      <aside>
        <a className="brand" href="#Dashboard">
          <span className="brand-logo-frame"><img src={theme==="dark"?darkLogo:lightLogo} alt="MeshCore Hessen" className="brand-logo" width={theme==="dark"?465:2048} height={theme==="dark"?186:682}/></span>
          <small>Netzwerk-Analyzer <span className="brand-version" aria-label={"Anwendungsversion "+packageInfo.version}>v{packageInfo.version}</span></small>
        </a>
        <nav ref={navRef} aria-label="Hauptnavigation">
          {navigationGroups.map(group => <div className="nav-group" key={group.label}><span className="nav-group-label">{group.label}</span>{group.pages.map(p => (
            <a
              key={p}
              href={"#" + p}
              aria-current={page === p ? "page" : undefined}
            >
              <NavIcon page={p} />
              <span className="nav-label">{p}</span>
              {p==="Mein Node"&&node.stations.length>0&&<span className="nav-count" title="Bekannte lokale Kontakte" aria-hidden="true">{node.stations.length}</span>}
              {p==="Paketmonitor"&&node.events.length>0&&<span className="nav-count" title="Lokal vorliegende Ereignisse" aria-hidden="true">{node.events.length}</span>}
              {p==="Testhistorie"&&node.tests.length>0&&<span className="nav-count" title="Lokal vorliegende Tests" aria-hidden="true">{node.tests.length}</span>}
            </a>
          ))}</div>)}
        </nav>
        <SidebarStatus node={node}/>
      </aside>
      <main id="main-content" tabIndex={-1}>
        <header className="app-toolbar">
          <span className="toolbar-context">Netzwerkdiagnose</span>
          <div className="header-actions">
            <LocalSearch stations={node.stations} events={node.events} tests={node.tests} onSelect={openLocalSearchResult}/>
            <button type="button" aria-pressed={demo}
              disabled={!demo&&(node.connected||node.busy)}
              onClick={()=>setDemo(current=>!current)}>
              {demo?"Demomodus verlassen":"Demomodus aktivieren"}
            </button>
            <button className="theme-toggle" type="button" aria-label="Farbschema umschalten" aria-pressed={theme === "dark"} onClick={() => setTheme(theme === "light" ? "dark" : "light")}>
              {theme === "light" ? "☾ Dunkel" : "☀ Hell"}
            </button>
            <span className={"badge connection-badge"+(node.connected?" is-connected":node.busy?" is-pending":"")}><span className="status-dot" aria-hidden="true"/>{node.connected
   ? (node.connectionKind==="serial"?"USB":"Bluetooth")+" verbunden"
   : node.busy?"Verbindung wird aufgebaut":"Kein Node verbunden"}</span>
          </div>
        </header>
        <section className="heading">
          <div>
            <h1>{pages.includes(page) ? page : "Seite nicht gefunden"}</h1>
          </div>
          {page !== "Administration" && <a className="button primary" href="#Mein Node">
            Node verbinden ↗
          </a>}
        </section>
        {searchSelection&&<div className="local-selection" role="status"><span>Gezielte lokale Auswahl aus der Schnellsuche.</span><button type="button" onClick={()=>setSearchSelection(undefined)}>Auswahl aufheben</button></div>}
        {demo && <div className="panel demo-banner" role="status">
          DEMOMODUS AKTIV – die folgenden Beispiele sind künstlich, kein Funkempfang und keine Node-Verbindung.
          <button type="button" onClick={()=>setDemo(false)}>Demo beenden</button>
        </div>}
        {demo&&page!=="Administration"&&<DemoPanel page={page}/>}
        {error && (
          <div className="error" role="alert">
            {error}
            <button
              onClick={() => setError("")}
              aria-label="Fehlermeldung schließen"
            >
              ×
            </button>
          </div>
        )}
        {page === "Administration" && <AdminPanel node={node} demo={demo} onChooseObservedRepeater={chooseVerifiedObserverRepeater} localTraces={node.tests.filter(t=>t.source==="Lokaler Companion"&&/^\d+$/.test(t.id)).map(t=>({id:t.id,at:t.at,status:t.status}))} />}
        {page === "Dashboard" && (
          <>
            <ConnectionStatus node={node} />
            <section className="panel metrics-panel" aria-label="Lokale Kennzahlen">
            <div className="metrics">
              {[
                ["Bekannte Stationen", node.stations.length],
                ["Gespeicherte Ereignisse (alle Quellen)", node.events.length],
                ["Lokal bestätigte Trace-Antworten", traceCounts(node.tests).confirmed],
                ["Beobachtete Trace-Rahmen (kein Routennachweis)",
                  node.events.filter(e=>e.type==="Trace"&&eventProvenance(e)==="local").length],
                ["Importierte Trace-Ergebnisse", traceCounts(node.tests).imported],
                ["Lokale Tests ohne Funkbestätigung", traceCounts(node.tests).unconfirmed],
                ["Tests unbekannter Herkunft", traceCounts(node.tests).unknown],
                [
                  "Letztes lokales Ereignis",
                  node.events.find(e=>eventProvenance(e)==="local")
                    ? new Date(node.events.find(e=>eventProvenance(e)==="local")!.at).toLocaleTimeString("de-DE")
                    : "—",
                ],
              ].map(([label, value]) => (
                <div className="metric" key={label}>
                  <small>{label}</small>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
            <p className="caption metrics-note">Browserbestand · keine automatische Live-Bestätigung</p>
            </section>
            <div className="dashboard-workspace">
              <article className="panel dashboard-map">
                <h2>Deine Netzansicht</h2>
                <NetworkMap stations={node.stations} tests={mapTests} route={route} onSelect={choose} />
              </article>
              <div className="dashboard-side">
            <article className="panel">
              <h2>Mein Companion · aktueller Gerätestatus</h2>
              <dl>
                <dt>Verbindung</dt><dd>{node.connected ? "Aktiv" : node.busy ? "Verbindungsaufbau / Anfrage" : "Nicht verbunden"}</dd>
                <dt>Firmware</dt><dd>{node.connected ? node.firmware : "Ohne Node nicht verfügbar"}</dd>
                <dt>Geräteinfo-Format</dt><dd>{node.connected && node.protocol>0 ? node.protocol : "Unbekannt"}</dd>
                <dt>Bekannte Repeater</dt><dd>{node.stations.filter((s) => s.type === 2).length}</dd>
                <dt>Letzter Hop-Test</dt><dd>{node.tests[0] ? node.tests[0].status + " · " + new Date(node.tests[0].at).toLocaleString("de-DE") : "Noch kein Test"}</dd>
              </dl>
              <p className="caption">Die Angaben stammen ausschließlich aus der lokalen Verbindung und ausdrücklich gespeicherten Tests.</p>
            </article>
            <Activity events={node.events} connected={node.connected} />
              {!node.connected && <article className="panel">
                <h2>Erste Schritte</h2>
                <p>
                  Verbinde deinen eigenen Companion, wähle eine Repeaterroute
                  und prüfe die tatsächlich empfangenen Antworten.
                </p>
                <ol>
                  <li>Companion über Bluetooth oder USB verbinden.</li>
                  <li>Repeater auswählen und Route prüfen.</li>
                  <li>Einzeltest bestätigen und Ergebnis auswerten.</li>
                </ol>
                <a className="button" href="#Hop-Test">
                  Zum Hop-Test →
                </a>
                <p className="caption">
                  Ohne Gerät bleiben Messansichten leer. Bekannte Kontakte sind
                  kein Nachweis aktueller Erreichbarkeit.
                </p>
              </article>}
              </div>
            </div>
          </>
        )}
        {page === "Mein Node" && (
          <>
            <ConnectionStatus node={node} />
            <article className="panel">
              <h2>Lokalen Companion verbinden</h2>
              <p>
                Die Geräteauswahl öffnet sich erst nach deinem Klick. Kontakte
                und Messungen bleiben in diesem Browser.
              </p>
              <div className="actions">
                <button
                  disabled={demo || !caps.ble || node.busy || !!node.transport}
                  onClick={() => run(() => node.connect("ble"))}
                >
                  Bluetooth verbinden
                </button>
                <button
                  disabled={demo || !caps.serial || node.busy || !!node.transport}
                  onClick={() => run(() => node.connect("serial"))}
                >
                  USB / Serial verbinden
                </button>
                <button
                  disabled={!node.transport}
                  onClick={() => run(() => node.disconnect())}
                >
                  Trennen
                </button>
              </div>
              <p>
                {!caps.secure ? "HTTPS oder localhost ist erforderlich. " : ""}
                Bluetooth:{" "}
                {caps.ble ? "Browser-API verfügbar" : "nicht verfügbar"} · USB:{" "}
                {caps.serial ? "Browser-API verfügbar" : "nicht verfügbar"}
              </p>
              <p className="caption">
                Bei „Failed to open serial port“ prüfe, ob ein anderes Programm (z. B. ein Terminal) den Anschluss belegt, ob die Geräte-Firmware USB-Companion unterstützt und ob der Zugriff vom Browser erlaubt ist. Der Fehler allein beweist keine bestimmte Ursache. Browser und Betriebssystem begrenzen die Unterstützung.
                Safari/iOS bietet diese APIs häufig nicht an; prüfe einen
                Browser mit tatsächlich verfügbarer API. Hardwaretests sind noch
                offen.
              </p>
              {node.info && (
                <dl>
                  <dt>Gerätename</dt><dd>{node.info.name || "Nicht geliefert"}</dd>
                  <dt>Öffentliche Gerätekennung</dt><dd>{/^0{64}$/i.test(node.info.key) ? "Nicht geliefert" : <code>{node.info.key}</code>}</dd>
                  <dt>Frequenz (MHz)</dt><dd>{node.info.frequency > 0 ? node.info.frequency : "Nicht geliefert"}</dd>
                  <dt>Bandbreite (kHz)</dt><dd>{node.info.bandwidth > 0 ? node.info.bandwidth : "Nicht geliefert"}</dd>
                  <dt>Spreading Factor</dt><dd>{node.info.sf > 0 ? node.info.sf : "Nicht geliefert"}</dd>
                  <dt>Coding Rate</dt><dd>{node.info.cr > 0 ? node.info.cr : "Nicht geliefert"}</dd>
                  <dt>Sendeleistung (dBm)</dt><dd>{node.info.tx}</dd>
                  <dt>Modell</dt><dd>{node.deviceInfo?.model || "Nicht geliefert"}</dd>
                  <dt>Firmware-Build</dt><dd>{node.deviceInfo?.build || "Nicht geliefert"}</dd>
                  <dt>Firmwareversion</dt><dd>{node.deviceInfo?.firmwareVersion || "Nicht geliefert"}</dd>
                   <dt>Batteriespannung (nur lokal gelesen)</dt><dd>{node.batteryMilliVolts===undefined?"Noch nicht abgefragt":node.batteryMilliVolts+" mV (kein Ladezustand)"}</dd>
                  <dt>Uhrzeit des Companions</dt><dd>{node.companionClock===undefined?"Noch nicht abgefragt":new Date(node.companionClock.epochSeconds*1000).toLocaleString("de-DE")+" · Abweichung zur Browser-Uhr: "+(node.companionClock.offsetMs>0?"+":"")+node.companionClock.offsetMs+" ms (Unsicherheit mindestens ±"+node.companionClock.uncertaintyMs+" ms)"}</dd>
                  <dt>Geräteinformations-Format</dt><dd>{node.deviceInfo?.formatVersion ?? "Unbekannt"}</dd>
                  <dt>Nachrichten-Pfadhashbreite</dt><dd>{node.deviceInfo?.pathHashMode === undefined
                    ? "Nicht geliefert"
                    : String(node.deviceInfo.pathHashMode + 1)+" Byte (nur Nachrichten, nicht Trace)"}</dd>
                  <dt>Unterstützte lokale Trace-Hashbreiten</dt><dd>{node.traceCapabilities().widths.length
                    ? node.traceCapabilities().widths.join(", ")+" Byte"
                    : "Nicht verifiziert – Senden gesperrt"}</dd>
                  <dt>Maximal gemeldete Kontakte</dt><dd>{node.deviceInfo?.maxContacts ?? "Nicht geliefert"}</dd>
                  <dt>Maximal gemeldete Kanäle</dt><dd>{node.deviceInfo?.maxChannels ?? "Nicht geliefert"}</dd>
                </dl>
              )}
              {node.connected && <div className="actions"><button type="button" disabled={demo || node.busy} onClick={()=>run(()=>node.readBatteryVoltage())}>Batteriespannung lesen</button> <button type="button" disabled={demo || node.busy} onClick={()=>run(()=>node.readCompanionClock())}>Geräteuhr lesen</button></div>}
              {node.connected&&<p className="caption">Uhrzeitabweichung ist eine Näherung zur Browseruhr, kein unabhängiger Zeit- oder Funknachweis. Die Geräteuhr wird nicht verändert.</p>}
              {node.connected && <p className="caption" role="status">
                {node.traceCapabilities().status}
              </p>}
            </article>
            <LocalDeviceStatsPanel node={node} demo={demo}/>
            <LocalChannelPanel node={node} demo={demo}/>
            <LocalContactMessagePanel node={node} demo={demo}/>
            <LocalContactStatusPanel node={node} demo={demo}/>
            <LocalTelemetryPanel node={node} demo={demo}/>
            <LocalNeighboursPanel node={node} demo={demo} onChooseRepeater={key=>{const station=node.stations.find(item=>item.key===key&&item.type===2);if(station)choose(station)}}/>
            <article className="panel">
              <h2>Lokale Einstellungen sichern</h2>
              <p className="caption">Exportiert ausschließlich öffentliche Stationskennungen und gespeicherte Routen. Keine Nachrichten, Schlüssel, Empfangslogs oder Kontakteinträge mit persönlichen Namen.</p>
              <div className="actions">
                <button type="button" onClick={()=>{
                  download("meshcore-analyzer-einstellungen.json",exportLocalSettings(favoriteStations,getLocalRoutesRaw()));
                }}>Einstellungen als JSON exportieren</button>
                <label>Einstellungen aus JSON importieren
                  <input type="file" accept=".json,application/json" aria-label="Lokale Einstellungen importieren"
                    onChange={async event=>{
                      const file=event.target.files?.[0];
                      event.target.value="";
                      if(!file)return;
                      try{
                        if(file.size>100_000)throw Error("Einstellungsdatei zu groß (maximal 100 KB).");
                        const settings=parseLocalSettings(await file.text());
                        applyLocalSettings(settings);
                        setFavoriteStations(settings.favoriteStations);
                        setLocalSettingsNotice("Einstellungen lokal importiert. Gespeicherte Routen stehen im Hop-Test bereit.");
                      }catch(e){
                        setLocalSettingsNotice(e instanceof Error?e.message:"Import fehlgeschlagen.");
                      }
                    }}/>
                </label>
              </div>
              {localSettingsNotice&&<p role="status">{localSettingsNotice}</p>}
            </article>
            <article className="panel">
              <h2>Kontakte ({node.stations.length})</h2>
              <input
                className="contact-search"
                aria-label="Kontakte durchsuchen"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Name oder Kennung suchen"
              />
              <p className="caption">Favoriten enthalten nur öffentliche Stationskennungen und werden ausschließlich in diesem Browser gespeichert. Nicht automatisch online synchronisiert.</p>
              {stations.length === 0 ? (
                <p>Keine Kontakte verfügbar.</p>
              ) : (
                stations.map((s) => (
                  <div className="station" key={s.key}>
                    <div>
                      <strong>{s.name || s.key.slice(0, 8)}</strong>
                      <small>
                        {s.type === 2 ? "Repeater" : "Station"} · {s.source} ·
                        Advert:{" "}
                        {s.seen
                          ? new Date(s.seen * 1000).toLocaleString("de-DE")
                          : "unbekannt"}
                      </small>
                    </div>
                    <button type="button" aria-pressed={favoriteStations.includes(s.key.toLowerCase())}
                      aria-label={favoriteStations.includes(s.key.toLowerCase())?"Favorit entfernen: "+(s.name||s.key.slice(0,8)):"Als Favorit speichern: "+(s.name||s.key.slice(0,8))}
                      onClick={()=>{
                        const next=toggleFavoriteStation(favoriteStations,s.key);
                        try{saveFavoriteStations(next);setFavoriteStations(next);}
                        catch{setError("Browser-Favoriten konnten nicht gespeichert werden.");}
                      }}>{favoriteStations.includes(s.key.toLowerCase())?"★ Favorit":"☆ Merken"}</button>
                    {s.type === 2 && (
                      <button onClick={() => choose(s)}>Zur Route +</button>
                    )}
                  </div>
                ))
              )}
            </article>
          </>
        )}
        {page === "Hop-Test" && (
          <div className="columns hop-layout">
            <ConnectionStatus node={node} />
            <article className="panel">
              <h2>Route zusammenstellen</h2>
              <RouteBookmarks route={route} onLoad={setRoute} />
              <p>
                Wähle die Hinroute bis zum Ziel. Der Test fordert den Rückweg
                über dieselben Zwischenstationen an. Maximal 16 Repeater; Hashes
                werden auf bekannte Kollisionen geprüft. Größere Hashes können
                die zulässige Pfadlänge reduzieren.
              </p>
              <label>Repeater nach Name oder Kennung suchen
                <input aria-label="Hop-Test Repeater suchen" value={routeSearch}
                  maxLength={120} onChange={event=>{setRouteSearch(event.target.value);setRouteChoice("");}}
                  placeholder="Name oder öffentliche Kennung"/>
              </label>
              <div className="actions">
              <select aria-label="Repeater auswählen" value={selectedRouteChoice} onChange={event=>setRouteChoice(event.currentTarget.value)}>
                <option value="">Repeater hinzufügen …</option>
                {routeOptions.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.name} · {s.key.slice(0, 6)}
                    </option>
                  ))}
              </select>
              <button type="button" disabled={!selectedRouteChoice} onClick={()=>{
                const key=selectedRouteChoice;
                if(!key||!node.stations.some(s=>s.type===2&&s.key===key)){setError("Bitte einen lokal bekannten Repeater auswählen.");return;}
                setError("");addRouteChoice(key);setRouteChoice("");
              }}>Repeater zur Route hinzufügen</button>
              </div>
              <label>
                Trace-Hashbreite
                <select
                  value={width}
                  onChange={(e) => setWidth(Number(e.target.value))}
                >
                  <option value="1" disabled={!node.traceCapabilities().widths.includes(1)}>1 Byte</option>
                  {([2, 4] as const).map((w) => (
                    <option
                      key={w}
                      value={w}
                      disabled={!node.traceCapabilities().widths.includes(w)}
                    >
                      {w} Bytes (nur unterstützte Companion-Trace-Anfrage)
                    </option>
                  ))}
                </select>
              </label>
              <p className="caption">{node.traceCapabilities().status} Eine kompatible Repeater-Firmware lässt sich aus dem bloßen Kontakt nicht nachweisen.</p>
              <ol className="route">
                {route.map((key, i) => (
                  <li key={key}>
                    <span>
                      {node.stations.find((s) => s.key === key)?.name ||
                        key.slice(0, 8)}
                    </span>
                    <button
                      disabled={i === 0}
                      aria-label={`Hop ${i + 1} nach oben`}
                      onClick={() =>
                        setRoute((r) => {
                          const a = [...r];
                          [a[i - 1], a[i]] = [a[i], a[i - 1]];
                          return a;
                        })
                      }
                    >
                      ↑
                    </button>
                    <button
                      disabled={i === route.length - 1}
                      aria-label={`Hop ${i + 1} nach unten`}
                      onClick={() =>
                        setRoute((r) => {
                          const a = [...r];
                          [a[i], a[i + 1]] = [a[i + 1], a[i]];
                          return a;
                        })
                      }
                    >
                      ↓
                    </button>
                    <button
                      aria-label={`Hop ${i + 1} entfernen`}
                      onClick={() =>
                        setRoute((r) => r.filter((_, n) => n !== i))
                      }
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ol>
              <div className="route-preview" role="status" aria-label="Technische Route vor dem Sendetest">
                <strong>Trace-Vorprüfung</strong>
                <p>{route.length} Ziel-Repeater · {tracePreview.hops} Hops einschließlich Rückweg · {tracePreview.bytes} Pfadbytes</p>
                {tracePreview.valid
                  ? <p>Lokale Route formal gültig. Das beweist noch keine tatsächliche Funkverbindung.</p>
                  : <ul>{tracePreview.errors.map((message) => <li key={message}>{message}</li>)}</ul>}
                {plannedHops.length>0 && <div>
                  <strong>Nachweisstatus der Abschnitte</strong>
                  <ol aria-label="Nachweisstatus pro Hop">
                    {plannedHops.map(hop=><li key={hop.hop}>
                      <strong>{hop.from} → {hop.to}:</strong>{" "}
                      {hop.status==="historisch-bestaetigt"?"Historisch durch lokale Trace-Antwort bestätigt":
                        hop.status==="mehrdeutig"?"Mehrdeutige oder unbekannte Hashzuordnung":"Nur geplant"}.
                      {" "}{hop.description}
                      {hop.evidenceAt && <small> Trace vom {new Date(hop.evidenceAt).toLocaleString("de-DE")}</small>}
                    </li>)}
                  </ol>
                </div>}
              </div>
              <label className="check">
                <input
                  type="checkbox"
                  checked={confirm}
                  onChange={(e) => setConfirm(e.target.checked)}
                />{" "}
                Ich möchte einen aktiven Funk-Test über meinen Node senden.
              </label>
              <div className="actions">
                <button
                  className="primary"
                  disabled={
                    demo ||
                    !confirm ||
                    !node.connected ||
                    node.busy ||
                    !node.traceCapabilities().widths.includes(width as 1 | 2 | 4) ||
                    !tracePreview.valid
                  }
                  onClick={() => {
                    setConfirm(false);
                    run(() => node.trace(route, width));
                  }}
                >
                  Einzeltest senden
                </button>
                <button onClick={() => node.abort()}>Warten abbrechen</button>
              </div>
              <p className="caption">
                Ein Geräte-ACK bestätigt keine Funkzustellung. Ein Timeout
                benennt keine Fehlerursache.
              </p>
            </article>
            <article className="panel">
              <h2>Geplante Route</h2>
              <NetworkMap
                stations={node.stations}
                tests={mapTests}
                route={route}
                onSelect={choose}
              />
            </article>
            {node.tests[0] && result(node.tests[0])}
          </div>
        )}
        {page === "Netzkarte" && <>
          <article className="panel map-workbench" aria-label="Netzkarte">
            <NetworkMap stations={node.stations} tests={mapTests} route={route} onSelect={choose} />
          </article>
          <LocalGeoAnalysis stations={node.stations}/>
        </>}
        {page === "Paketdecoder" && <ManualPacketDecoder initialOpen />}
        {page === "RF-Analyse" && <>
          <ConnectionStatus node={node}/>
          <LiteScopeSignalAnalytics events={node.events}/>
          <LocalRxRadar events={node.events} stations={node.stations}/>
          <LocalDeviceStatsPanel node={node} demo={demo}/>
        </>}
        {page === "Hashmatrix" && <LiteScopeHashMatrix stations={node.stations} onChooseRepeater={key => {
          const station=node.stations.find(s=>s.key.toLowerCase()===key);
          if(station) choose(station);
        }}/>}
        {page === "Paketmonitor" && (
          <><ConnectionStatus node={node} /><LocalLongRecordingPanel node={node}/><MonitorPanel key={searchSelection?.kind==="event"?JSON.stringify(searchSelection):"monitor"} focus={searchSelection?.kind==="event"?searchSelection:undefined} events={node.events} onImport={async (file) => {
            if(file.size>2_000_000) throw Error("Datei zu groß (maximal 2 MB).");
            const imported=importRecording(await file.text());
            node.events=[...imported,...node.events].slice(0,1000);
            render(n=>n+1);
          }}/><LiteScopeSignalAnalytics events={node.events} /><LocalRxRadar events={node.events} stations={node.stations} /></>
        )}
        {page === "Regionen & Routing" && (
          <>
            <article className="panel">
              <h2>Paketheader lokal analysieren</h2>
              <p>
                Füge einen berechtigt aufgezeichneten Funkrahmen als Hex ein. Es
                werden Header, Transportcodes und Pfad-Hashes ausgewertet, keine
                verschlüsselten Inhalte.
              </p>
              <textarea
                aria-label="Paket als Hex"
                value={raw}
                onChange={(e) => setRaw(e.target.value)}
                maxLength={1024}
              />
              <button
                onClick={() => {
                  try {
                    setDecoded(
                      JSON.stringify(
                        packet(unhex(raw.replace(/\s/g, ""))),
                        null,
                        2,
                      ),
                    );
                    setError("");
                  } catch (e) {
                    setError(String(e));
                  }
                }}
              >
                Analysieren
              </button>
              <pre>{decoded || "Noch kein Paket analysiert."}</pre>
              <p>
                Transportcodes erlauben keine sichere Rückrechnung auf
                Regionsnamen oder vollständige fremde Einstellungen.
              </p>
            </article>
            <article className="panel">
              <h2>Routing- und Hashübersicht – abgeleitete Auswertung</h2>
              <div className="filters">
                <label>Scope-Code
                  <select aria-label="Routing-Scope filtern" value={routingScope} onChange={e=>setRoutingScope(e.target.value)}>
                    <option value="">Alle Scope-Codes</option>
                    {routingScopeValues(routingObservations).map(n=><option key={n} value={String(n)}>{n}</option>)}
                  </select>
                </label>
                <label>Pfad-Hash
                  <select aria-label="Routing-Hash filtern" value={routingHash} onChange={e=>setRoutingHash(e.target.value)}>
                    <option value="">Alle Pfad-Hashes</option>
                    {routingHashValues(routingObservations).map(h=><option key={h} value={h}>{h}</option>)}
                  </select>
                </label>
                <label>Lokaler Repeater-Kandidat
                  <select aria-label="Routing-Repeater filtern" value={routingRepeater} onChange={e=>setRoutingRepeater(e.target.value)}>
                    <option value="">Alle bekannten Repeater</option>
                    {node.stations.filter(station=>station.type===2 && /^[0-9a-f]{64}$/i.test(station.key)).map(station=>
                      <option key={station.key} value={station.key}>{station.name || "Unbenannt"} · {station.key.slice(0,12)}</option>
                    )}
                  </select>
                </label>
                <button type="button" onClick={()=>{setRoutingScope("");setRoutingHash("");setRoutingRepeater("");}}>Routingfilter zurücksetzen</button>
              </div>
              
              <p className="caption">Datenbasis: {filteredRoutingObservations.filter(({event})=>eventProvenance(event)==="local").length} lokale Empfangslogs,
                {" "}{filteredRoutingObservations.filter(({event})=>eventProvenance(event)==="imported").length} importierte Aufzeichnungen,
                {" "}{filteredRoutingObservations.filter(({event})=>!["local","imported"].includes(eventProvenance(event))).length} Ereignisse unbekannter Herkunft.
                Die Hashzuordnung wird aus vorhandenen Kennungen abgeleitet und ist kein bestätigter Funkweg.</p>
              <p>Nur tatsächlich lokal empfangene oder manuell importierte Paketmetadaten. Eine Hashübereinstimmung ist <strong>kein Beleg einer Weiterleitung</strong>.</p>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Routingart</th><th>Pakete gesamt</th><th>Lokal</th><th>Import</th><th>Unklare Herkunft</th></tr></thead>
                  <tbody>
                    {packetTypeCounts(filteredRoutingEvents).map((r) => <tr key={r.route}><td>{r.route}</td><td>{r.count}</td><td>{r.local}</td><td>{r.imported}</td><td>{r.unknown}</td></tr>)}
                  </tbody>
                </table>
              </div>
              {!packetTypeCounts(filteredRoutingEvents).length && <p className="empty">Noch keine Funkpakete für eine Routingauswertung verfügbar.</p>}

              <h3>Dokumentierte Pakettypen aus empfangenen Headern (ROUTE-01)</h3>
              <p className="caption">Pakettypen sind nur für Payload-Version 1 verifiziert. Reservierte Typen und künftige Versionen bleiben ausdrücklich unbestätigt. Es werden keine Nachrichteninhalte entschlüsselt.</p>
              {summarizePacketTypes(filteredRoutingEvents).length ? <div className="table-wrap">
                <table>
                  <thead><tr><th>Pakettyp</th><th>Payload-Version</th><th>Lokal</th><th>Import</th><th>Unklare Herkunft</th></tr></thead>
                  <tbody>{summarizePacketTypes(filteredRoutingEvents).map(p=><tr key={`${p.version}:${p.type}`}>
                    <td>{p.label}{!p.documented && <strong> · nicht verifiziert</strong>}</td>
                    <td>{p.version}</td><td>{p.local}</td><td>{p.imported}</td><td>{p.unknown}</td>
                  </tr>)}</tbody>
                </table>
              </div> : <p className="empty">Keine Pakettypen aus Empfangsrahmen verfügbar.</p>}
              <h3>Transport- und Scope-Codes (ROUTE-02)</h3>
              <p className="caption">Nur Pakete mit Transport-Flood oder Transport-Direct enthalten zwei Transportcodes: Code 1 wird aus einem Region-Scope abgeleitet; Code 2 ist laut Format reserviert. Aus den Zahlencodes lassen sich weder Regionsnamen noch erfolgreiche Weiterleitungen beweisen.</p>
              {summarizeTransportScopes(filteredRoutingEvents).length ? <div className="table-wrap">
                <table>
                  <thead><tr><th>Scope-Code (numerisch)</th><th>Reservierter Code 2</th><th>Lokal</th><th>Import</th><th>Unklare Herkunft</th></tr></thead>
                  <tbody>{summarizeTransportScopes(filteredRoutingEvents).map(s=><tr key={`${s.scopeCode}:${s.reservedCode}`}>
                    <td>{s.scopeCode}</td><td>{s.reservedCode}</td>
                    <td>{s.local}</td><td>{s.imported}</td><td>{s.unknown}</td>
                  </tr>)}</tbody>
                </table>
              </div> : <p className="empty">Keine gültigen Transportcodes aus passenden Paketheadern verfügbar.</p>}
              <h3>Beobachtete Pfad-Hashes</h3>
              {analyzeHashes(filteredRoutingEvents, node.stations).length ? <div className="table-wrap">
                <table>
                  <thead><tr><th>Hash</th><th>Pakete</th><th>Lokal</th><th>Import</th><th>Unklare Herkunft</th><th>Lokale Zuordnung</th></tr></thead>
                  <tbody>{analyzeHashes(filteredRoutingEvents,node.stations).map((h) => <tr key={h.hash}>
                    <td><code>{h.hash}</code></td>
                    <td>{h.packets}</td><td>{h.local}</td><td>{h.imported}</td><td>{h.unknown}</td>
                    <td>{h.confidence === "unbekannt" ? "Keine bekannte Station" : h.confidence === "mehrdeutig" ? "Mehrdeutig: " + h.candidateNames.join(", ") : "Kennung passt lokal: " + h.candidateNames.join(", ")}</td>
                  </tr>)}</tbody>
                </table>
              </div> : <p className="empty">Keine beobachteten Pfad-Hashes vorhanden.</p>}
              <p className="caption">Regionen/Scopes sind nur dann darstellbar, wenn das empfangene Paket sie tatsächlich enthält. Kennungen erlauben keine sichere Rückrechnung auf Regionsnamen.</p>
            </article>
            <RoutingBaselinePanel records={filteredRoutingObservations} />
            <LiteScopeHashMatrix stations={node.stations} onChooseRepeater={key => {
              const station=node.stations.find(station => station.key.toLowerCase() === key);
              if (station) choose(station);
            }} />
            <article className="panel">
              <h2>Beobachtete Pfade</h2>
              <p className="caption">Es gelten dieselben Scope-, Hash- und Repeaterfilter wie für die oben angezeigten Statistiken.</p>
              <p role="status">{filteredRoutingObservations.length} von {routingObservations.length} beobachteten Paketen passend. Repeaterzuordnung ist nur ein Hash-Präfix-Kandidatenabgleich; Hashkollisionen und Funkweiterleitung sind nicht nachgewiesen.</p>
              {filteredRoutingObservations.map(({event:e,packet:p})=>(
                  <details key={e.id}>
                    <summary>
                      {p.route} · {p.hashes.length} Pfad-Hashes ·{" "}
                      {new Date(e.at).toLocaleString("de-DE")} ·{" "}
                      {eventProvenance(e)==="imported"?"Importiert (nicht live verifiziert)":
                        eventProvenance(e)==="local"?"Lokaler Empfang":"Herkunft unbekannt"}
                    </summary>
                    <p>Pakettyp: {payloadTypeMeaning(p.type,p.version).label} (Payload-Version {p.version})</p>
                    {!payloadTypeMeaning(p.type,p.version).documented &&
                      <p role="note">Pakettyp nicht verifiziert: {payloadTypeMeaning(p.type,p.version).note}</p>}
                    <p>Transportcodes (1 = Scope-Code, 2 = reserviert):{" "}
                      {p.scopes.length===2?p.scopes.join(", "):"nicht vorhanden"}</p>
                    {p.hashes.map((hash,i)=>{
                      const matches=node.stations.filter(s=>/^[a-f0-9]{64}$/i.test(s.key) &&
                        s.key.toLowerCase().startsWith(hash));
                      return <p key={i}>{hash}:{" "}
                        {matches.length===1
                          ?"Lokaler Kennungsabgleich: "+(matches[0].name||matches[0].key.slice(0,12))
                          :matches.length
                            ?"Mehrdeutig: "+matches.map(s=>s.name||s.key.slice(0,12)).join(", ")
                            :"Keine bekannte Station"}
                        {" "}– kein Nachweis einer Paketweiterleitung.</p>;
                    })}
                  </details>
                ))}
              <p className="caption">
                Fehlender Empfang belegt keinen defekten Repeater.
              </p>
            </article>
          </>
        )}
        {page === "Testhistorie" && (
          <>
            <article className="panel">
              <h2>Messungen behalten und vergleichen</h2>
              <label className="check">
                <input
                  type="checkbox"
                  checked={persist}
                  onChange={(e) => {
                    setPersist(e.target.checked);
                    if (e.target.checked)
                      try {
                        saveHistory(node.tests);
                      } catch {
                        setError("Speicherung nicht möglich.");
                      }
                  }}
                />{" "}
                Bis zu 200 Tests auf diesem Gerät speichern
              </label>
              {tools}
              <div className="actions">
                <button
                  onClick={() =>
                    download(
                      "meshcore-tests.json",
                      JSON.stringify(exportTests(tests), null, 2),
                    )
                  }
                >
                  JSON exportieren
                </button>
                <button
                  onClick={() =>
                    download(
                      "meshcore-tests.csv",
                      csv(tests),
                      "text/csv;charset=utf-8",
                    )
                  }
                >
                  CSV exportieren
                </button>
                <button
                  onClick={() =>
                    download(
                      "diagnose.txt",
                      diagnosticReport(tests),
                      "text/plain",
                    )
                  }
                >
                  Diagnosebericht
                </button>
                <button
                  onClick={() => {
                    node.tests = [];
                    setSelected([]);
                    saveHistory([]);
                    render((n) => n + 1);
                  }}
                >
                  Historie löschen
                </button>
              </div>
              <label>
                Datei lokal importieren
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) =>
                    run(async () => {
                      const f = e.target.files?.[0];
                      if (f) {
                        if (f.size > 2_000_000) throw Error("Datei zu groß.");
                        node.tests = importTests(await f.text());
                        setSelected([]);
                        render((n) => n + 1);
                        if (persist) saveHistory(node.tests);
                      }
                    })
                  }
                />
              </label>
              <p>
                Export enthält Routenkennungen und validierte Messwerte, aber keine Nachrichten,
                geheimen Schlüssel oder freien Fehlertexte. Statuswerte und Diagnosehinweise
                werden auf freigegebene Angaben begrenzt. Importdaten gelten nicht als live
                verifizierte Messungen.
              </p>
              <div className="actions">
                {tests.map((t) => (
                  <label className="check" key={t.id + t.at}>
                    <input
                      type="checkbox"
                      checked={selected.includes(t)}
                      onChange={(e) =>
                        setSelected((s) =>
                          e.target.checked
                            ? [...s, t]
                            : s.filter((item) => item !== t),
                        )
                      }
                    />
                    {new Date(t.at).toLocaleTimeString("de-DE")} · {t.status==="Antwort empfangen"&&!structurallyValidTrace(t)
                      ?"Antwort nicht validiert":t.status}
                  </label>
                ))}
              </div>
              <TraceComparisonPanel selected={selectedVisible} />
              {selectedVisible.length >= 2 && (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Test</th>
                        <th>Route</th>
                        <th>SNR je Hop</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tests
                        .filter((t) => selected.includes(t))
                        .map((t) => (
                          <tr key={t.id}>
                            <td>{t.at}</td>
                            <td>
                              {t.route.map((k) => k.slice(0, 6)).join(" → ")}
                            </td>
                            <td>
                              {structurallyValidTrace(t)?t.reply!.snrs.join(" / "):"Keine bestätigten Messwerte"}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </article>
            {tests.length ? (
              tests.map(result)
            ) : (
              <p className="empty">Noch keine lokalen Tests.</p>
            )}
          </>
        )}
        {page === "Hilfe" && (
          <article className="panel prose">
            <h2>Was ein Ergebnis aussagt</h2>
            <p>
              <strong>Beobachtet:</strong> Dein Node hat ein Ereignis geliefert.{" "}
              <strong>Antwort empfangen:</strong> Tag und Protokollformat passen
              zur Anfrage. <strong>Unbekannt:</strong> Ohne Antwort bleibt die
              Ursache offen.
            </p>
            <h2>Datenschutz und Speicher</h2>
            <p>
              Geräteverbindungen sind lokal. Es gibt keinen automatischen Upload
              von Kontakten, Nachrichten oder Tests. Die Historie speicherst du
              auf Wunsch in diesem Browser; löschen kannst du sie unter
              Testhistorie. Das Löschen von Browserdaten entfernt sie ebenfalls.
            </p>
            <h2>Verbindung prüfen</h2>
            <p>
              Nutze HTTPS, passende Companion-Firmware und einen Browser mit der
              benötigten API. Schließe andere Programme, die dasselbe Gerät
              verwenden. Verbinde dich nach einem Abbruch erneut per Klick. Eine
              erfolgreiche Hardwareprüfung wird hier noch nicht behauptet.
            </p>
            <h2>Optionaler Backendstatus</h2>
            <p>
              Der Browser-Hop-Test funktioniert unabhängig vom Backend. Eine
              Statusprüfung überträgt keine Node-Daten.
            </p>
            <BackendStatus />
          </article>
        )}
        <footer>
          MeshCore Hessen · Lokale Funkdiagnose{" "}
          <span>Keine vollständige Netzabdeckung ableitbar.</span>
        </footer>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
