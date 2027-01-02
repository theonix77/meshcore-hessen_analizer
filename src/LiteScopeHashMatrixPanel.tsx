/*
 * UI adaptation of liteScope frontend/src/components/HashMatrix.tsx.
 * Copyright (c) 2026 riko.dev. MIT license.
 * Original: https://github.com/RikoDEV/litescope/blob/f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9/frontend/src/components/HashMatrix.tsx
 * License: third_party/litescope/LICENSE.md
 *
 * Adapted for the existing React/HTML/CSS shell without copying the upstream
 * MUI/i18n/router stack or requiring Observer/MQTT access.
 */
import { useState } from "react";
import type { Station } from "./protocol";
import { buildLiteScopeHashMatrix, type MatrixWidth, type Cell } from "./litescopeHashMatrix";
import { liteScopeHashColor } from "./litescopeHashColor";
import "./LiteScopeHashMatrix.css";

const HEX = "0123456789ABCDEF".split("");
function statusText(cell: Cell, bytes: MatrixWidth) {
  if (cell.state === "collision")
    return `${cell.collisionCount} Präfixgruppe(n) mit mehrdeutigen Repeater-Hashes bei ${bytes} Byte`;
  if (cell.state === "taken")
    return `${cell.nodeCount} lokale Kontakte in dieser ersten Bytegruppe`;
  return "Keine bekannten Kontakte";
}

