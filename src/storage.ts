import type { Test } from "./node";
import { isCompanionSnr } from "./protocol";
const key = "meshcore-hessen-history-v1";
/**
 * RX-06: A deliberately narrow archive/export shape.
 * Untrusted free text and unexpected nested reply fields must never leave the
 * browser through JSON, CSV, diagnostic TXT or the optional persisted history.
 * Route hashes are public identifiers, NOT private keys.
 */
function safeReply(r: Test["reply"], t: Test) {
  if (!r || !Number.isInteger(r.tag) || r.tag < 0 || r.tag > 0xffffffff ||
      !Number.isInteger(r.auth) || r.auth < 0 || r.auth > 0xffffffff ||
      ![0,1,2].includes(r.flags) ||
      !Array.isArray(r.hashes) || r.hashes.length > 64 ||
      r.hashes.some(h => typeof h !== "string" || !/^(?:[a-f0-9]{2}){1,4}$/i.test(h)) ||
      !Array.isArray(r.snrs) || r.snrs.length !== r.hashes.length ||
      r.snrs.some(n => !isCompanionSnr(n)) || !isCompanionSnr(r.lastSnr)) return undefined;
  // A device ACK, a saved success label, or a syntactically plausible but
  // unrelated reply must never become a historical SNR measurement.
  const width=t.hashWidth??1;
  if (t.status!=="Antwort empfangen" || ![1,2,4].includes(width) ||
      r.auth!==0 || r.flags!==Math.log2(width) ||
      !Array.isArray(t.route) || t.route.length<1 || t.route.length>16 ||
      new Set(t.route).size!==t.route.length ||
      t.route.some(k=>typeof k!=="string" || !/^[a-f0-9]{64}$/i.test(k)) ||
      // A numeric test ID is the trace request tag even after an import.
      // Never let relabelling provenance as "imported" bypass tag matching.
      ((typeof t.id==="string" && /^\d+$/.test(t.id) && Number(t.id)!==r.tag) ||
       (t.source==="Lokaler Companion" && t.provenance!=="imported" &&
        (typeof t.id!=="string" || !/^\d+$/.test(t.id))))) return undefined;
  const forward=t.route.map(k=>k.slice(0,width*2).toLowerCase());
  const expected=[...forward,...forward.slice(0,-1).reverse()];
  if (r.hashes.length!==expected.length ||
      expected.some((h,i)=>r.hashes[i].toLowerCase()!==h)) return undefined;
  // Never copy via object spread: future fields may be secrets or plaintext.
  return {tag:r.tag,auth:r.auth,flags:r.flags,
    hashes:r.hashes.map(h=>h.toLowerCase()),snrs:[...r.snrs],lastSnr:r.lastSnr};
}
function safeFirmware(v: string): string {
  return typeof v==="string" &&
    /^v?\d+\.\d+\.\d+(?:[+.-][0-9A-Za-z.-]+)?$/.test(v) ? v : "Unbekannt";
}
const safeArchiveId = (v: unknown) =>
  typeof v === "string" && /^[a-z0-9_-]{1,80}$/.test(v);
