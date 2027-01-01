import{useState}from"react";
import{type NodeClient}from"./node";
import{LONG_VCR_BYTES,LONG_VCR_LIMIT,localLongReplay,parseLongRecording}from"./localLongRecording";
import{PacketHistoryReplay,type ReplayEntry}from"./PacketHistoryReplay";
import{download}from"./storage";
export function LocalLongRecordingPanel({node}:{node:NodeClient}){
 const recording=node.longRecording;
 const [imported,setImported]=useState<ReplayEntry[]|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const [showReplay,setShowReplay]=useState(false),[revision,setRevision]=useState(0);
 const count=imported?.length??recording.events.length;
 return <section className="panel" aria-label="Lokale VCR-Langzeitaufzeichnung">
  <h3>Lokale VCR-Langzeitaufzeichnung</h3>
  <p className="caption">Erst nach Start werden neu eintreffende Companion-Metadaten zusätzlich zum normalen Monitorpuffer aufgezeichnet. Maximal 20.000 Ereignisse oder 12 MB, nur im Arbeitsspeicher dieses Browser-Tabs. Keine Nachrichtentexte, Rohpakete, Schlüssel, Serverübertragung oder automatische Funkaktion. Vor Schließen oder Neuladen exportieren.</p>
  <p role="status">{recording.active?"Aufzeichnung läuft":recording.reason==="limit"?"Aufzeichnung am Speicherlimit beendet":recording.endedAt?"Aufzeichnung beendet":"Keine aktive Langzeitaufzeichnung"} · {recording.events.length.toLocaleString("de-DE")} Ereignisse{recording.startedAt?" · Beginn "+new Date(recording.startedAt).toLocaleString("de-DE"):""}{recording.endedAt?" · Ende "+new Date(recording.endedAt).toLocaleString("de-DE"):""}</p>
  <div className="actions">
   <button type="button" disabled={!!recording.startedAt} onClick={()=>{node.startLongRecording();setImported(null);setShowReplay(false)}}>Langzeitaufzeichnung starten</button>
   <button type="button" disabled={!recording.active} onClick={()=>node.stopLongRecording()}>Langzeitaufzeichnung stoppen</button>
   <button type="button" disabled={recording.active||!recording.startedAt} onClick={()=>download("meshcore-langzeit-vcr.json",recording.export())}>Langzeitarchiv exportieren</button>
   <button type="button" disabled={recording.active||!recording.startedAt} onClick={()=>{node.clearLongRecording();setShowReplay(false);setRevision(x=>x+1)}}>Lokale Aufzeichnung verwerfen</button>
  </div>
  <label>Langzeitarchiv importieren<input type="file" accept=".json,application/json" disabled={busy||recording.active} onChange={async e=>{
   const f=e.target.files?.[0];e.target.value="";if(!f)return;
   setBusy(true);setError("");
   try{if(f.size>LONG_VCR_BYTES)throw Error("Langzeitdatei überschreitet 12 MB.");setImported(parseLongRecording(await f.text()));setShowReplay(true);setRevision(x=>x+1)}
   catch(err){setError(err instanceof Error?err.message:String(err))}
   finally{setBusy(false)}
  }}/></label>
  {error&&<p role="alert">{error}</p>}
  {imported!==null&&<p role="status">Importiertes Archiv: {imported.length.toLocaleString("de-DE")} auswertbare Ereignisse, Herkunft nicht live verifiziert. Der normale Monitorpuffer bleibt unverändert.</p>}
  <div className="actions">{imported!==null&&<button type="button" onClick={()=>{setImported(null);setShowReplay(false);setRevision(x=>x+1)}}>Import schließen</button>}<button type="button" disabled={!count} aria-expanded={showReplay} onClick={()=>setShowReplay(x=>!x)}>{showReplay?"Langzeitwiedergabe schließen":"Langzeitwiedergabe öffnen"}</button></div>
  {showReplay&&<PacketHistoryReplay key={revision} scope="lokal" titleOverride="VCR-Langzeitwiedergabe" entryLimit={LONG_VCR_LIMIT} count={count} capture={()=>imported??localLongReplay(recording.events)}/>}
 </section>;
}
