import { useState } from "react";
import { decodeManualPacket, MAX_MANUAL_HEX_CHARS, type ManualPacketResult } from "./manualPacketDecoder";
import { payloadTypeMeaning } from "./protocol";
import { download } from "./storage";

export function ManualPacketDecoder({initialOpen=false}: {initialOpen?:boolean}={}) {
  const [input, setInput] = useState("");
  const [result, setResult] = useState<ManualPacketResult>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  function clear() { setInput(""); setResult(undefined); setError(""); setNotice(""); }
  function decode() {
    setResult(undefined); setError(""); setNotice("");
    try { setResult(decodeManualPacket(input)); }
    catch (e) { setError(e instanceof Error ? e.message : "Paketstruktur konnte nicht dekodiert werden."); }
    finally { setInput(""); }
  }
  const meaning = result && payloadTypeMeaning(result.packet.type, result.packet.version);
  return <details className="panel" open={initialOpen||undefined} onToggle={e=>{if(!e.currentTarget.open) clear();}}>
    <summary>Manuellen Paketdecoder öffnen</summary>
    <section className="manual-packet-decoder" aria-label="Manueller Paketdecoder">
      <h3>Manueller Paketdecoder</h3>
      <p className="caption">Ein berechtigt vorliegendes MeshCore-Funkpaket (kein Companion-USB-Rahmen) als Hex-Bytes eingeben. Nur Header, Routingpfad, strukturelle ADVERT-Flags und Byteabschnitte werden lokal ausgewertet. Das Paket wird weder an den Server gesendet noch als Empfang aufgezeichnet. Private Nutzdaten, Schlüssel und Koordinaten werden nicht ausgegeben.</p>
      <label>Funkpaket als Hex-Bytes<textarea rows={4} value={input} spellCheck={false} autoComplete="off"
        placeholder="Hex-Bytes, maximal 254 Byte"
        onChange={e=>{const value=e.target.value; setResult(undefined); setNotice("");
          if(value.length>MAX_MANUAL_HEX_CHARS){setInput("");setError("Hex-Eingabe zu lang.");}
          else {setInput(value);setError("");}}}
        onKeyDown={e=>{if(e.key==="Enter"&&(e.ctrlKey||e.metaKey)){e.preventDefault();if(input.trim())decode();}}}/></label>
      <div className="actions">
        <button type="button" onClick={()=>{setInput("15 01 AA 01");setResult(undefined);setError("");setNotice("");}}>Synthetischen Beispielheader einsetzen</button>
        <button type="button" disabled={!input.trim()} onClick={decode}>Paket lokal dekodieren</button>
        <button type="button" onClick={clear}>Eingabe und Ergebnis löschen</button>
      </div>
      <p className="caption">Strg+Enter dekodiert ebenfalls. Die eingegebenen Bytes werden nach jedem Versuch aus dem Eingabefeld entfernt.</p>
      {error&&<p role="alert" className="error">{error}</p>}
      {result&&meaning&&<>
        <p role="status">Manuelle Eingabe strukturell ausgewertet – Herkunft und Funkempfang sind nicht belegt.</p>
        <dl>
          <dt>Pakettyp</dt><dd>{meaning.label}</dd>
          <dt>Payload-Version</dt><dd>{result.packet.version} · {meaning.note}</dd>
          <dt>Routing</dt><dd>{result.packet.route}</dd>
          <dt>Transportcodes (numerisch)</dt><dd>{result.packet.scopes.length?result.packet.scopes.map(code=>"0x"+code.toString(16).padStart(4,"0")).join(" / "):"Keine Transportcodes"}</dd>
          {result.packet.traceTarget?<><dt>TRACE-Zielpfad</dt><dd>{result.packet.traceTarget.hashes.join(" → ")||"Kein Zielhash"} · {result.packet.traceTarget.width} Byte</dd><dt>Übertragene Hop-SNR</dt><dd>{result.packet.traceTarget.forwardedSnrDb?.map((v,i)=>`${result.packet.traceTarget!.hashes[i]} · ${v.toLocaleString("de-DE")} dB`).join(" / ")||"Keine Messwerte enthalten"}</dd><dt>Einordnung</dt><dd>Angeforderte Ziele und nicht unabhängig verifizierte SNR-Werte, keine belegte Funkstrecke.</dd></>:<><dt>Pfad</dt><dd>{result.packet.hashes.length} Hashpositionen mit {result.packet.width} Byte · {result.packet.hashes.join(" → ")||"Kein kodierter Pfad"}</dd></>}
          {result.advertFlags&&<><dt>ADVERT-Rolle (nicht signaturgeprüft)</dt><dd>{result.advertFlags.role} · Code {result.advertFlags.typeCode}</dd><dt>Optionale ADVERT-Flags</dt><dd>{[result.advertFlags.locationFlag?"Standort-Flag":null,result.advertFlags.nameFlag?"Namens-Flag":null,result.advertFlags.capability1Flag?"Fähigkeits-Flag 1":null,result.advertFlags.capability2Flag?"Fähigkeits-Flag 2":null].filter(Boolean).join(" · ")||"Keine optionalen Flags"}. Nur gesetzte Flags, keine Identitäts- oder Inhaltsprüfung.</dd></>}
          <dt>Rahmen / Nutzdaten</dt><dd>{result.frameBytes} / {result.packet.payloadBytes} Byte</dd>
        </dl>
        <div className="table-wrap"><table aria-label="Byteabschnitte der manuellen Eingabe">
          <thead><tr><th>Abschnitt</th><th>Start (ab 0)</th><th>Ende</th><th>Bytes</th></tr></thead>
          <tbody>{result.sections.map((part,index)=><tr key={index}><th scope="row">{part.section}</th><td>{part.offset}</td><td>{part.offset+part.length-1}</td><td>{part.length}</td></tr>)}</tbody>
        </table></div>
        <p className="caption">Abschnittsgrenzen sind Strukturinformationen, keine Signaturprüfung oder Bestätigung einer Absenderidentität.</p>
        <div className="actions">
          <button type="button" onClick={()=>download("meshcore-manuelle-paketmetadaten.json",JSON.stringify(result,null,2))}>Manuelle Paketmetadaten als JSON exportieren</button>
          <button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(JSON.stringify(result,null,2));setNotice("Metadaten kopiert.");}catch{setNotice("Zwischenablage nicht verfügbar. Verwende den JSON-Export.");}}}>Metadaten kopieren</button>
        </div>
        {notice&&<p role="status">{notice}</p>}
      </>}
    </section>
  </details>;
}