export function exportTests(tests: Test[]) {
  return {
    version: 1,
    tests: tests.map((t, i) => ({
      id: safeArchiveId(t.id)
        ? t.id : "export-" + (i+1),
      at: typeof t.at==="string" && Number.isFinite(Date.parse(t.at))
        ? new Date(t.at).toISOString() : "1970-01-01T00:00:00.000Z",
      route: Array.isArray(t.route)
        ? t.route.filter(k=>typeof k==="string" && /^[a-f0-9]{64}$/i.test(k)).slice(0,32) : [],
      // Never export arbitrary status strings from a historical/imported file.
      // Known NodeClient transitions only; unknown legacy labels become inert.
      status: typeof t.status==="string" && [
        "Vorbereitet","An Gerät übergeben","Antwort empfangen",
        "Zeitüberschreitung","Fehler","Abgebrochen","Protokollfehler"
      ].includes(t.status) ? t.status : "Unbekannt",
      firmware: safeFirmware(t.firmware),
      hashWidth: [1,2,4,8].includes(t.hashWidth??1) ? t.hashWidth??1 : 1,
      reply: safeReply(t.reply, t),
      // Diagnostic text is intentionally discarded. It could have originated
      // in an imported file, a device error or future private-message decoder.
      detail: "Technische Testmetadaten (ohne private Freitexte).",
      source: t.source==="Lokaler Companion" ? "Lokaler Companion" :
        t.source==="Lokaler Import (nicht live verifiziert)" ?
        "Lokaler Import (nicht live verifiziert)" : "Herkunft nicht verifiziert",
      provenance: t.provenance==="imported" ||
        t.source==="Lokaler Import (nicht live verifiziert)" ? "imported" :
        t.source==="Lokaler Companion" && t.provenance!=="unknown" ? "local" : "unknown",
      protocolVersion: Number.isInteger(t.protocolVersion) && (t.protocolVersion??0)>=1 &&
        (t.protocolVersion??0)<=255 ? t.protocolVersion : undefined,
      replyAt: typeof t.replyAt==="string" && Number.isFinite(Date.parse(t.replyAt))
        ? new Date(t.replyAt).toISOString() : undefined,
      timeBasis: ["browser-send","recorded","unknown"].includes(t.timeBasis??"")
        ? t.timeBasis : "unknown",
      uncertainty: t.timeBasis==="browser-send"
        ? "Browser-Zeitangabe; Funkübertragung nicht unabhängig bestätigt."
        : "Herkunft und Zeitbasis nicht unabhängig verifiziert.",
    })),
  };
}
export function importTests(input: string): Test[] {
  if (input.length > 2_000_000) throw Error("Datei überschreitet 2 MB.");
  const d = JSON.parse(input);
  if (d.version !== 1 || !Array.isArray(d.tests) || d.tests.length > 200)
    throw Error("Unbekanntes Format oder mehr als 200 Tests.");
  return d.tests.map((t: Test, index: number) => {
    if (
      !t ||
      typeof t.id !== "string" ||
      typeof t.at !== "string" ||
      !Number.isFinite(Date.parse(t.at)) ||
      !Array.isArray(t.route) ||
      t.route.length > 32 ||
      t.route.some(
        (k) => typeof k !== "string" || !/^[a-f0-9]{64}$/i.test(k),
      ) ||
      typeof t.status !== "string" ||
      t.status.length > 80 ||
      typeof t.detail !== "string" ||
      t.detail.length > 1000 ||
      typeof t.firmware !== "string"
    )
      throw Error("Ungültiger Testdatensatz.");
    if (t.protocolVersion!==undefined &&
       (!Number.isInteger(t.protocolVersion)||t.protocolVersion<1||t.protocolVersion>255))
      throw Error("Ungültige Companion-Protokollversion.");
    if (t.replyAt!==undefined &&
       (typeof t.replyAt!=="string" || !Number.isFinite(Date.parse(t.replyAt))))
      throw Error("Ungültige Trace-Antwortzeit.");
    if (t.timeBasis!==undefined &&
       !["browser-send","recorded","unknown"].includes(t.timeBasis))
      throw Error("Ungültige Zeitbasis.");
    if (t.uncertainty!==undefined &&
       (typeof t.uncertainty!=="string" || t.uncertainty.length>300))
      throw Error("Ungültige Messunsicherheit.");
    if (t.hashWidth !== undefined && ![1, 2, 4, 8].includes(t.hashWidth))
      throw Error("Ungültige Hashbreite.");
    if (t.reply) {
      const r = t.reply;
      if (
        !Number.isInteger(r.tag) ||
        !Array.isArray(r.hashes) ||
        r.hashes.length > 64 ||
        r.hashes.some((h) => !/^(?:[a-f0-9]{2}){1,8}$/i.test(h)) ||
        !Array.isArray(r.snrs) ||
        r.snrs.length !== r.hashes.length ||
        r.snrs.some((n) => !isCompanionSnr(n)) ||
        !isCompanionSnr(r.lastSnr)
      )
        throw Error("Ungültige Trace-Messwerte.");
    }
    return {
      id: safeArchiveId(t.id) ? t.id : "import-" + (index+1),
      at: new Date(t.at).toISOString(),
      route: [...t.route],
      status: ["Vorbereitet","An Gerät übergeben","Antwort empfangen",
        "Zeitüberschreitung","Fehler","Abgebrochen","Protokollfehler"].includes(t.status)
        ? t.status : "Unbekannt",
      firmware: safeFirmware(t.firmware),
      hashWidth: t.hashWidth ?? 1,
      // Imported free-form status/detail/uncertainty/firmware strings must not
      // be promoted into the history UI, even before another export.
      detail: "Importierte historische Testmetadaten ohne Freitext.",
      // Never rewrite an imported auth value to zero: invalid or unrelated
      // replies remain historical records but carry no certified SNR series.
      reply: safeReply(t.reply, {...t,source:"Lokaler Import (nicht live verifiziert)",provenance:"imported"}),
      source: "Lokaler Import (nicht live verifiziert)",
      provenance: "imported",
      ...(t.protocolVersion!==undefined?{protocolVersion:t.protocolVersion}:{}),
      ...(t.replyAt!==undefined?{replyAt:new Date(t.replyAt).toISOString()}:{}),
      timeBasis: t.timeBasis==="browser-send"?"browser-send":"recorded",
      uncertainty: t.timeBasis==="browser-send"
        ? "Historischer Browser-Sendezeitpunkt, keine aktuelle Funkbestätigung."
        : "Importierte Aufzeichnung; Herkunft und Messzeit nicht unabhängig verifiziert.",
    };
  });
}
export function loadHistory() {
  try {
    return importTests(localStorage.getItem(key) || '{"version":1,"tests":[]}');
  } catch {
    return [];
  }
}
export function saveHistory(tests: Test[]) {
  localStorage.setItem(key, JSON.stringify(exportTests(tests.slice(0, 200))));
}
/** Spreadsheet-view export; does not promise safety after external resave/import. */
export function csvField(value: string): string {
  // OWASP warns about formula starters after whitespace/control characters
  // as well as full-width variants. Preserve the original text behind a
  // leading apostrophe while escaping separators/quotes inside a CSV field.
  const guarded = /^[\u0000-\u0020\uFEFF]*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]/u.test(value)
    || /^[\t\r\n]/.test(value);
  return '"' + (guarded ? "'" : "") + value.replaceAll('"', '""') + '"';
}
export function csv(tests: Test[]) {
  return [
    "Zeit;Status;Route;SNR;Hinweis;Datenherkunft;Firmware;Companion-Protokoll;Antwortzeit;Unsicherheit",
    ...exportTests(tests).tests.map((t) =>
      [
        t.at,
        t.status,
        t.route.map((k) => k.slice(0, 6)).join(" → "),
        t.reply?.snrs.join(", ") ?? "",
        t.detail,
        t.provenance,
        t.firmware,
        t.protocolVersion===undefined?"":String(t.protocolVersion),
        t.replyAt??"",
        t.uncertainty,
      ]
        .map(csvField)
        .join(";"),
    ),
  ].join("\r\n");
}
/** Human-readable export uses the identical privacy whitelist as JSON/CSV. */
export function diagnosticReport(tests: Test[]): string {
  return exportTests(tests).tests.map(t => {
    const route = t.route.map(hash => hash.slice(0, 8)).join(" → ") || "Keine Route";
    const measurements = t.reply
      ? t.reply.hashes.map((hash, i) => `Hop ${i+1} (${hash}): ${t.reply!.snrs[i]} dB`).join("\n") +
        `\nEmpfang am eigenen Node: ${t.reply.lastSnr} dB`
      : "Keine technisch validierte Trace-Antwort / keine Hop-SNR-Werte.";
    return `${t.at} · ${t.status}\nRoute: ${route}\nHashbreite: ${t.hashWidth} Byte\nFirmware: ${t.firmware} · Companion-Protokoll: ${t.protocolVersion??"unbekannt"}\nAntwortzeit: ${t.replyAt??"keine zugeordnete Antwort"}\n${measurements}\n${t.detail}\nQuelle: ${t.source} · Herkunft: ${t.provenance}\nMessgrenze: ${t.uncertainty}\n`;
  }).join("\n");
}
export function download(
  name: string,
  body: string,
  type = "application/json",
) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
