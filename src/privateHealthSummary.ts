import {scoreHealthHistory,type HealthHistoryItem} from "./healthHistory";

/** Offline share file ONLY: no public route, no token and no server-side publication.
 * Test labels, observer identifiers, region/broker IDs, path hashes, RSSI/SNR
 * and packet fingerprints are deliberately excluded.
 */
export function privateHealthSummaryHtml(item:HealthHistoryItem):string{
 const score=scoreHealthHistory([item])[0];
 const format=(value:string)=>{
  const parsed=Date.parse(value);
  return Number.isFinite(parsed)?new Date(parsed).toISOString():"Unbekannt";
 };
 const coverage=score.percent===null?"Nicht bestimmbar":score.percent+" %";
 const status=score.targets===0?"Keine Zielgruppe definiert":
  score.pending>0?"Testfenster noch nicht abschließend auswertbar":"Zielgruppenempfang gezählt";
 return [
  "<!doctype html>",
  '<html lang="de"><head><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1">',
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'">',
  "<title>MeshCore Hessen – aggregierter Empfangsbericht</title>",
  "<style>body{font-family:system-ui,sans-serif;background:#050907;color:#f4f7f5;max-width:720px;margin:2rem auto;padding:1rem;line-height:1.6}main{background:#0c1210;padding:1.5rem;border-radius:12px;border:1px solid #21362b}h1{color:#50d926}dt{opacity:.8}dd{margin:0 0 .8rem;font-weight:600}small{opacity:.75}</style>",
  "</head><body><main><h1>Aggregierter MeshCore-Empfangsbericht</h1>",
  '<p>Ausgewählte Zielgruppe · keine Aussage über Funkzustellung, Reichweite oder Weiterleitung.</p>',
  "<dl>",
  "<dt>Zuordnung</dt><dd>"+(score.matchMode==="content"?"Gleicher Paketinhalt (nur Beobachtungskandidat, kein Weiterleitungsbeweis)":"Exakt gleicher Funkframe oder TRACE-Tag")+"</dd>",
  "<dt>Testbeginn (UTC)</dt><dd>"+format(score.startsAt)+"</dd>",
  "<dt>Testende (UTC)</dt><dd>"+format(score.endsAt)+"</dd>",
  "<dt>Ziel-Observer</dt><dd>"+score.targets+"</dd>",
  "<dt>Mit passendem Paketempfang</dt><dd>"+score.observed+"</dd>",
  "<dt>Noch nicht bestimmbar</dt><dd>"+score.pending+"</dd>",
  "<dt>Empfangsquote der gewählten Zielgruppe</dt><dd>"+coverage+"</dd>",
  "<dt>Bewertung</dt><dd>"+status+"</dd>",
  "</dl><small>Dieser Bericht ist ein ausdrücklich exportierter lokaler Schnappschuss ohne Observer-Kennungen, Nachrichten, Pfad-Hashes, Schlüssel oder Rohdaten. Er enthält keinen öffentlichen Freigabelink.</small>",
  "</main></body></html>",
 ].join("");
}
