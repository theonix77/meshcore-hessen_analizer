import {useEffect,useState,type FormEvent} from "react";
import {adminApi,isStaleAdminRequest} from "./adminApi";

type Status={enabled:boolean;observer_ready:boolean;region:string;observer_id:string;source_id:string;lease_active:boolean;last_seen:string|null};
export function GatewayAdmin({csrf,confirmed,busy,onConsumed,policyRevision}:{csrf:string;confirmed:boolean;busy:boolean;onConsumed:()=>void;policyRevision:string}){
 const [status,setStatus]=useState<Status|null>(null);
 const [region,setRegion]=useState("");
 const [observer,setObserver]=useState("");
 const [token,setToken]=useState("");
 const [pending,setPending]=useState(false);
 const [notice,setNotice]=useState("");
 async function refresh(signal?:AbortSignal){
  try{
   const data=await adminApi<Status>("config/gateway",{signal});
   if(typeof data.enabled!=="boolean") throw Error("Gateway-Status nicht verfügbar.");
   setStatus(data);setRegion(data.region);setObserver(data.observer_id);
  }catch(e){if(!signal?.aborted&&!isStaleAdminRequest(e))setNotice("Gateway-Status nicht verfügbar.");}
 }
 useEffect(()=>{const controller=new AbortController();void refresh(controller.signal);return()=>controller.abort();},[policyRevision]);
 async function save(e:FormEvent,enabled:boolean){
  e.preventDefault();setPending(true);setNotice("");
  try{
   const data=await adminApi<Status>("config/gateway",{method:"PUT",headers:{"X-CSRF-Token":csrf},body:JSON.stringify({enabled,region,observer_id:observer,token:enabled?token:""})});
   setStatus(data);setNotice(enabled?"Gateway-Freigabe gespeichert.":"Gateway-Freigabe widerrufen.");
  }catch(e){if(!isStaleAdminRequest(e))setNotice(e instanceof Error?e.message:"Gateway-Änderung fehlgeschlagen.");}
  finally{setToken("");onConsumed();setPending(false);}
 }
 return <section className="admin-section" aria-label="Raspberry-Pi-Gateway"><h3>Raspberry-Pi-Gateway</h3>
  <p>Separater, empfangender HTTPS-Datenweg. Keine Fernsteuerung und keine automatische Hardware-Aktivierung.</p>
  {status&&<p>Freigabe: {status.enabled?"Aktiv":"Deaktiviert"} · Sitzung: {status.lease_active?"Verbunden":"Nicht verbunden"}{status.last_seen&&<> · Letzter Kontakt: {new Date(status.last_seen).toLocaleString("de-DE")}</>}{status.source_id&&<> · Quelle: {status.source_id}</>}</p>}
  <button type="button" disabled={pending||busy} onClick={()=>void refresh()}>Gateway-Status aktualisieren</button>
  {!confirmed&&<p>Für Freigabe und Widerruf ist die obige Passwort- und E-Mail-Bestätigung erforderlich.</p>}
  {confirmed&&status&&<><form className="admin-form" onSubmit={e=>void save(e,true)}>
   <label>Gateway-Region<input required maxLength={32} pattern="[A-Za-z0-9_.:\\-]+" value={region} onChange={e=>setRegion(e.target.value)}/></label>
   <label>Gateway-Observer-Kennung<input required maxLength={128} pattern="[A-Za-z0-9_.:\\-]+" value={observer} onChange={e=>setObserver(e.target.value)}/></label>
   <label>Neues Gateway-Token (64 Hexzeichen)<input required type="password" autoComplete="new-password" pattern="[0-9a-f]{64}" value={token} onChange={e=>setToken(e.target.value)}/></label>
   <button className="primary" disabled={pending||busy||!status.observer_ready}>Gateway freigeben</button>
  </form>{status.enabled&&<form onSubmit={e=>void save(e,false)}><button type="submit" disabled={pending||busy}>Gateway widerrufen</button></form>}</>}
  {notice&&<p role="status">{notice}</p>}
 </section>;
}