/** Source: locally known contact public keys only. Never claims live coverage. */
export function LiteScopeHashMatrix({stations,onChooseRepeater,onInspectNode,canChooseRepeater,source="local",limited=false}:{
  stations:Pick<Station,"key"|"name"|"type">[];
  onChooseRepeater?:(key:string)=>void;
  onInspectNode?:(key:string)=>void;
  canChooseRepeater?:(key:string)=>boolean;
  source?:"local"|"verified-observer";
  limited?:boolean;
}) {
  const [bytes, setBytes] = useState<MatrixWidth>(1);
  const [selected, setSelected] = useState<string | null>(null);
  const matrix = buildLiteScopeHashMatrix(stations, bytes);
  const active = selected ? matrix.cells.find(c => c.hex === selected) : undefined;
  return <article className="panel" aria-label={source==="local"?"Lokale Hash-Matrix":"Verifizierte Observer-Hashmatrix"}>
    <h2>{source==="local"?"Hash-Matrix der bekannten Nodes":"Hash-Matrix signaturgeprüfter Observer-Nodes"}</h2>
    <p>
      Interaktive 16 × 16-Matrix nach dem MIT-lizenzierten liteScope-Modul.
      {source==="local"
       ?" Ausschließlich lokal bekannte Companion-Kontakte; keine automatischen Funkabfragen."
       :" Nur bereits über die geschützte Observer-API empfangene und Ed25519-verifizierte öffentliche ADVERT-Kennungen; keine weitere Funkabfrage."}
      Gleiche Hashpräfixe belegen weder eine Verbindung noch eine Weiterleitung.
      {source==="verified-observer"?" Ein Hop-Test kann nur für exakt identische vollständige Public Keys gestartet werden, die auch als lokaler Repeater-Kontakt des eigenen Companion bekannt sind.":""}
    </p>
    <div className="hash-matrix-widths" role="group" aria-label="Hashlänge">
      {([1, 2, 4] as const).map(width =>
        <button key={width} type="button" aria-pressed={bytes === width}
          onClick={() => { setBytes(width); setSelected(null); }}>
          {width} Byte
        </button>
      )}
    </div>
    <p className="caption">
      Jedes Feld zeigt das <strong>erste Hashbyte</strong> (00–FF).
      Bei {bytes} Byte wird erst in der Detailansicht nach dem vollständigen {bytes}-Byte-Präfix unterschieden.
      Farbige Kollisionen betreffen nur die in dieser Datenquelle tatsächlich bekannten Repeater-Kennungen mit demselben Präfix.
    </p>
    <div className="hash-matrix-layout">
      <div className="hash-matrix-scroller">
        <div className="hash-matrix-grid" role="group" aria-label={`Hashmatrix, ${bytes} Byte`}>
          <span className="hash-matrix-axis" aria-hidden="true" />
          {HEX.map(v => <span className="hash-matrix-axis" key={`header-${v}`}>{v}</span>)}
          {HEX.map((row, ri) => <div className="hash-matrix-row" key={row}>
            <span className="hash-matrix-axis" aria-hidden="true">{row}</span>
            {HEX.map((_, ci) => {
              const cell = matrix.cells[ri * 16 + ci]!;
              const highlight = active?.hex === cell.hex;
              return <button
                key={cell.hex}
                type="button"
                className={`hash-matrix-cell hash-matrix-${cell.state}`}
                aria-label={`0x${cell.hex}, ${statusText(cell, bytes)}`}
                aria-pressed={highlight}
                title={`0x${cell.hex}: ${statusText(cell, bytes)}`}
                disabled={cell.nodeCount === 0}
                onClick={() => setSelected(current => current === cell.hex ? null : cell.hex)}
              >{cell.hex}</button>;
            })}
          </div>)}
        </div>
      </div>
      <div className="hash-matrix-detail">
        <div className="hash-matrix-stats" aria-label="Hashmatrix Statistik">
          <div><small>{source==="local"?"Bekannte Kontakte":"Verifizierte öffentliche Nodes"}</small><strong>{matrix.trackedNodes}</strong></div>
          <div><small>Davon Repeater</small><strong>{matrix.routingNodes}</strong></div>
          <div><small>Verschiedene Präfixe</small><strong>{matrix.distinctPrefixes.toLocaleString("de-DE")}</strong></div>
          <div><small>Mehrdeutige Präfixgruppen</small><strong>{matrix.collisions}</strong></div>
        </div>
        {matrix.excluded > 0 &&
          <p className="caption">{matrix.excluded} Kennungen ohne gültigen 32-Byte-Public-Key wurden ausgeschlossen.</p>}
        {active ? <>
          <h3>Bytegruppe 0x{active.hex}</h3>
          <p className="caption">{statusText(active, bytes)}.
            Gleiche Präfixe sind lediglich Kandidaten für Hashkollisionen, keine nachgewiesenen Funkkonflikte.</p>
          {active.groups.map(group => <div className="hash-matrix-subgroup" key={group.prefix}
            style={{borderLeft:`4px solid ${liteScopeHashColor(group.prefix)}`}}>
            <strong>0x{group.prefix}</strong>
            <small>{group.routingCount} Repeater · {group.nodes.length} Nodes</small>
            <ul>
              {group.nodes.map(n => <li key={n.pubKey}>
                <span>{n.name || "Unbenannter Node"}</span>
                <small>{n.role === "repeater" ? "Repeater" : "Anderer Kontakt"} · {n.pubKey.slice(0, 12)}…</small>
                {onInspectNode && <button type="button" className="hash-matrix-trace-link"
                  onClick={()=>onInspectNode(n.pubKey)} aria-label={`${n.name || "Node"} im Observer-Verlauf öffnen`}>
                  Empfangsverlauf anzeigen
                </button>}
                {n.role==="repeater"&&onChooseRepeater&&(source==="local"||canChooseRepeater?.(n.pubKey))&&<button type="button"
                  className="hash-matrix-trace-link"
                  onClick={() => onChooseRepeater(n.pubKey)}
                  aria-label={`${n.name || "Repeater"} zum Hop-Test hinzufügen`}>
                  Zum Hop-Test hinzufügen
                </button>}
              </li>)}
            </ul>
          </div>)}
        </> : <p className="caption">
          {matrix.trackedNodes
            ? "Wähle ein belegtes Feld aus, um die vollständigen Hashpräfixe und zugehörigen Nodes anzusehen."
            : (source==="local"?"Noch keine Kontakte von einem Companion vorhanden.":"Im gewählten Observer-Zeitraum wurden keine signaturgeprüften ADVERT-Nodes empfangen.")}
        </p>}
      </div>
    </div>
    <div className="hash-matrix-legend" aria-label="Farblegende">
      <span><i className="hash-matrix-legend-dot hash-matrix-taken" /> Belegter Bytebereich</span>
      <span><i className="hash-matrix-legend-dot hash-matrix-collision" /> Mehrdeutiges Repeater-Präfix</span>
      <span><i className="hash-matrix-legend-dot hash-matrix-empty" /> Ohne Kennungen</span>
    </div>
    <p className="caption">
      {source==="local"
        ?"Quelle: lokale Companion-Kontaktliste."
        :"Quelle: geschützte Observer-MariaDB; ausschließlich verifizierte ADVERT-Kennungen."}
      {limited?" Das Serverergebnis ist begrenzt; Abwesenheit oder fehlende Kollisionen sind keine Vollständigkeitsnachweise.":""}
      Weder Onlinezustand, bestätigte Funkstrecken noch erfolgreiche Weiterleitung sind aus diesen Kennungen ableitbar.
    </p>
  </article>;
}
