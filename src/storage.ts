import type { Test } from "./node";
const key = "meshcore-hessen-history-v1";
export function exportTests(tests: Test[]) {
  return {
    version: 1,
    tests: tests.map((t) => ({
      id: t.id,
      at: t.at,
      route: t.route,
      status: t.status,
      firmware: t.firmware,
      hashWidth: t.hashWidth,
      reply: t.reply,
      detail: t.detail,
      source: t.source,
      provenance: t.provenance,
      protocolVersion: t.protocolVersion,
      replyAt: t.replyAt,
      timeBasis: t.timeBasis,
      uncertainty: t.uncertainty,
    })),
  };
}
export function importTests(input: string): Test[] {
  if (input.length > 2_000_000) throw Error("Datei überschreitet 2 MB.");
  const d = JSON.parse(input);
  if (d.version !== 1 || !Array.isArray(d.tests) || d.tests.length > 200)
    throw Error("Unbekanntes Format oder mehr als 200 Tests.");
  return d.tests.map((t: Test) => {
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
        r.snrs.some((n) => !Number.isFinite(n) || n < -32 || n > 31.75) ||
        !Number.isFinite(r.lastSnr)
      )
        throw Error("Ungültige Trace-Messwerte.");
    }
    return {
      id: t.id.slice(0, 80),
      at: t.at,
      route: t.route,
      status: t.status,
      firmware: t.firmware.slice(0, 160),
      hashWidth: t.hashWidth ?? 1,
      detail: t.detail,
      reply: t.reply
        ? {
            tag: t.reply.tag,
            auth: 0,
            flags: t.reply.flags,
            hashes: t.reply.hashes,
            snrs: t.reply.snrs,
            lastSnr: t.reply.lastSnr,
          }
        : undefined,
      source: "Lokaler Import (nicht live verifiziert)",
      provenance: "imported",
      ...(t.protocolVersion!==undefined?{protocolVersion:t.protocolVersion}:{}),
      ...(t.replyAt!==undefined?{replyAt:t.replyAt}:{}),
      timeBasis: t.timeBasis==="browser-send"?"browser-send":"recorded",
      uncertainty: t.uncertainty || "Importierte historische Aufzeichnung, nicht durch neue Funkmessung bestätigt.",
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
    ...tests.map((t) =>
      [
        t.at,
        t.status,
        t.route.map((k) => k.slice(0, 6)).join(" → "),
        t.reply?.snrs.join(", ") ?? "",
        t.detail,
        t.provenance??"unknown",
        t.firmware||"Unbekannt",
        t.protocolVersion===undefined?"":String(t.protocolVersion),
        t.replyAt??"",
        t.uncertainty??"Nicht dokumentiert",
      ]
        .map(csvField)
        .join(";"),
    ),
  ].join("\r\n");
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
