import {useEffect,useRef,useState,type FormEvent} from "react";
import {adminApi} from "./adminApi";
import {createLocalTestMarker} from "./localTestMarker";
import {mhcReportCSV,mhcScopeLabels,type MHCExportReport} from "./mhcReport";
import {mhcCoverage} from "./mhcCoverage";
import {validateMHCPage} from "./mhcHistoryPage";
import {ObserverHealthTargets} from "./ObserverHealthTargets";
import type {NodeClient} from "./node";

type MHCReport=MHCExportReport;
type MHCCreated={id:string;marker:string;ends_at:string;status:string};

/** Session keys exist only while the admin enters them, and briefly inside
 * the TLS POST. The browser never keeps keys in localStorage or reports. */
export function MHCSessionPanel({csrf,node,demo=false}:{csrf:string;node?:NodeClient;demo?:boolean}){
 const[label,setLabel]=useState("MeshCore Hessen Test");
 const[secret,setSecret]=useState("");
 const[targets,setTargets]=useState("");
 const[scopeNames,setScopeNames]=useState("");
 const[showTargetCatalog,setShowTargetCatalog]=useState(false);
 const[preparedReplacement,setPreparedReplacement]=useState(false);
 const targetControl=useRef<HTMLButtonElement>(null);
 const[authorized,setAuthorized]=useState(false);
 const[active,setActive]=useState<MHCCreated|null>(null);
 const[items,setItems]=useState<MHCReport[]>([]);
 const[historyTruncated,setHistoryTruncated]=useState(false);
 const[historyCursor,setHistoryCursor]=useState("0");
 const[historyExpanded,setHistoryExpanded]=useState(false);
 const historyRequest=useRef(0);
 const[busy,setBusy]=useState(false);
 const[notice,setNotice]=useState("");
 const[proofPhase,setProofPhase]=useState<"password"|"code"|"ready">("password");
 const[proofPassword,setProofPassword]=useState("");
 const[proofChallenge,setProofChallenge]=useState("");
 const[proofCode,setProofCode]=useState("");
 const[localChannel,setLocalChannel]=useState("");
 const[radioConfirm,setRadioConfirm]=useState(false);
 const[devicePending,setDevicePending]=useState(false);
 const[sentSession,setSentSession]=useState<string|null>(null);
 // The public test marker is session-scoped as well: remove it from the
 // browser view at expiry even when no admin request or MQTT message arrives.
 useEffect(()=>{
  if(!active)return;
  const remaining=Date.parse(active.ends_at)-Date.now();
  if(!Number.isFinite(remaining)||remaining<=0){
   setActive(null);setRadioConfirm(false);return;
  }
  const handle=setTimeout(()=>{setActive(null);setRadioConfirm(false);},Math.min(remaining,600_000));
  return()=>clearTimeout(handle);
 },[active]);


 async function readDeviceChannels(){
  if(!node||demo||devicePending||node.busy||!node.connected)return;
  setDevicePending(true);setRadioConfirm(false);setLocalChannel("");
  try{
   const channels=await node.loadChannels();
   setNotice(channels.length?"Lokale Companion-Kanäle gelesen, keine Geheimnisse übernommen.":"Der Companion meldet keine benannten Kanäle.");
  }catch(e){setNotice(e instanceof Error?e.message:String(e))}
  finally{setDevicePending(false)}
 }
 async function sendMarker(){
  if(!node||!active||demo||devicePending||node.busy||!node.connected||
   !radioConfirm||sentSession===active.id||!node.channels.some(c=>String(c.index)===localChannel&&c.name)||
   Date.now()>=Date.parse(active.ends_at))return;
  setDevicePending(true);setRadioConfirm(false);
  // Consume the explicit send approval before touching the transport;
  // even a timeout may mean the packet was actually sent.
  setSentSession(active.id);
  try{
   await node.sendChannelText(Number(localChannel),active.marker);
   setNotice("MHC-Testkennung einmalig an den eigenen Companion übergeben. Ein Funkempfang ist erst durch die echten Observer-Receipts belegt.");
  }catch(e){setNotice(e instanceof Error?e.message:String(e))}
  finally{setDevicePending(false)}
 }
 function downloadReport(report:MHCReport){
  const blob=new Blob([mhcReportCSV(report)],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=url;a.download="mhc-bericht-"+report.id+".csv";a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function refresh(){
  const request=++historyRequest.current;
  return adminApi<unknown>("observer/mhc-sessions").then(validateMHCPage).then(page=>{
   // An older refresh must never replace explicitly paginated evidence.
   if(request!==historyRequest.current)return;
   setItems(page.sessions);setHistoryTruncated(page.has_more);
   setHistoryCursor(page.next_cursor);setHistoryExpanded(false);
  }).catch(e=>{
   if(request===historyRequest.current)setNotice(e instanceof Error?e.message:String(e));
  });
 }
 async function loadOlder(){
  if(busy||!historyTruncated||historyCursor==="0")return;
  // Invalidates any outstanding periodic refresh BEFORE it can overwrite
  // the append-only paginated history state.
  const request=++historyRequest.current;
  setBusy(true);
  try{
   const page=validateMHCPage(await adminApi<unknown>("observer/mhc-sessions?before="+historyCursor));
   if(request!==historyRequest.current)return;
   setItems(previous=>{
    const known=new Set(previous.map(x=>x.id));
    return [...previous,...page.sessions.filter(x=>!known.has(x.id))];
   });
   setHistoryTruncated(page.has_more);setHistoryCursor(page.next_cursor);
   setHistoryExpanded(true);
  }catch(e){
   if(request===historyRequest.current)setNotice(e instanceof Error?e.message:String(e));
  }
  finally{setBusy(false)}
 }
 useEffect(()=>{
  if(historyExpanded)return;
  void refresh();
  const timer=setInterval(()=>void refresh(),10000);
  return()=>{clearInterval(timer);historyRequest.current++};
 },[historyExpanded]);
 async function requestStepUp(){
  if(busy||!proofPassword)return;
  setBusy(true);setNotice("");
  const password=proofPassword;setProofPassword("");
  try{
   const result=await adminApi<{challenge:string}>("step-up/request",{
    method:"POST",headers:{"X-CSRF-Token":csrf},body:JSON.stringify({password}),
   });
   if(!/^[0-9a-f]{64}$/i.test(result.challenge))throw Error("Unvollständige Schrittbestätigung.");
   setProofChallenge(result.challenge);setProofPhase("code");
   setNotice("Der einmalige Bestätigungscode wurde an die hinterlegte Admin-E-Mail gesendet.");
  }catch(e){setNotice(e instanceof Error?e.message:String(e))}
  finally{setBusy(false)}
 }
 async function verifyStepUp(){
  if(busy||!/^[0-9]{8}$/.test(proofCode))return;
  setBusy(true);setNotice("");
  const code=proofCode;setProofCode("");
  try{
   await adminApi("step-up/verify",{
    method:"POST",headers:{"X-CSRF-Token":csrf},
    body:JSON.stringify({challenge:proofChallenge,code}),
   });
   setProofPhase("ready");setProofChallenge("");
   setNotice("Passwort und E-Mail-Code bestätigt. Eine einmalige MHC-Aktivierung ist jetzt erlaubt.");
  }catch(e){setNotice(e instanceof Error?e.message:String(e))}
  finally{setBusy(false)}
 }
 // Prepare a distinct session, never edit evidence or move a live session. A
 // previously empty report may have received packets since the last refresh.
 function prepareReplacement(item:MHCReport){
  if(busy||item.status!=="listening"||item.receipts!==0)return;
  setLabel(item.label);setTargets(item.expected_observers.join(","));
  setSecret("");setScopeNames("");setAuthorized(false);setProofPassword("");setProofCode("");
  setProofChallenge("");setProofPhase("password");setPreparedReplacement(true);
  setShowTargetCatalog(true);
  setNotice("Neuen, unabhängigen Ersatztest vorbereiten. Der bisherige Test bleibt unverändert und kann weiter Empfänge erhalten; bei Bedarf ausdrücklich stoppen. Erneute Sicherheitsbestätigung erforderlich.");
  targetControl.current?.focus();
 }
 async function start(e:FormEvent){
  e.preventDefault();
  if(busy||!authorized||proofPhase!=="ready")return;
  setBusy(true);setNotice("");
  const marker=createLocalTestMarker(10);
  const key=secret;
  const publicNames=scopeNames.split(",").map(x=>x.trim()).filter(Boolean);
  setSecret("");setScopeNames("");setAuthorized(false);
  try{
   const result=await adminApi<MHCCreated>("observer/mhc-sessions",{
    method:"POST",headers:{"X-CSRF-Token":csrf},
    body:JSON.stringify({
     label,marker,channel_secret:key,confirm_authorized:true,
     expected_observers:targets.split(",").map(x=>x.trim()).filter(Boolean),
     public_scope_names:publicNames,
    }),
   });
   if(result.marker!==marker||!result.id||result.status!=="listening")throw Error("Ungültige Bestätigung für MHC-Testsitzung.");
   setActive(result);
   setPreparedReplacement(false);setShowTargetCatalog(false);
   setSentSession(null);
   setRadioConfirm(false);
   setProofPhase("password");
   setNotice("Testkanal ist temporär für diese Testkennung aktiviert. Sende die angezeigte Kennung einmalig über deinen eigenen Companion.");
   await refresh();
  }catch(err){setNotice(err instanceof Error?err.message:String(err))}
  finally{setBusy(false)}
 }
 async function stop(id:string){
  if(busy)return;
  setBusy(true);setNotice("");
  try{
   await adminApi("observer/mhc-stop",{method:"POST",headers:{"X-CSRF-Token":csrf},body:JSON.stringify({id})});
   if(active?.id===id){setActive(null);setRadioConfirm(false)}
   setNotice("Testkanal-Abgleich gestoppt. Empfangsbelege bleiben ohne Klartext erhalten.");
   await refresh();
  }catch(e){setNotice(e instanceof Error?e.message:String(e))}
  finally{setBusy(false)}
 }
 return <section className="panel mhc-session-panel" aria-label="Autorisierter Mesh Health Check">
  <h4>Mesh Health Check – automatischer Beobachterabgleich</h4>
  <p className="caption">Nur für einen eigenen, ausdrücklich freigegebenen privaten Testkanal; der allgemeine Public-Kanal sowie all-zero-Schlüssel sind gesperrt. Nach dem Start wird die zufällige MHC-Kennung manuell über den eigenen Companion gesendet. Der Analyzer ordnet ausschließlich bei gültigem Kanal-HMAC und exakter Testkennung tatsächlich empfangene MQTT-Pakete zu. Keine Schlüssel, entschlüsselten Nachrichten oder fremden Inhalte werden gespeichert. Maximal zehn Minuten aktiv, höchstens vier parallele Tests.</p>
  <div className="admin-form mhc-security-form">
   <h5>1. Sicherheitsbestätigung</h5>
   <p className="caption">Vor jeder Testsitzung sind wie bei der MQTT-Konfiguration erneut Admin-Passwort und der E-Mail-Einmalcode erforderlich. Der Nachweis wird nach genau einem Start verbraucht.</p>
   {proofPhase==="password"&&<div className="actions">
    <label>Admin-Passwort<input type="password" aria-label="MHC-Admin-Passwort" autoComplete="new-password" value={proofPassword}
     onChange={e=>setProofPassword(e.target.value)}/></label>
    <button type="button" disabled={busy||!proofPassword} onClick={()=>void requestStepUp()}>Bestätigungscode anfordern</button>
   </div>}
   {proofPhase==="code"&&<div className="actions">
    <label>E-Mail-Einmalcode<input aria-label="MHC-E-Mail-Einmalcode" inputMode="numeric" maxLength={8} pattern="[0-9]{8}" value={proofCode}
     onChange={e=>setProofCode(e.target.value)}/></label>
    <button type="button" disabled={busy||!/^[0-9]{8}$/.test(proofCode)} onClick={()=>void verifyStepUp()}>Einmalcode bestätigen</button>
   </div>}
   {proofPhase==="ready"&&<p role="status">Zusätzliche Sicherheitsbestätigung erteilt. Jetzt den eigenen Testkanal aktivieren.</p>}
  </div>
  <h5>2. Autorisierten Testkanal für zehn Minuten aktivieren</h5>
  {preparedReplacement&&<p className="caption" role="status">Neue Sitzung mit neuer Testkennung vorbereiten. Der bisherige Empfangsnachweis bleibt unverändert; ein aktiver früherer Test läuft bis zum Ablauf oder ausdrücklichen Stoppen weiter.</p>}
  <button ref={targetControl} type="button" aria-expanded={showTargetCatalog} disabled={busy} onClick={()=>setShowTargetCatalog(value=>!value)}>{showTargetCatalog?"Observer-Zielkatalog schließen":"MHC-Ziel-Observer aus Katalog auswählen"}</button>
  {showTargetCatalog&&<ObserverHealthTargets onSelect={ids=>{setTargets(ids.join(","));setShowTargetCatalog(false);setNotice("Ausgewählte Observer in die MHC-Zielgruppe übernommen. Noch kein Test gestartet.");targetControl.current?.focus();}}/>}
  <form className="admin-form mhc-start-form" onSubmit={e=>void start(e)} autoComplete="off">
   <label>Testbezeichnung<input maxLength={120} required value={label} onChange={e=>setLabel(e.target.value)}/></label>
   <label>Ziel-Observer (kommagetrennt)<input required maxLength={2048} value={targets} onChange={e=>setTargets(e.target.value)} placeholder="HE-Observer-1, HE-Observer-2"/></label>
   <label>Öffentliche MeshCore-Regionsnamen (optional, kommagetrennt)<input maxLength={2048} value={scopeNames} onChange={e=>setScopeNames(e.target.value)} placeholder="#HE, #DE"/></label>
   <p className="caption">Nur ausdrücklich freigegebene öffentliche Namen, maximal 64. Groß-/Kleinschreibung ist relevant. Keine privaten Regionsschlüssel, kein automatisches Durchsuchen fremder Kanäle. Der paketabhängige 16-Bit-Abgleich erfolgt nur für authentifizierte Testempfänge; Treffer sind Namenskandidaten, kein Durchleitungsnachweis.</p>
   <label>Geheimnis des eigenen Testkanals (32 Hexzeichen bei üblichen Companion-Kanälen; 64 bei 256-Bit-Sonderkanälen)
    <input type="password" aria-label="Eigenes MHC-Testkanalgeheimnis" autoComplete="off"
     minLength={32} maxLength={64} pattern="(?:[0-9a-fA-F]{32}|[0-9a-fA-F]{64})" required
     value={secret} onChange={e=>setSecret(e.target.value)}/>
   </label>
   <label className="mhc-confirm"><input type="checkbox" checked={authorized} onChange={e=>setAuthorized(e.target.checked)}/>
    Ich verwalte diesen Testkanal, bin zur Prüfung seiner Nachrichten und gegebenenfalls der eingegebenen öffentlichen Regionsnamen berechtigt und starte den Test ausdrücklich.
   </label>
   <button type="submit" className="primary" disabled={busy||proofPhase!=="ready"||!authorized||(secret.length!==32&&secret.length!==64)||!targets.trim()}>Autorisierte MHC-Testsitzung starten</button>
  </form>
  {active&&<div role="status"><p>Aktive, nur für diese Sitzung sichtbare Testkennung: <strong><code>{active.marker}</code></strong></p>
   <p className="caption">Diese Kennung kopieren und in „Lokale Kanäle und manueller Testversand“ als Nachricht auf dem gewählten eigenen Kanal senden. Ein Companion-OK bestätigt noch keine Funkzustellung. Die Kennung wird nach Neuladen der Seite nicht erneut angezeigt.</p>
   <button type="button" onClick={()=>void navigator.clipboard?.writeText(active.marker)}>Kennung kopieren</button>
   {node?.connected&&!demo&&<>
    <div className="admin-form">
     <h5>Eigene Testkennung direkt mit dem lokalen Companion senden</h5>
     <p className="caption">Nur der auf dem Companion wirklich konfigurierte eigene Testkanal ist erlaubt. Die Sender-Aktion erfolgt unabhängig vom Admin-Teststart und ausschließlich nach deiner ausdrücklichen Funkbestätigung. Ohne späteren realen MQTT-Empfang gibt es keinen Erfolgseintrag.</p>
     <button type="button" disabled={devicePending||node.busy} onClick={()=>void readDeviceChannels()}>Kanäle lokal am Companion lesen</button>
     {node.channels.length>0&&<>
      <label>Eigener Testkanal
       <select aria-label="MHC-Kanal für lokalen Versand" value={localChannel} onChange={e=>{setLocalChannel(e.target.value);setRadioConfirm(false);}}>
        <option value="">Kanal auswählen</option>
        {node.channels.filter(c=>c.name).map(c=><option key={c.index} value={c.index}>{c.index}: {c.name}</option>)}
       </select>
      </label>
      <label className="mhc-confirm"><input type="checkbox" checked={radioConfirm} onChange={e=>setRadioConfirm(e.target.checked)}/>
       Ich habe den eigenen Kanal geprüft und bestätige den einmaligen Funkversand dieser MHC-Kennung.
      </label>
      <button type="button" disabled={devicePending||node.busy||!localChannel||!radioConfirm||sentSession===active.id||Date.now()>=Date.parse(active.ends_at)}
       onClick={()=>void sendMarker()}>MHC-Kennung einmalig über meinen Node senden</button>
      {sentSession===active.id&&<p role="status">Die einmalige Sendeaktion ist bereits verbraucht. Für einen weiteren Test eine neue MHC-Testsitzung starten.</p>}
     </>}
    </div>
   </>}
   <button type="button" disabled={busy} onClick={()=>void stop(active.id)}>Aktiven Test stoppen</button>
  </div>}
  {notice&&<p role="status">{notice}</p>}
  {items.length>0&&<><h5>Gespeicherte Empfangsnachweise</h5>
   {historyTruncated&&<p className="caption" role="status">Weitere ältere Testsitzungen vorhanden. Die aktuelle Seite enthält maximal 30 vollständig ausgewertete Testberichte.</p>}
   {historyTruncated&&<button type="button" disabled={busy} onClick={()=>void loadOlder()}>Ältere MHC-Tests laden</button>}
   {historyExpanded&&<button type="button" disabled={busy} onClick={()=>void refresh()}>Zur neuesten MHC-Testübersicht</button>}
   <div className="table-wrap"><table className="mhc-history-table" aria-label="MHC-Testsitzungen"><thead><tr><th>Test</th><th>Zeitraum</th><th>Status</th><th>MQTT-Empfänge</th><th>Zielgruppe</th><th>Observer- und Scope-Belege</th><th>Pfadbelege</th><th>Aktion</th></tr></thead>
   <tbody>{items.map(item=><tr key={item.id}><td data-label="Test"><div>{item.label}</div></td>
    <td data-label="Zeitraum"><div>{new Date(item.starts_at).toLocaleString("de-DE")} – {new Date(item.ends_at).toLocaleString("de-DE")}</div></td>
    <td data-label="Status"><div>{item.status==="listening"?"Testkanal wird geprüft":item.status==="stopped"?"Manuell abgebrochen":item.status==="interrupted"?"Unterbrochen (z. B. Serverneustart)":"Abgeschlossen"}</div></td>
    <td data-label="MQTT-Empfänge"><div>{item.receipts}</div></td>
    <td data-label="Zielgruppe"><div>{(()=>{const score=mhcCoverage(item);return <span>{score.observed}/{score.total} ausgewählte Ziel-Observer
      {score.percent===null?" · noch nicht abschließend bestimmbar":" · "+score.percent+" %"}
      {score.cancelled?" · manuell abgebrochen":score.interrupted?" · Test unterbrochen":score.provisional?" · laufende Messung":""}
    </span>})()}</div></td>
    <td data-label="Empfangsbelege"><div>{item.observers.map(o=><p key={o.observer_id}>{o.observer_id}: {o.status==="observed"
     ?o.receipts+" tatsächliche(r) Empfang/Empfänge"+(o.average_rssi!==undefined?" · RSSI "+o.average_rssi.toFixed(1)+" dBm":"")+(o.average_snr!==undefined?" · SNR "+o.average_snr.toFixed(1)+" dB":"")
     :o.status==="pending"?"Test läuft; noch kein Empfang":o.status==="undetermined"?"Nicht bestimmbar (abgebrochener oder unterbrochener Test)":"kein Empfang im abgeschlossenen Testfenster"}</p>)}<div className="mhc-scope-evidence"><strong>Scope-Belege</strong>{item.scopes?.length?<>
     {item.scopes.map((scope,index)=><p key={index}>{scope.observer_id}: {mhcScopeLabels[scope.state]}{scope.names.length?" · "+scope.names.join(", "):""} · {scope.receipts} Empfang/Empfänge</p>)}
     {item.scopes_truncated&&<p className="caption">Weitere Scope-Gruppen vorhanden; nur 50 angezeigt.</p>}</>:<p>{item.scopes===undefined?"Nicht im Bericht enthalten":"Keine Scope-Empfangsbelege"}</p>}</div></div></td>
    <td data-label="Pfadbelege"><div>{item.paths.length?<>{item.paths.map((e,i)=><p key={i}>{e.path.join(" → ")}: {e.receipts} Empfang/Empfänge von {e.observers} Observern</p>)}{item.paths_truncated&&<p className="caption">Weitere Pfadgruppen vorhanden; nur 50 angezeigt.</p>}</>:"Kein öffentlicher Pfadbeleg"}</div></td>

    <td data-label="Aktion" className="mhc-history-actions"><div><button type="button" onClick={()=>downloadReport(item)}>CSV</button> {item.status==="listening"&&<button type="button" disabled={busy} onClick={()=>void stop(item.id)}>Stoppen</button>} {item.status==="listening"&&item.receipts===0&&<button type="button" disabled={busy} onClick={()=>prepareReplacement(item)} aria-label="Ersatztest mit neuer Zielgruppe vorbereiten">Ersatztest vorbereiten</button>}</div></td>
   </tr>)}</tbody></table></div>
   <p className="caption">Nur der Empfang am jeweiligen Observer ist nachgewiesen. Keine automatische Bestätigung einer konkreten Funkstrecke, eines Absenders oder einer erfolgreichen Zustellung.</p>
  </>}
 </section>;
}
