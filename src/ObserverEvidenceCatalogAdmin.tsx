import {useEffect,useRef,useState} from "react";
import {adminApi} from "./adminApi";
import {evidenceLabels,loadEvidenceCatalog,parseEvidenceRows,validateEvidenceCatalog,type EvidenceCatalog,type EvidenceKind} from "./observerEvidenceCatalog";

/** One shared admin-controlled catalog, not separate data silos. Step-up
 * remains one-time on the server even if a different form has used it. */
export function ObserverEvidenceCatalogAdmin({csrf}:{csrf:string}){
 const [kind,setKind]=useState<EvidenceKind>("scope"),[open,setOpen]=useState(false);
 const [catalog,setCatalog]=useState<EvidenceCatalog|null>(null),[raw,setRaw]=useState("");
 const [days,setDays]=useState(7),[authorized,setAuthorized]=useState(false),[remove,setRemove]=useState(false);
 const [password,setPassword]=useState(""),[code,setCode]=useState(""),[challenge,setChallenge]=useState("");
 const [phase,setPhase]=useState<"password"|"code"|"ready">("password");
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const request=useRef(0);
 useEffect(()=>()=>{request.current++},[]);
 function resetProof(){setPhase("password");setPassword("");setCode("");setChallenge("");}
 function reset(){request.current++;setCatalog(null);setRaw("");setAuthorized(false);setRemove(false);resetProof();setBusy(false);setNotice("");}
 async function refresh(edit=false){
  if(busy)return;
  const n=++request.current;setBusy(true);setNotice("");setCatalog(null);setRaw("");setAuthorized(false);setRemove(false);resetProof();
  try{
   const result=await loadEvidenceCatalog(kind);
   if(n!==request.current)return;
   setCatalog(result);
   if(edit&&result.rows.length)setRaw(JSON.stringify(result.rows,null,2));
   setNotice(result.rows.length?"Freigegebener Katalog geladen.":"Kein aktiver Katalog mit freigegebenen Datensätzen.");
  }catch(e){if(n===request.current)setNotice(e instanceof Error?e.message:"Katalog nicht verfügbar.");}
  finally{if(n===request.current)setBusy(false);}
 }
 function pendingRows(){return remove?[]:parseEvidenceRows(kind,raw);}
 async function requestProof(){
  if(!catalog||!authorized||busy||!password)return;
  try{pendingRows();}catch(e){setNotice(e instanceof Error?e.message:"Ungültige Daten.");return;}
  const n=++request.current,p=password;setPassword("");setBusy(true);setNotice("");
  try{
   const response=await adminApi<{challenge:string}>("step-up/request",{method:"POST",headers:{"X-CSRF-Token":csrf},body:JSON.stringify({password:p})});
   if(!/^[a-f0-9]{64}$/i.test(response.challenge))throw Error("Ungültige Sicherheitsbestätigung.");
   if(n===request.current){setChallenge(response.challenge);setPhase("code");setNotice("E-Mail-Code angefordert.");}
  }catch(e){if(n===request.current)setNotice(e instanceof Error?e.message:"Bestätigung fehlgeschlagen.");}
  finally{if(n===request.current)setBusy(false);}
 }
 async function verify(){
  if(busy||phase!=="code"||!/^\d{8}$/.test(code))return;
  const n=++request.current,c=code;setCode("");setBusy(true);
  try{
   await adminApi("step-up/verify",{method:"POST",headers:{"X-CSRF-Token":csrf},body:JSON.stringify({challenge,code:c})});
   if(n===request.current){setPhase("ready");setChallenge("");setNotice("Einmalige Sicherheitsbestätigung erteilt.");}
  }catch(e){if(n===request.current)setNotice(e instanceof Error?e.message:"Bestätigung fehlgeschlagen.");}
  finally{if(n===request.current)setBusy(false);}
 }
 async function save(){
  if(!catalog||!authorized||phase!=="ready"||busy)return;
  let rows:unknown[];
  try{rows=pendingRows();}catch(e){setNotice(e instanceof Error?e.message:"Ungültige Daten.");return;}
  const n=++request.current;setBusy(true);setNotice("");setAuthorized(false);resetProof();
  try{
   const result=validateEvidenceCatalog(kind,await adminApi<unknown>("observer/evidence-catalog?kind="+kind,{method:"PUT",headers:{"X-CSRF-Token":csrf},body:JSON.stringify({revision:catalog.revision,confirm_authorized:true,days,rows})}));
   if(n!==request.current)return;
   setRaw("");setRemove(false);setCatalog(null);
   setNotice(rows.length?"Katalog verschlüsselt gespeichert. Laden oder in der jeweiligen Analyse verwenden.":"Katalog gelöscht.");
   if(rows.length&&!result.revision)throw Error("Serverbestätigung unvollständig.");
  }catch(e){if(n===request.current){setCatalog(null);setNotice((e instanceof Error?e.message:"Speichern fehlgeschlagen.")+" Katalogstatus erneut laden und freigeben.");}}
  finally{if(n===request.current)setBusy(false);}
 }
 return <section className="panel" aria-label="Zentraler freigegebener Analysedatenkatalog">
  <h4>Freigegebene Analysedaten</h4>
  <p className="caption">Ein gemeinsamer geschützter Katalog für CoreScope-Sollwerte, RF-/TX-Messungen und die geografische MHC-Zielauswahl. Nur Betreiberfreigaben und eigene, tatsächlich verifizierte Daten bereitstellen. Keine Funkaktion, keine automatische MQTT-Erhebung. Speicherung verschlüsselt mit dem vorhandenen serverseitigen Konfigurationsschlüssel.</p>
  <button type="button" aria-expanded={open} onClick={()=>{if(open)reset();setOpen(!open);}}>{open?"Katalogverwaltung schließen":"Katalogverwaltung öffnen"}</button>
  {open&&<>
   <label>Katalog<select aria-label="Analysedaten-Katalogtyp" value={kind} disabled={busy} onChange={e=>{reset();setKind(e.target.value as EvidenceKind);}}>{(["scope","rf","geo"] as const).map(k=><option key={k} value={k}>{evidenceLabels[k]}</option>)}</select></label>
   <div className="actions"><button type="button" disabled={busy} onClick={()=>void refresh()}>Katalogstatus laden</button>
    <button type="button" disabled={busy} onClick={()=>void refresh(true)}>Freigegebene Daten zur Bearbeitung laden</button></div>
   {catalog&&<>
    <p>{catalog.rows.length} aktuell freigegebene Datensätze{catalog.expires_at?" · gültig bis "+new Date(catalog.expires_at).toLocaleString("de-DE"):" · kein aktiver Katalog"}.</p>
    <label><input type="checkbox" checked={remove} disabled={busy} onChange={e=>{setRemove(e.target.checked);setAuthorized(false);resetProof();}}/> Gesamten zentralen Katalog löschen</label>
    {!remove&&<>
     <label>Autorisierte Katalogdaten (JSON)<textarea value={raw} maxLength={100000} rows={6} disabled={busy} autoComplete="off" onChange={e=>{setRaw(e.target.value);setAuthorized(false);resetProof();}}/></label>
     <p className="caption">{kind==="scope"?"repeater_id (64-stellige Node-Pseudonymkennung), source, declared_at (UTC), scope_codes, wildcard und observation_ids ([] für automatische Kandidatensuche). Maximal 20 Repeater.":kind==="rf"?"observer_id, source, start und end (UTC), frequency_mhz, bandwidth_khz, sf, cr, optional tatsächlich gemessene tx_airtime_ms. Maximal 200.":"observer_id, lat, lon, source und verified_on (JJJJ-MM-TT). Maximal 200."} Ausschließlich bereits freigegebene Observer-Kennungen bzw. signaturverifizierte Repeater verwenden. Keine Zugangsdaten oder privaten Inhalte im Feld source.</p>
     <label>Speicherdauer<select value={days} disabled={busy} onChange={e=>{setDays(Number(e.target.value));setAuthorized(false);resetProof();}}>{[1,7,30].map(d=><option key={d} value={d}>{d} Tage</option>)}</select></label>
    </>}
    <label><input type="checkbox" checked={authorized} disabled={busy} onChange={e=>{setAuthorized(e.target.checked);resetProof();}}/>{remove?"Ich bestätige die vollständige Löschung dieses zentralen Katalogs.":"Ich habe Quelle, Kennungen, Daten und die ausdrückliche Berechtigung zur zentralen Speicherung geprüft. Bestehende Katalogdaten werden vollständig ersetzt."}</label>
    {authorized&&phase==="password"&&<><label>Admin-Passwort<input type="password" autoComplete="current-password" value={password} disabled={busy} onChange={e=>setPassword(e.target.value)}/></label>
     <button type="button" disabled={busy||!password||(!remove&&!raw.trim())} onClick={()=>void requestProof()}>Katalog-Einmalcode anfordern</button></>}
    {authorized&&phase==="code"&&<><label>E-Mail-Einmalcode<input inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={code} disabled={busy} onChange={e=>setCode(e.target.value)}/></label><button type="button" disabled={busy||!/^\d{8}$/.test(code)} onClick={()=>void verify()}>Katalog-Einmalcode bestätigen</button></>}
    {phase==="ready"&&<button type="button" className="primary" disabled={busy||!authorized} onClick={()=>void save()}>{remove?"Katalog endgültig löschen":"Katalog verschlüsselt ersetzen"}</button>}
   </>}
   {notice&&<p role="status">{notice}</p>}
  </>}
 </section>;
}
