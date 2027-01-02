import {authenticatePasskey,registerPasskey,type PasskeyLogin,type PasskeyRegistration,type PasskeyCatalog} from "./passkeys";
import {GatewayAdmin} from "./GatewayAdmin";
import {fetchObserverReplayHistory} from "./observerReplayHistory";
import { PacketHistoryReplay, observerReplayEntries, appendPausedObserverEntry, type PausedObserverReplay } from "./PacketHistoryReplay";
import {compareDecimalReceiptIds} from "./decimalReceiptId";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ObserverLiveStream, type ObserverLiveMessage } from "./ObserverLiveStream";
import { ObserverSummary } from "./ObserverSummary";
import {ObserverEvidenceCatalogAdmin} from "./ObserverEvidenceCatalogAdmin";
import { ProtectedCentralSearch } from "./ProtectedCentralSearch";
import { ObserverReceiptPanel } from "./ObserverReceiptPanel";
import { ObserverHealthChecks } from "./ObserverHealthChecks";
import type {NodeClient} from "./node";
import type {SelectedHealthObservation} from "./ObserverHealthChecks";
import type { LocalTraceCandidate } from "./ObserverHealthChecks";
import { ObserverNetworkExplorer } from "./ObserverNetworkExplorer";
import { ADMIN_SESSION_ENDED, adminApi as api, acceptAdminSession, beginAdminLogin,
  endAdminSession, isStaleAdminRequest } from "./adminApi";

type Audit = { type: string; at: string };
type SecurityAlert = { at: string; status: "sent" | "failed" | "no_recipient" | "pending" };
type Account = { email: string; role: string; active: boolean };
type Invitation = { email: string; expires: string };
type BackupFile = { name:string; bytes:number; modified:string; format:string; integrity:string; created_at?:string; schema_version?:number };
type BackupCatalog = { status:string; backups:BackupFile[] };
type Config = {
  smtp_configured: boolean;
  smtp_tls_mode: string;
  otp_enabled: boolean;
  mqtt_enabled: boolean;
  mqtt_broker_configured: boolean;
  mqtt_tls_configured: boolean;
  observer_enabled: boolean;
  observer_identity_configured: boolean;
  broker_url: string; client_id: string; observer_id: string; topic_filter: string; observer_retention_days:number;
  username_configured: boolean; password_configured: boolean;
  managed_via: "admin_gui_2fa";
  runtime: { state:string; connected:boolean; last_error?:string; received:number; rf_status_received?:number; rf_status_error?:string; scope_reports_received?:number; scope_reports_error?:string; updated_at:string };
};
type System = { status: string; database: string; uptime_seconds: number; recorded_starts: number };
type Metrics = { active_sessions: number; audit_events: number; service_starts: number; pending_login_codes: number; schema_version: number };
type SessionRow = { current: boolean; created: string; seen: string; expires: string };
type ObserverObservation = { id:string; observer_id:string; source_id:string; region:string; received_at:string; reported_at?:string;
  packet_fingerprint:string; packet_version?:number; packet_type?:number; route_type?:number; transport_code1?:string;transport_code2?:string;scope_state:string;hash_size?:number; hop_count?:number; trace_tag?:number;path_hashes?:string[];advert_node_id?:string;advert_role?:number;rssi?:number; snr?:number; raw_bytes:number; seen_by:number };
type ObserverSeriesPoint = { bucket:string; packets:number; observers:number; average_rssi?:number; average_snr?:number };
export function AdminPanel({localTraces=[],node,demo=false,onChooseObservedRepeater}:{localTraces?:LocalTraceCandidate[];node?:NodeClient;demo?:boolean;onChooseObservedRepeater?:(key:string)=>void}) {
  const [phase, setPhase] = useState<"login" | "code" | "passkey" | "session" | "activation">("login");
  const [pendingPasskey,setPendingPasskey]=useState<PasskeyLogin>();
  const [passkeyCatalog,setPasskeyCatalog]=useState<PasskeyCatalog>();
  const [passkeyLabel,setPasskeyLabel]=useState("");
  const [passkeyRegistration,setPasskeyRegistration]=useState<PasskeyRegistration>();
  const [passkeyNotice,setPasskeyNotice]=useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [challenge, setChallenge] = useState("");
  const [code, setCode] = useState("");
  const [csrf, setCsrf] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [system, setSystem] = useState<System>();
  const [metrics, setMetrics] = useState<Metrics>();
  const [audit, setAudit] = useState<Audit[]>([]);
  const [securityAlerts, setSecurityAlerts] = useState<SecurityAlert[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [config, setConfig] = useState<Config>();
  const [smtpStatus, setSmtpStatus] = useState("");
  const [integrationDraft,setIntegrationDraft] = useState({mqtt_enabled:false,observer_enabled:false,observer_gateway_only:false,broker_url:"",client_id:"",observer_id:"",topic_filter:"",observer_retention_days:30,tls_ca_pem:"",keep_tls_ca:false,username:"",password:"",clear_credentials:false});
  const [integrationNotice,setIntegrationNotice] = useState("");
  const [observerObservations,setObserverObservations] = useState<ObserverObservation[]>([]);
  const [observerSeries,setObserverSeries] = useState<ObserverSeriesPoint[]>([]);
  const [observerFilters,setObserverFilters] = useState({hours:"24",observer:"",source:"",region:"",packet_type:"",route_type:"",scope_state:"",transport_code1:"",search:"",min_observers:""});
  const observerQueryKey=JSON.stringify(observerFilters);
  const latestObserverQuery=useRef(observerQueryKey);
  latestObserverQuery.current=observerQueryKey;
  const [observerNotice,setObserverNotice] = useState("");
  const [observerLivePaused,setObserverLivePaused] = useState(false);
  const [observerPauseReplay,setObserverPauseReplay]=useState<PausedObserverReplay>({entries:[],truncated:false});
  const [observerHasMore,setObserverHasMore] = useState(false);
  const [observerNextCursor,setObserverNextCursor] = useState("");
  const [selectedReceiptId,setSelectedReceiptId] = useState<string|null>(null);
  const [selectedHealthObservation,setSelectedHealthObservation]=useState<SelectedHealthObservation|null>(null);
  const onStreamObservation = useCallback((event:ObserverLiveMessage,whilePaused=false) => {
    if (event.kind!=="observation" || typeof event.id!=="string" || !/^[1-9][0-9]*$/.test(event.id) ||
        !event.observer_id || !event.received_at || !event.packet_fingerprint) return;
    const filterSearch=observerFilters.search.trim().toLowerCase();
    if(observerFilters.observer&&event.observer_id!==observerFilters.observer)return;
    if(observerFilters.source&&(event.source_id||"")!==observerFilters.source.toLowerCase())return;
    if(observerFilters.region&&(event.region||"")!==observerFilters.region)return;
    if(observerFilters.packet_type&&String(event.packet_type??"")!==observerFilters.packet_type)return;
    if(observerFilters.route_type&&String(event.route_type??"")!==observerFilters.route_type)return;
    if(observerFilters.scope_state&&(event.scope_state||"unscoped")!==observerFilters.scope_state)return;
    if(observerFilters.transport_code1&&(event.transport_code1||"")!==observerFilters.transport_code1.toLowerCase())return;
    // A live event omits signed names and full node/paket fingerprints. Do not mix approximate hits into the server-filtered history.
    if(filterSearch||observerFilters.min_observers)return;
    const record:ObserverObservation = {
      id:event.id, observer_id:event.observer_id, source_id:event.source_id||"", region:event.region||"",
      received_at:event.received_at, packet_fingerprint:event.packet_fingerprint,
      packet_type:event.packet_type, route_type:event.route_type,
      transport_code1:event.transport_code1,transport_code2:event.transport_code2,scope_state:event.scope_state||"unscoped",
      packet_version:event.packet_version,hash_size:event.hash_size,hop_count:event.hop_count,trace_tag:event.trace_tag,path_hashes:event.path_hashes,
      rssi:event.rssi, snr:event.snr, raw_bytes:event.raw_bytes??0, seen_by:1,
    };
    if(whilePaused){
      const [entry]=observerReplayEntries([record]);
      if(entry)setObserverPauseReplay(buffer=>appendPausedObserverEntry(buffer,entry));
      return;
    }
    setObserverObservations(items => {
      if(items.some(existing => existing.id===record.id)) return items;
      return [record,...items].sort((a,b)=>compareDecimalReceiptIds(b.id,a.id)).slice(0,200);
    });
  }, [observerFilters]);
  const [backupCatalog,setBackupCatalog] = useState<BackupCatalog>();
  const [backupError,setBackupError] = useState("");
  const [backupNotice,setBackupNotice] = useState("");
  const [checksumResults,setChecksumResults] = useState<Record<string,string>>({});
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [stepUpPhase, setStepUpPhase] = useState<"password" | "code" | "confirmed">("password");
  const [stepUpPassword, setStepUpPassword] = useState("");
  const [stepUpChallenge, setStepUpChallenge] = useState("");
  const [stepUpCode, setStepUpCode] = useState("");
  const [sessionNotice, setSessionNotice] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [repeatPassword, setRepeatPassword] = useState("");
  const [accountNotice, setAccountNotice] = useState("");
  const [profileEmail, setProfileEmail] = useState("");
  const [profileRole, setProfileRole] = useState<"admin"|"auditor">("admin");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [emailChangePhase, setEmailChangePhase] = useState<"idle" | "code">("idle");
  const [emailChangeChallenge, setEmailChangeChallenge] = useState("");
  const [emailChangeCode, setEmailChangeCode] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [inviteNotice, setInviteNotice] = useState("");
  const [activationId, setActivationId] = useState("");
  const [activationCode, setActivationCode] = useState("");
  const [activationPassword, setActivationPassword] = useState("");
  const [activationRepeat, setActivationRepeat] = useState("");
  const [active, setActive] = useState<"status" | "integrations" | "security" | "accounts" | "smtp" | "sessions" | "backups" | "passkeys">("status");
  const [observerView,setObserverView]=useState<"all"|"config"|"packets"|"statistics"|"network"|"health"|"catalog"|"search">("all");
  const showObserver=(view:typeof observerView)=>observerView==="all"||observerView===view;
  const observerWorkspaces=[["config","MQTT-Konfiguration"],["packets","MeshCore Beacon · Empfang"],["statistics","CoreScope · RF & Scope"],["network","liteScope · Nodes & Routing"],["health","Mesh Health Check"],["catalog","Standort- und Messkatalog"],["search","Zentrale Suche"]] as const;
  function chooseObserverView(view:typeof observerView){setSelectedReceiptId(null);setObserverView(view);setActive("integrations");}
  // Paused metadata are browser-memory only; never carry them into another filter, view or session.
  useEffect(()=>{setObserverPauseReplay({entries:[],truncated:false});},[observerFilters,active,phase,profileRole,observerView]);
  useEffect(()=>{if(active!=="integrations"||phase!=="session"||profileRole!=="admin"||(observerView!=="all"&&observerView!=="packets"))setObserverLivePaused(false);},[active,phase,profileRole,observerView]);
  useEffect(() => {
    const expired = (event:Event) => {
      setPhase("login");
      setPendingPasskey(undefined);setPasskeyCatalog(undefined);setPasskeyRegistration(undefined);setPasskeyLabel("");setPasskeyNotice("");
      setActive("status");
      setCsrf("");
      setProfileEmail(""); setEmail("");
      setProfileRole("auditor");
      setPassword(""); setCode(""); setChallenge("");
      setStepUpPassword(""); setStepUpCode(""); setStepUpChallenge("");
      setNewPassword(""); setRepeatPassword("");
      setNewAdminEmail(""); setEmailChangeCode(""); setEmailChangeChallenge("");
      setActivationId(""); setActivationCode(""); setActivationPassword(""); setActivationRepeat("");
      setInviteEmail(""); setInviteNotice(""); setAccountNotice("");
      setBackupNotice(""); setBackupError(""); setChecksumResults({}); setConfig(undefined);
      setSmtpStatus(""); setSessionNotice("");
      setStepUpPhase("password");
      setSystem(undefined); setMetrics(undefined); setAudit([]);
      setSecurityAlerts([]); setAccounts([]); setInvitations([]);
      setObserverObservations([]); setObserverSeries([]); setObserverNotice("");
      setObserverPauseReplay({entries:[],truncated:false});setObserverLivePaused(false);
      setSelectedReceiptId(null);setSelectedHealthObservation(null);setObserverView("all");
      setSessions([]); setBackupCatalog(undefined);
      setError((event as CustomEvent<"expired"|"logout">).detail==="expired"
        ? "Administratorsitzung abgelaufen oder widerrufen. Bitte erneut anmelden." : "");
    };
    window.addEventListener(ADMIN_SESSION_ENDED, expired);
    return () => window.removeEventListener(ADMIN_SESSION_ENDED, expired);
  }, []);
  function reportError(e:unknown) {
    if (!isStaleAdminRequest(e)) setError(e instanceof Error?e.message:String(e));
  }
  function reportBackupError(e:unknown) {
    if (!isStaleAdminRequest(e)) setBackupError(e instanceof Error?e.message:String(e));
  }
  useEffect(() => {
    let cancelled = false;
    void api<{ status: string; csrf: string; role?: "admin"|"auditor" }>("session")
      .then((session) => { if (!cancelled && session.csrf) { acceptAdminSession(); if(session.role) setProfileRole(session.role); setCsrf(session.csrf); setPhase("session"); } })
      .catch(() => { /* No authenticated session: show login without exposing details. */ });
    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    if (phase !== "session") return;
    void api<System>("system").then(setSystem).catch(reportError);
    void api<Metrics>("metrics").then(setMetrics).catch(reportError);
    void api<{email:string;role:"admin"|"auditor"}>("profile").then(x => {
      setProfileEmail(x.email);
      if (x.role === "auditor" || x.role === "admin") setProfileRole(x.role);
    }).catch(reportError);
    void api<{ events: Audit[] }>("audit").then((x) => setAudit(x.events)).catch(reportError);
    void api<{ alerts: SecurityAlert[] }>("security-alerts").then((x) => setSecurityAlerts(x.alerts)).catch(reportError);
    // The backend validates roles for every request; this is only a UI filter.

    void api<Config>("config").then(x=>{setConfig(x);setIntegrationDraft(v=>({...v,mqtt_enabled:x.mqtt_enabled,observer_enabled:x.observer_enabled,observer_gateway_only:x.observer_enabled&&!x.mqtt_enabled,broker_url:x.broker_url||"",client_id:x.client_id||"",observer_id:x.observer_id||"",topic_filter:x.topic_filter||"",observer_retention_days:x.observer_retention_days||30,keep_tls_ca:x.mqtt_tls_configured}));}).catch(reportError);
  }, [phase]);
  useEffect(() => {
    if (phase!=="session" || profileRole!=="admin") return;
    void api<{accounts:Account[]}>("accounts").then(x=>setAccounts(x.accounts)).catch(reportError);
    void api<{invitations:Invitation[]}>("invitations").then(x=>setInvitations(x.invitations)).catch(reportError);
  },[phase,profileRole]);
  useEffect(()=>{
    if(phase!=="session" || active!=="integrations" || profileRole!=="admin" || observerLivePaused || (observerView!=="all"&&observerView!=="packets")) return;
    let cancelled=false;
    const query=new URLSearchParams(Object.entries(observerFilters).filter(([,value])=>value));
    query.set("limit","100");
    const load=()=>void api<{observations:ObserverObservation[];series:ObserverSeriesPoint[];retention_days:number;has_more:boolean;next_cursor:string}>("observer/observations?"+query)
      .then(x=>{if(cancelled)return;
        if(!Array.isArray(x?.observations)||!Array.isArray(x.series)||typeof x.has_more!=="boolean"||
          (x.has_more&&!/^[1-9][0-9]*$/.test(x.next_cursor))||
          !x.observations.every(row=>row&&typeof row.id==="string"&&/^[1-9][0-9]*$/.test(row.id)&&typeof row.observer_id==="string"&&typeof row.received_at==="string")||
          !x.series.every(row=>row&&typeof row.bucket==="string"&&Number.isFinite(row.packets)))
          throw Error("Unvollständige Observer-Empfangshistorie vom Backend.");
        setObserverObservations(x.observations);setObserverSeries(x.series);
        setObserverHasMore(x.has_more);setObserverNextCursor(x.next_cursor||"");
        setObserverNotice(`Aufbewahrung ${x.retention_days} Tage · serverseitig gefiltert und seitenweise geladen · automatisch aktualisiert`);
      }).catch(e=>{if(cancelled)return;setObserverObservations([]);setObserverSeries([]);
        setObserverHasMore(false);setObserverNextCursor("");setObserverNotice(e instanceof Error?e.message:String(e));
      });
    load();
    const interval=window.setInterval(load,10_000);
    return()=>{cancelled=true;window.clearInterval(interval);};
  },[phase,active,profileRole,observerFilters,observerLivePaused,observerView]);
  async function loadOlderObserverRows(){
    if(!observerHasMore||!observerNextCursor)return;
    const requestKey=observerQueryKey;
    const query=new URLSearchParams(Object.entries(observerFilters).filter(([,value])=>value));
    query.set("limit","100");query.set("before",String(observerNextCursor));
    try{const x=await api<{observations:ObserverObservation[];has_more:boolean;next_cursor:string}>("observer/observations?"+query);
      if(latestObserverQuery.current!==requestKey)return;
      if(!Array.isArray(x?.observations)||typeof x.has_more!=="boolean"||(x.has_more&&!/^[1-9][0-9]*$/.test(x.next_cursor))||!x.observations.every(row=>row&&typeof row.id==="string"&&/^[1-9][0-9]*$/.test(row.id)))throw Error("Unvollständige Observer-Historienseite vom Backend.");
      setObserverObservations(current=>[...current,...x.observations.filter(row=>!current.some(old=>old.id===row.id))]);setObserverHasMore(x.has_more);setObserverNextCursor(x.next_cursor||"");
    }catch(e){reportError(e)}
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      if (phase === "login") {
        beginAdminLogin();
        const result = await api<{ challenge: string }>("login", {
          method: "POST", body: JSON.stringify({ email, password }),
        });
        setPassword(""); setAccountNotice("");
        setChallenge(result.challenge);
        setPhase("code");
      } else {
        const result = await api<{ csrf: string; role?: "admin"|"auditor";status?:string } | PasskeyLogin>("verify", {
          method: "POST", body: JSON.stringify({ challenge, code }),
        });
        if(result.status==="passkey_required"&&"ceremony" in result){setPendingPasskey(result);setCode("");setChallenge("");setPhase("passkey");return;}
        if(!("csrf" in result)||!result.csrf)throw Error("Anmeldung nicht bestätigt.");
        acceptAdminSession(); if(result.role) setProfileRole(result.role); setCsrf(result.csrf); setCode(""); setPhase("session");
      }
    } catch (error) {
      reportError(error);
    } finally { setBusy(false); }
  }
  async function finishPasskeyLogin(){
    if(!pendingPasskey)return;
    setBusy(true);setError("");
    try{
      const payload=await authenticatePasskey(pendingPasskey);
      const result=await api<{status:string;csrf:string;role:"admin"|"auditor"}>("passkeys/login",{method:"POST",body:JSON.stringify(payload)});
      if(result.status!=="authenticated"||!result.csrf)throw Error("Anmeldung nicht bestätigt.");
      acceptAdminSession();setPendingPasskey(undefined);setProfileRole(result.role);setCsrf(result.csrf);setPhase("session");
    }catch(error){reportError(error);setPendingPasskey(undefined);setPhase("login");}
    finally{setBusy(false);}
  }
  async function refreshPasskeys(){
    setPasskeyNotice("");setError("");
    try{setPasskeyCatalog(await api<PasskeyCatalog>("passkeys"));}catch(error){reportError(error);}
  }
  async function startPasskeyRegistration(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setError("");
    try{
      const result=await api<PasskeyRegistration>("passkeys/register/begin",{method:"POST",headers:{"X-CSRF-Token":csrf},body:JSON.stringify({label:passkeyLabel})});
      setPasskeyRegistration(result);setStepUpPhase("password");
    }catch(error){reportError(error);}
    finally{setBusy(false);}
  }
  async function finishPasskeyRegistration(){
    if(!passkeyRegistration)return;
    setBusy(true);setError("");
    try{
      const payload=await registerPasskey(passkeyRegistration);
      await api("passkeys/register/finish",{method:"POST",headers:{"X-CSRF-Token":csrf},body:JSON.stringify(payload)});
      endAdminSession("logout");setAccountNotice("Passkey gespeichert. Bitte erneut mit Passwort, E-Mail-Code und Passkey anmelden.");
    }catch(error){reportError(error);}
    finally{setPasskeyRegistration(undefined);setStepUpPhase("password");setBusy(false);}
  }
  async function revokePasskey(id:string){
    setBusy(true);setError("");
    try{
      await api("passkeys/revoke",{method:"POST",headers:{"X-CSRF-Token":csrf},body:JSON.stringify({id})});
      endAdminSession("logout");setAccountNotice("Passkey widerrufen. Bitte erneut anmelden.");
    }catch(error){reportError(error);}
    finally{setStepUpPhase("password");setBusy(false);}
  }
  async function refreshBackupCatalog() {
    setBackupError("");
    try {
      const result=await api<BackupCatalog>("backups");
      setBackupCatalog(result);
    }catch(e){reportBackupError(e);}
  }
  async function verifyPrivateBackup(item: BackupFile) {
    setBusy(true);setBackupError("");
    try {
      const result=await api<{verified:boolean;message:string}>("backups/verify",{
        method:"POST",headers:{"X-CSRF-Token":csrf},
        body:JSON.stringify({name:item.name})
      });
      setChecksumResults(old=>({...old,[item.name]:result.message}));
    }catch(e){reportBackupError(e);}
    finally{setBusy(false);}
  }
  async function downloadPrivateBackup(item: BackupFile) {
    setBusy(true);setError("");setBackupNotice("");
    try{
      const bytes=await api<Blob>("backups/download",{
        method:"POST",headers:{"X-CSRF-Token":csrf},
        body:JSON.stringify({name:item.name})
      },"blob");
      const url=URL.createObjectURL(bytes);
      const link=document.createElement("a");link.href=url;link.download=item.name;link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      setStepUpPhase("password");
      setBackupNotice("Datei wurde zum Download übergeben. Prüfe ihre Integrität vor jeder Wiederherstellung.");
    }catch(e){reportBackupError(e);}
    finally{setBusy(false);}
  }
  async function smtpTest() {
    setBusy(true); setError(""); setSmtpStatus("");
    try {
      await api("smtp-test", { method: "POST", headers: { "X-CSRF-Token": csrf }, body: "{}" });
      setSmtpStatus("SMTP-Test wurde angenommen. Bitte die Admin-Mailbox auf tatsächlichen Eingang prüfen.");
    } catch (error) {
      reportError(error);
    } finally { setBusy(false); }
  }
  async function saveIntegrations(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setError("");setIntegrationNotice("");
    try{const next=await api<Config>("config/integrations",{method:"PUT",headers:{"X-CSRF-Token":csrf},body:JSON.stringify(integrationDraft)});setConfig(next);setIntegrationDraft(v=>({...v,username:"",password:"",tls_ca_pem:"",keep_tls_ca:next.mqtt_tls_configured,clear_credentials:false}));setStepUpPhase("password");setIntegrationNotice("Konfiguration wurde verschlüsselt gespeichert und protokolliert. MQTT benötigt gültiges TLS-Vertrauen; die separate HTTPS-Gateway-Freigabe bleibt ausdrücklich erforderlich.");}
    catch(e){reportError(e);}finally{setBusy(false);}
  }
  async function refreshSessions() {
    setError("");
    try {
      const result = await api<{ sessions: SessionRow[] }>("sessions");
      setSessions(result.sessions);
    } catch (error) { reportError(error); }
  }
  async function requestStepUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setSessionNotice("");
    try {
      const result = await api<{ challenge: string }>("step-up/request",{
        method: "POST", headers: { "X-CSRF-Token": csrf },
        body: JSON.stringify({ password: stepUpPassword }),
      });
      setStepUpPassword("");
      setStepUpChallenge(result.challenge);
      setStepUpPhase("code");
    } catch (error) { reportError(error); }
    finally {setBusy(false);}
  }
  async function verifyStepUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      await api("step-up/verify", { method:"POST",
        headers: { "X-CSRF-Token": csrf },
        body: JSON.stringify({ challenge:stepUpChallenge, code:stepUpCode }) });
      setStepUpCode("");
      setStepUpPhase("confirmed");
    } catch (error) {reportError(error);}
    finally {setBusy(false);}
  }
  async function revokeOthers() {
    setBusy(true); setError("");
    try {
      const result = await api<{other_sessions: number; notice_sent: boolean}>("sessions/revoke-other", {
        method:"POST",headers:{"X-CSRF-Token":csrf},body:"{}"
      });
      setStepUpPhase("password");setStepUpChallenge("");
      setSessionNotice(result.other_sessions + " weitere Sitzung(en) wurden beendet. " +
        (result.notice_sent ? "Benachrichtigung wurde an die Admin-Mailbox übergeben." : "E-Mail-Benachrichtigung konnte nicht gesendet werden."));
      await refreshSessions();
    } catch (error){reportError(error);}
    finally {setBusy(false);}
  }
  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setAccountNotice("");
    if (newPassword !== repeatPassword) {setError("Die neuen Passwörter stimmen nicht überein.");return;}
    setBusy(true);
    try {
      const result = await api<{status: string; notice_sent: boolean}>("password/change", {
        method:"POST",headers:{"X-CSRF-Token":csrf},body:JSON.stringify({password:newPassword})
      });
      setNewPassword("");setRepeatPassword("");setStepUpPhase("password");
      endAdminSession("logout");
      setPhase("login");setActive("status");
      setAccountNotice(result.notice_sent
        ? "Passwort geändert. Alle Administratorsitzungen wurden beendet. Bitte erneut anmelden."
        : "Passwort geändert und alle Sitzungen beendet. Die Sicherheits-E-Mail konnte nicht zugestellt werden.");
    } catch (error) {reportError(error);}
    finally {setBusy(false);}
  }
  async function inviteAdministrator(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();setBusy(true);setError("");setInviteNotice("");
    try {
      await api("accounts/invite", {method:"POST",headers:{"X-CSRF-Token":csrf},body:JSON.stringify({email:inviteEmail})});
      setInviteNotice("Einladung an die angegebene Mailbox übergeben. Das neue Konto wird erst nach gültigem Einmalcode und selbst gewähltem Passwort aktiviert.");
      setInviteEmail("");setStepUpPhase("password");
      const list=await api<{invitations: Invitation[]}>("invitations");setInvitations(list.invitations);
    } catch(e){reportError(e);}
    finally{setBusy(false);}
  }
  async function revokeInvitation(invitation: Invitation) {
    setBusy(true);setError("");setInviteNotice("");
    try {
      const response=await api<{notice_sent:boolean}>("invitations/revoke",{
        method:"POST",headers:{"X-CSRF-Token":csrf},
        body:JSON.stringify({email:invitation.email})
      });
      setStepUpPhase("password");
      setInviteNotice("Einladung widerrufen, Einmalcode ungültig."+
        (response.notice_sent?" Sicherheitsmail an SMTP übergeben.":" Die Sicherheitsmail konnte nicht übergeben werden."));
      const result=await api<{invitations:Invitation[]}>("invitations");
      setInvitations(result.invitations);
    }catch(e){reportError(e);}
    finally{setBusy(false);}
  }
  async function updateAccountRole(account: Account) {
    const nextRole = account.role === "admin" ? "auditor" : "admin";
    setBusy(true);setError("");setInviteNotice("");
    try {
      const response=await api<{role:string;notice_sent:boolean}>("accounts/role",{
        method:"POST",headers:{"X-CSRF-Token":csrf},
        body:JSON.stringify({email:account.email,role:nextRole})
      });
      setStepUpPhase("password");
      setInviteNotice("Die Rolle wurde zu "+(response.role==="admin"?"Administrator":"Prüfer (nur Lesen)")+
        " geändert. Alle Sitzungen des betroffenen Kontos wurden beendet."+
        (response.notice_sent?" Sicherheitsmail an SMTP übergeben.":" Sicherheitsmail konnte nicht übergeben werden."));
      const data=await api<{accounts:Account[]}>("accounts");setAccounts(data.accounts);
    }catch(e){reportError(e);}
    finally{setBusy(false);}
  }
  async function updateAccountStatus(account: Account) {
    setBusy(true);setError("");setInviteNotice("");
    try {
      const response=await api<{status:string;active:boolean;notice_sent:boolean}>("accounts/status",{
        method:"POST",headers:{"X-CSRF-Token":csrf},
        body:JSON.stringify({email:account.email,active:!account.active})
      });
      setStepUpPhase("password");
      setInviteNotice((response.active?"Konto aktiviert.":"Konto deaktiviert und Sitzungen beendet.") +
        (response.notice_sent?" Die Sicherheitsmail wurde an SMTP übergeben.":" Sicherheitsmail konnte nicht übergeben werden."));
      const data=await api<{accounts:Account[]}>("accounts");setAccounts(data.accounts);
    }catch(e){reportError(e);}
    finally{setBusy(false);}
  }
  async function activateInvitation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();setError("");
    if(activationPassword!==activationRepeat){setError("Die Passwörter stimmen nicht überein.");return;}
    setBusy(true);
    try{
      await api("accounts/activate",{method:"POST",body:JSON.stringify({
        challenge:activationId.trim(),code:activationCode.trim(),password:activationPassword
      })});
      setActivationId("");setActivationCode("");setActivationPassword("");setActivationRepeat("");
      setAccountNotice("Administratorkonto wurde aktiviert. Bitte mit Passwort und einem neuen E-Mail-Einmalcode anmelden.");
      setPhase("login");
    }catch(e){reportError(e);}
    finally{setBusy(false);}
  }
  async function requestAdminEmailChange(event: FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setError("");setAccountNotice("");
    try{
      const result=await api<{challenge:string}>("email/request",{
        method:"POST",headers:{"X-CSRF-Token":csrf},
        body:JSON.stringify({email:newAdminEmail})
      });
      setEmailChangeChallenge(result.challenge);
      setEmailChangePhase("code");
      setStepUpPhase("password");
      setAccountNotice("Einmalcode an die neue Mailbox gesendet. Die bisherige Adresse bleibt bis zur Bestätigung gültig.");
    }catch(e){reportError(e);}
    finally{setBusy(false);}
  }
  async function confirmAdminEmailChange(event: FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setError("");
    try{
      const result=await api<{notice_sent:boolean}>("email/confirm",{
        method:"POST",headers:{"X-CSRF-Token":csrf},
        body:JSON.stringify({challenge:emailChangeChallenge,code:emailChangeCode})
      });
      setEmailChangeCode("");setEmailChangeChallenge("");setEmailChangePhase("idle");
      endAdminSession("logout");
      setStepUpPhase("password");setActive("status");setPhase("login");
      setAccountNotice(result.notice_sent
        ?"E-Mail geändert und alle Sitzungen beendet. Die bisherige Mailbox wurde benachrichtigt. Bitte mit der neuen Adresse erneut anmelden."
        :"E-Mail geändert und alle Sitzungen beendet. Die bisherige Mailbox konnte nicht benachrichtigt werden. Bitte mit der neuen Adresse erneut anmelden.");
    }catch(e){reportError(e);}
    finally{setBusy(false);}
  }
  async function logout() {
    setBusy(true); setError("");
    try {
      await api("logout", { method: "POST", headers: { "X-CSRF-Token": csrf }, body: "{}" });
      endAdminSession("logout");
    } catch (error) {
      reportError(error);
    } finally { setBusy(false); }
  }
  return <section className="panel admin-panel" aria-label="Administration">
    {phase === "session" ? <>
      <div className="admin-heading">
        <div><h2>Systemverwaltung</h2><p>{profileRole==="auditor" ? "Prüfer · nur lesender Zugriff" : "Geschützter Administrationsbereich"}</p></div>
        <button disabled={busy} onClick={() => void logout()}>Sicher abmelden</button>
      </div>
      <div className="actions" role="group" aria-label="Adminbereiche">
        <button aria-pressed={active === "status"} onClick={() => setActive("status")}>Systemstatus</button>
        <button aria-pressed={active === "security"} onClick={() => setActive("security")}>Sicherheitsereignisse</button>
        {profileRole==="admin" && <button aria-pressed={active === "accounts"} onClick={() => setActive("accounts")}>Administratoren</button>}
        {profileRole==="admin" && <button aria-pressed={active === "integrations"&&observerView==="all"} onClick={() => chooseObserverView("all")}>MQTT &amp; Observer</button>}
        {profileRole==="admin" && <button aria-pressed={active === "smtp"} onClick={() => setActive("smtp")}>E-Mail-Test</button>}
        {profileRole==="admin" && <button aria-pressed={active === "backups"} onClick={() => {setActive("backups");void refreshBackupCatalog();}}>Datensicherungen</button>}
        {profileRole==="admin" && <button aria-pressed={active === "passkeys"} onClick={()=>{setActive("passkeys");setStepUpPhase("password");setPasskeyRegistration(undefined);void refreshPasskeys();}}>Passkeys</button>}
        {profileRole==="admin" && <button aria-pressed={active === "sessions"} onClick={() => {setActive("sessions");void refreshSessions();}}>Sitzungen</button>}
      </div>
      {profileRole==="admin"&&<div className="admin-workspaces" role="group" aria-label="Geschützte Analysebereiche">
        {observerWorkspaces.map(([view,label])=><button type="button" key={view} aria-pressed={active==="integrations"&&observerView===view} onClick={()=>chooseObserverView(view)}>{label}</button>)}
      </div>}
      {active==="passkeys"&&profileRole==="admin"&&<div>
        <h3>Passkeys und Sicherheitsschlüssel</h3>
        <p>Registrierte Passkeys sind zusätzlich zu Passwort und E-Mail-Code bei jeder Anmeldung erforderlich. Lege zur Sicherheit einen zweiten Passkey an. Der letzte Passkey kann nur über eine ausdrücklich bestätigte Offline-Wiederherstellung entfernt werden.</p>
        {!passkeyCatalog?<p>Passkey-Status wird geladen.</p>:!passkeyCatalog.available?<p role="status">Für diese Origin sind Passkeys nicht verfügbar. Verwende HTTPS mit einem DNS-Namen oder localhost.</p>:<>
          {passkeyCatalog.keys.length===0?<p>Keine Passkeys registriert.</p>:<ul className="passkey-key-list">
            {passkeyCatalog.keys.map(key=><li className="passkey-key" key={key.id}>
              <div><span className="passkey-key-caption">Bezeichnung</span><strong>{key.label}</strong></div>
              <div><span className="passkey-key-caption">Registriert</span>{new Date(key.created).toLocaleString("de-DE")}</div>
              <div><span className="passkey-key-caption">Zuletzt verwendet</span>{key.last_used?new Date(key.last_used).toLocaleString("de-DE"):"Noch nicht verwendet"}</div>
              <button disabled={busy||passkeyCatalog.keys.length<2||stepUpPhase!=="confirmed"} onClick={()=>void revokePasskey(key.id)}>Widerrufen</button>
            </li>)}
          </ul>}
          {passkeyRegistration?<div className="actions"><button type="button" className="primary" disabled={busy} onClick={()=>void finishPasskeyRegistration()}>Passkey auf diesem Gerät erstellen</button><button type="button" disabled={busy} onClick={()=>setPasskeyRegistration(undefined)}>Abbrechen</button></div>:<>
            {stepUpPhase==="password"&&<form className="admin-form" onSubmit={(event)=>void requestStepUp(event)}><label>Mein Passwort erneut eingeben<input required type="password" autoComplete="current-password" value={stepUpPassword} onChange={event=>setStepUpPassword(event.target.value)}/></label><button className="primary" disabled={busy} type="submit">Bestätigungscode an meine E-Mail senden</button></form>}
            {stepUpPhase==="code"&&<form className="admin-form" onSubmit={event=>void verifyStepUp(event)}><label>Bestätigungscode für Passkeys<input required inputMode="numeric" pattern="[0-9]{8}" autoComplete="one-time-code" value={stepUpCode} onChange={event=>setStepUpCode(event.target.value)}/></label><button disabled={busy} className="primary" type="submit">Berechtigung bestätigen</button></form>}
            {stepUpPhase==="confirmed"&&<form className="admin-form" onSubmit={event=>void startPasskeyRegistration(event)}><label>Passkey-Bezeichnung<input required maxLength={80} value={passkeyLabel} onChange={event=>setPasskeyLabel(event.target.value)} placeholder="z. B. Sicherheitsschlüssel"/></label><button disabled={busy||passkeyCatalog.keys.length>=10} className="primary" type="submit">Passkey registrieren</button></form>}
          </>}
        </>}
        {passkeyNotice&&<p role="status">{passkeyNotice}</p>}
      </div>}
      {active === "status" && <div>
        <h3>Backend und Datenbank</h3>
        {system ? <dl>
          <dt>Status</dt><dd>{system.status}</dd>
          <dt>Datenbank</dt><dd>{system.database}</dd>
          <dt>Laufzeit</dt><dd>{system.uptime_seconds} Sekunden</dd>
          <dt>Registrierte Starts</dt><dd>{system.recorded_starts}</dd>
          <dt>Schema-Version</dt><dd>{metrics?.schema_version ?? "Noch nicht verfügbar"}</dd>
          <dt>Aktive Admin-Sessions</dt><dd>{metrics?.active_sessions ?? "Noch nicht verfügbar"}</dd>
          <dt>Ausstehende Anmeldecodes</dt><dd>{metrics?.pending_login_codes ?? "Noch nicht verfügbar"}</dd>
          <dt>Sicherheitsereignisse</dt><dd>{metrics?.audit_events ?? "Noch nicht verfügbar"}</dd>
        </dl> : <p>Systeminformationen werden geladen.</p>}
        {profileRole==="admin" && <>
          <h3>Vorbereitete Datendienste</h3>
          {config ? <dl>
            <dt>MQTT</dt><dd>{config.mqtt_enabled ? "Aktiv" : "Deaktiviert"}</dd>
            <dt>MQTT-Brokerziel</dt><dd>{config.mqtt_broker_configured ? "Serverseitig hinterlegt" : "Nicht hinterlegt"}</dd>
            <dt>MQTT-TLS-Vertrauen</dt><dd>{config.mqtt_tls_configured ? "Serverseitig hinterlegt" : "Nicht hinterlegt"}</dd>
            <dt>Observer</dt><dd>{config.observer_enabled ? "Aktiv" : "Deaktiviert"}</dd>
            <dt>Observer-Kennung</dt><dd>{config.observer_identity_configured ? "Serverseitig hinterlegt" : "Nicht hinterlegt"}</dd>
            <dt>Laufzeitstatus</dt><dd>{config.runtime?.state === "mqtt_verbunden_observer_aus" ? "MQTT verbunden, Observer deaktiviert" : config.runtime?.state==="observer_https_bereit"?"HTTPS-Observer freigegeben, MQTT aus; Gateway-Verbindung separat prüfen":(config.runtime?.state || "Deaktiviert")}{config.runtime?.connected && config.runtime?.state !== "mqtt_verbunden_observer_aus" ? " · verbunden" : ""}</dd>
            <dt>Empfangene MQTT-Nachrichten</dt><dd>{config.runtime?.received ?? 0}</dd>
            <dt>Gespeicherte RF-Statusmeldungen</dt><dd>{config.runtime?.rf_status_received ?? 0}{config.runtime?.rf_status_error && <span role="alert"> · {config.runtime.rf_status_error}</span>}</dd>
            <dt>Gespeicherte Scope-Selbstberichte</dt><dd>{config.runtime?.scope_reports_received ?? 0}{config.runtime?.scope_reports_error && <span role="alert"> · {config.runtime.scope_reports_error}</span>}</dd>
            <dt>Verwaltung</dt><dd>{config.managed_via === "admin_gui_2fa" ? "Geschützte Admin-GUI mit erneuter E-Mail-Bestätigung" : "Nicht verfügbar"}</dd>
          </dl> : <p>Dienststatus wird geladen.</p>}
          <p className="caption">Zugangsdaten werden niemals zurück an den Browser übertragen. Änderungen und Aktivierung erfolgen im geschützten Bereich „MQTT &amp; Observer“.</p>
        </>}
      </div>}
      {profileRole==="admin" && active==="integrations" && <div>
        {showObserver("config")&&<><h3>MQTT und Observer</h3><p>Diese Einstellungen sind nur für Administratoren nach vollständiger Anmeldung sichtbar. Jede Änderung benötigt zusätzlich eine frische Passwort- und E-Mail-Code-Bestätigung.</p>
        {stepUpPhase!=="confirmed" ? <><p className="caption">Bestätige zuerst deine Identität. Die Bestätigung gilt fünf Minuten und wird beim Speichern verbraucht.</p>
          {stepUpPhase==="password"&&<form className="admin-form" onSubmit={(e)=>void requestStepUp(e)}><label>Mein Passwort<input type="password" autoComplete="current-password" required value={stepUpPassword} onChange={e=>setStepUpPassword(e.target.value)}/></label><button className="primary" disabled={busy}>E-Mail-Code anfordern</button></form>}
          {stepUpPhase==="code"&&<form className="admin-form" onSubmit={(e)=>void verifyStepUp(e)}><label>E-Mail-Einmalcode<input inputMode="numeric" autoComplete="one-time-code" required value={stepUpCode} onChange={e=>setStepUpCode(e.target.value)}/></label><button className="primary" disabled={busy}>Bestätigen</button></form>}
        </>:<form className="admin-form" onSubmit={(e)=>void saveIntegrations(e)}>
          <label><input type="checkbox" checked={integrationDraft.mqtt_enabled} onChange={e=>setIntegrationDraft(v=>({...v,mqtt_enabled:e.target.checked,observer_gateway_only:false}))}/> MQTT aktivieren</label>
          <label><input type="checkbox" checked={integrationDraft.observer_enabled} onChange={e=>setIntegrationDraft(v=>({...v,observer_enabled:e.target.checked,observer_gateway_only:false}))}/> Observer aktivieren</label>
          {integrationDraft.observer_enabled&&!integrationDraft.mqtt_enabled&&<><label><input type="checkbox" checked={integrationDraft.observer_gateway_only} onChange={e=>setIntegrationDraft(v=>({...v,observer_gateway_only:e.target.checked}))}/> Observer ausschließlich über HTTPS-Gateway freigeben</label><p className="caption">Kein Broker und kein MQTT-Abonnement werden gestartet. Die eigentliche Gateway-Freigabe benötigt anschließend eine separate Sicherheitsbestätigung. MHC-MQTT-Tests und MQTT-Statusberichte sind in diesem Modus nicht verfügbar.</p></>}
          <label>Broker (bis zu vier, je Zeile nur mqtts://)<textarea required={integrationDraft.mqtt_enabled} maxLength={4096} value={integrationDraft.broker_url} onChange={e=>setIntegrationDraft(v=>({...v,broker_url:e.target.value}))}/></label>
          <label>Client-ID<input required={integrationDraft.mqtt_enabled} value={integrationDraft.client_id} onChange={e=>setIntegrationDraft(v=>({...v,client_id:e.target.value}))}/></label>
          <label>Freigegebene Observer-Kennungen (kommagetrennt)<input required={integrationDraft.observer_enabled} maxLength={1024} value={integrationDraft.observer_id} onChange={e=>setIntegrationDraft(v=>({...v,observer_id:e.target.value}))}/></label>
          <label>Topic-Filter<input required={integrationDraft.mqtt_enabled||integrationDraft.observer_enabled} value={integrationDraft.topic_filter} onChange={e=>setIntegrationDraft(v=>({...v,topic_filter:e.target.value}))}/></label><p className="caption">Optional getrennte RF-Status- und Scope-Berichtsfilter mit Semikolon ergänzen: <code>meshcore/REGION/OBSERVER/packets;meshcore/REGION/OBSERVER/status;meshcore/REGION/OBSERVER/neighbors</code>. Nur ausdrücklich erlaubte Observer, zusätzliche Daten jeweils nur mit dem zugehörigen Filter. Speicherung über die bestehende erneute Sicherheitsbestätigung.</p>
          <label>Aufbewahrung der Empfangsmetadaten (Tage)<input type="number" min="1" max="365" required value={integrationDraft.observer_retention_days} onChange={e=>setIntegrationDraft(v=>({...v,observer_retention_days:Number(e.target.value)}))}/></label>
          <label>TLS-CA-Zertifikat (PEM; beim Speichern ersetzen)<textarea value={integrationDraft.tls_ca_pem} onChange={e=>setIntegrationDraft(v=>({...v,tls_ca_pem:e.target.value}))}/></label>
          <label>MQTT-Benutzer (leer = vorhandenen behalten)<input autoComplete="off" value={integrationDraft.username} onChange={e=>setIntegrationDraft(v=>({...v,username:e.target.value}))}/></label>
          <label>MQTT-Passwort (leer = vorhandenes behalten)<input type="password" autoComplete="new-password" value={integrationDraft.password} onChange={e=>setIntegrationDraft(v=>({...v,password:e.target.value}))}/></label>
          <label><input type="checkbox" checked={integrationDraft.clear_credentials} onChange={e=>setIntegrationDraft(v=>({...v,clear_credentials:e.target.checked}))}/> Gespeicherte Zugangsdaten löschen</label>
          <button className="primary" disabled={busy}>Sicher speichern</button>
        </form>}{integrationNotice&&<p role="status">{integrationNotice}</p>}<GatewayAdmin policyRevision={integrationNotice} csrf={csrf} confirmed={stepUpPhase==="confirmed"} busy={busy} onConsumed={()=>setStepUpPhase("password")}/></>}
        {observerView==="all"&&<h3>Interne Empfangsauswertung</h3>}
        {showObserver("search")&&<ProtectedCentralSearch />}
        {showObserver("catalog")&&<ObserverEvidenceCatalogAdmin csrf={csrf} />}
        {showObserver("packets")&&<>
        <button type="button" aria-pressed={observerLivePaused} onClick={()=>{if(!observerLivePaused)setObserverPauseReplay({entries:[],truncated:false});setObserverLivePaused(!observerLivePaused);}}>{observerLivePaused?"Liveanzeige fortsetzen":"Liveanzeige pausieren"}</button>
        <ObserverLiveStream onObservation={onStreamObservation} onPausedObservation={event=>onStreamObservation(event,true)} paused={observerLivePaused} />
        </>}
        {showObserver("statistics")&&<ObserverSummary key={observerView} initialRfAndScope={observerView==="statistics"} onOpenObservation={setSelectedReceiptId} />}
        {showObserver("network")&&<ObserverNetworkExplorer localRepeaterKeys={node?.stations.filter(st=>st.type===2).map(st=>st.key)??[]} onChooseRepeater={onChooseObservedRepeater} onOpenObservation={setSelectedReceiptId} />}
        {showObserver("health")&&<ObserverHealthChecks csrf={csrf} node={node} demo={demo} localTraces={localTraces} selectedObservation={selectedHealthObservation} />}
        {showObserver("packets")&&<>
        <p className="caption">Nur datensparsame Empfangsmetadaten: Observer, Region, Empfangszeit, Paket-Fingerabdruck, Größe und vorhandene RSSI-/SNR-Werte. Öffentliche Namen und Koordinaten werden ausschließlich aus kryptografisch verifizierten ADVERTs übernommen. Rohpakete, Nachrichteninhalte und Schlüssel werden nicht gespeichert. „Mehrfach gesehen“ ist eine zeitliche Fingerabdruck-Zuordnung, keine Zustellbestätigung.</p>
        <p role="status">{observerNotice||"Observer-Daten werden geladen."}</p>
        <div className="admin-form" aria-label="Observer-Auswertung filtern">
          <label>Paket, Node oder Observer suchen<input maxLength={64} value={observerFilters.search} onChange={e=>setObserverFilters(v=>({...v,search:e.target.value.toLowerCase()}))}/></label>
          <label>Zeitraum<select value={observerFilters.hours} onChange={e=>setObserverFilters(v=>({...v,hours:e.target.value}))}><option value="1">1 Stunde</option><option value="24">24 Stunden</option><option value="168">7 Tage</option><option value="720">30 Tage</option></select></label>
          <label>Observer<input maxLength={128} value={observerFilters.observer} onChange={e=>setObserverFilters(v=>({...v,observer:e.target.value}))}/></label>
          <label>Broker-Quellenkennung<input pattern="[0-9a-fA-F]{32}" maxLength={32} value={observerFilters.source} onChange={e=>setObserverFilters(v=>({...v,source:e.target.value.toLowerCase()}))}/></label>
          <label>Region<input maxLength={32} value={observerFilters.region} onChange={e=>setObserverFilters(v=>({...v,region:e.target.value}))}/></label>
          <label>Pakettyp<input type="number" min="0" max="15" value={observerFilters.packet_type} onChange={e=>setObserverFilters(v=>({...v,packet_type:e.target.value}))}/></label>
          <label>Routingtyp<select value={observerFilters.route_type} onChange={e=>setObserverFilters(v=>({...v,route_type:e.target.value}))}><option value="">Alle</option><option value="0">Transport Flood</option><option value="1">Flood</option><option value="2">Direct</option><option value="3">Transport Direct</option></select></label>
          <label>Scope-Zustand<select value={observerFilters.scope_state} onChange={e=>setObserverFilters(v=>({...v,scope_state:e.target.value}))}><option value="">Alle</option><option value="unscoped">Nicht transportiert</option><option value="unresolved">Transportiert, nicht aufgelöst</option><option value="resolved">Eindeutig aufgelöst</option></select></label>
          <label>Mindestzahl verschiedener Observer<select disabled={observerLivePaused} value={observerFilters.min_observers} onChange={e=>{const value=e.target.value;setObserverObservations([]);setObserverSeries([]);setObserverHasMore(false);setObserverNextCursor("");setObserverNotice("Gefilterte Empfangsdaten werden geladen.");setObserverFilters(v=>({...v,min_observers:value}));}}><option value="">Alle</option>{[2,3,4,5,10,20,50].map(n=><option key={n} value={n}>{n} oder mehr</option>)}</select></label>
          <label>Transportcode 1<input pattern="[0-9a-fA-F]{4}" maxLength={4} value={observerFilters.transport_code1} onChange={e=>setObserverFilters(v=>({...v,transport_code1:e.target.value.toLowerCase()}))}/></label>
        </div>
        {observerFilters.min_observers&&<p className="caption">Mehrfachbeobachtungen werden serverseitig anhand desselben vollständigen Paketfingerabdrucks und ±30 Sekunden gezählt, über alle gespeicherten Observer. Bei diesem Filter gilt die alle zehn Sekunden aktualisierte REST-Historie; Einzelmeldungen des Livekanals und Pausennachholung werden nicht ungeprüft eingefügt.</p>}
        {observerSeries.length?<div className="table-wrap"><table aria-label="Observer-Aktivität nach Stunde"><thead><tr><th>Stunde</th><th>Pakete</th><th>Observer</th><th>Ø RSSI</th><th>Ø SNR</th></tr></thead><tbody>{observerSeries.map(point=><tr key={point.bucket}><td>{new Date(point.bucket).toLocaleString("de-DE")}</td><td>{point.packets}</td><td>{point.observers}</td><td>{point.average_rssi?.toFixed(1)??"—"} dBm</td><td>{point.average_snr?.toFixed(1)??"—"} dB</td></tr>)}</tbody></table></div>:null}
        <PacketHistoryReplay key={observerQueryKey} scope="observer" loadHistory={(signal,window)=>fetchObserverReplayHistory((query,requestSignal)=>api("observer/observations?"+query,{signal:requestSignal}),{...observerFilters,...window},signal)} count={observerObservations.length} capture={()=>observerReplayEntries(observerObservations)} onOpenReceipt={setSelectedReceiptId}
          catchup={observerLivePaused||observerPauseReplay.entries.length?{entries:observerPauseReplay.entries,notice:"Pausen-Ereignisse: nur während der Pause im geschützten Livekanal gelieferte, zum Filter passende Metadaten. Bei Filter- oder Ansichtswechsel wird der Puffer geleert. "+(observerPauseReplay.truncated?"Grenze von 1.000 erreicht; ältere Pausen-Ereignisse wurden verworfen. ":"")+"Verbindungslücken über die gespeicherte Historie prüfen."}:undefined}/>
        {observerObservations.length ? <div className="table-wrap"><table aria-label="Interne Observer-Empfangsauswertung">
          <thead><tr><th>Zeit</th><th>Observer / Region</th><th>Paket / Pfad</th><th>Fingerabdruck</th><th>Signal</th><th>Mehrfach gesehen</th><th>Vergleich</th></tr></thead>
          <tbody>{observerObservations.map(item=><tr key={item.id}>
            <td>{new Date(item.received_at).toLocaleString("de-DE")}</td>
            <td>{item.observer_id}{item.region?` · ${item.region}`:""}{item.source_id&&<><br/><small>Quelle <code>{item.source_id}</code></small></>}</td><td>v{item.packet_version??"?"} · Typ {item.packet_type??"?"} · Route {item.route_type??"?"} · {item.hop_count??"?"} {item.packet_type===9||item.trace_tag!==undefined?"Zielposition(en)":"Hop(s)"} à {item.hash_size??"?"} B{item.transport_code1&&<> · Codes <code>{item.transport_code1}/{item.transport_code2}</code> · Scope {item.scope_state}</>}{item.trace_tag!==undefined&&<> · Trace <code>{item.trace_tag}</code></>}{item.advert_node_id&&<> · Node <code>{item.advert_node_id}</code> · Rolle {item.advert_role??"?"}</>}<br/><small>{item.packet_type===9||item.trace_tag!==undefined?"TRACE-Zielpfad":"Pfad"}: {item.path_hashes?.length?item.path_hashes.join(" → "):"keine Hashfolge"}</small></td><td><code>{item.packet_fingerprint}</code> · {item.raw_bytes} Byte</td>
            <td>RSSI {item.rssi??"—"} dBm · SNR {item.snr??"—"} dB</td><td>{item.seen_by} Observer</td>
            <td><button type="button" onClick={()=>setSelectedReceiptId(item.id)} aria-label={`Observer-Empfangsvergleich für #${item.id}`}>Empfangsvergleich</button> <button type="button" onClick={()=>void (async()=>{
              try{
                // The live observer list intentionally only carries a short prefix.
                // Resolve the full 32-byte SHA-256 through the existing
                // admin-only, explicitly clicked single-receipt API.
                const detail=await api<{anchor_id:string;full_packet_fingerprint:string;anchor_received_at:string}>("observer/receipts?id="+item.id);
                if(detail.anchor_id!==item.id||!/^[0-9a-f]{64}$/i.test(detail.full_packet_fingerprint)||
                  !detail.full_packet_fingerprint.toLowerCase().startsWith(item.packet_fingerprint.toLowerCase())||
                  !detail.anchor_received_at){
                    throw Error("Vollständiger Paketfingerabdruck vom geschützten Backend fehlt oder widerspricht der Empfangsliste.");
                }
                setSelectedHealthObservation({id:item.id,observer_id:item.observer_id,packet_fingerprint:detail.full_packet_fingerprint,received_at:detail.anchor_received_at});
                if(observerView!=="all")setObserverView("health");
                requestAnimationFrame(()=>document.getElementById("observer-health-heading")?.scrollIntoView({behavior:"smooth"}));
              }catch(e){reportError(e)}
            })()} aria-label={`Beobachtetes Paket #${item.id} als Health-Check-Ausgangspunkt auswählen`}>Für Health-Check wählen</button></td>
          </tr>)}</tbody></table>{observerHasMore&&<button type="button" onClick={()=>void loadOlderObserverRows()}>Ältere gefilterte Beobachtungen laden</button>}</div>:<p className="empty">Noch keine gültigen Observer-Empfangsmetadaten gespeichert.</p>}
        </>}
        {selectedReceiptId!==null && <ObserverReceiptPanel observationId={selectedReceiptId} hours={Math.max(1,Number(observerFilters.hours)||24)} onClose={()=>setSelectedReceiptId(null)} onOpenObservation={setSelectedReceiptId} />}
      </div>}
      {profileRole==="admin" && active === "accounts" && <div>
        <h3>Administratorkonten</h3>
        <p>Neue Konten werden nur nach erneuter Passwort- und E-Mail-Bestätigung eingeladen. Der Empfänger legt ein eigenes Passwort fest; bis zur Aktivierung erhält er keine Berechtigung. Die Aktivierung und Deaktivierung vorhandener Konten benötigt ebenfalls eine frische Sicherheitsbestätigung. Rollenänderungen sind nur nach erneuter Passwort- und E-Mail-Bestätigung erlaubt. Eigene E-Mail-Änderungen sind im Bereich Sitzungen möglich.</p>
        {accounts.length ? <div className="table-wrap"><table><thead><tr><th>E-Mail</th><th>Rolle</th><th>Status</th><th>Verwaltung</th></tr></thead>
          <tbody>{accounts.map((a) => <tr key={a.email}>
            <td>{a.email}</td><td>{a.role}</td><td>{a.active ? "Aktiv" : "Deaktiviert"}</td>
            <td>{stepUpPhase==="confirmed" && a.email !== profileEmail
              ? <div className="actions">
                  <button disabled={busy} type="button" onClick={()=>void updateAccountStatus(a)}>
                    {a.active?"Deaktivieren":"Aktivieren"}
                  </button>
                  <button disabled={busy} type="button" onClick={()=>void updateAccountRole(a)}>
                    {a.role==="admin"?"Zu Prüfer ändern":"Zu Administrator ändern"}
                  </button>
                </div>
              : <span className="caption">{a.email===profileEmail?"Eigenes Konto": "Erneute Bestätigung erforderlich"}</span>}
            </td>
          </tr>)}</tbody>
        </table></div> : <p>Keine Konten verfügbar.</p>}
        <h3>Ausstehende Einladungen</h3>
        {invitations.length ? <div className="table-wrap"><table><thead><tr><th>Empfänger</th><th>Gültig bis</th><th>Aktion</th></tr></thead><tbody>
          {invitations.map((x)=><tr key={x.email}><td>{x.email}</td><td>{new Date(x.expires).toLocaleString("de-DE")}</td>
            <td>{stepUpPhase==="confirmed"
              ? <button disabled={busy} type="button" onClick={()=>void revokeInvitation(x)}>Einladung widerrufen</button>
              : <span className="caption">Erneute Bestätigung erforderlich</span>}
            </td></tr>)}
        </tbody></table></div> : <p>Keine ausstehenden Einladungen.</p>}
        <h3>Administratorkonto einladen</h3>
        {stepUpPhase === "password" && <form className="admin-form" onSubmit={(event)=>void requestStepUp(event)}>
          <label>Mein Passwort erneut eingeben<input type="password" autoComplete="current-password" required
            value={stepUpPassword} onChange={(e)=>setStepUpPassword(e.target.value)}/></label>
          <button className="primary" disabled={busy} type="submit">Bestätigungscode an meine E-Mail senden</button>
        </form>}
        {stepUpPhase === "code" && <form className="admin-form" onSubmit={(event)=>void verifyStepUp(event)}>
          <label>Bestätigungscode für Administrator<input inputMode="numeric" autoComplete="one-time-code"
            pattern="[0-9]{8}" minLength={8} maxLength={8} required
            value={stepUpCode} onChange={(e)=>setStepUpCode(e.target.value)}/></label>
          <button className="primary" disabled={busy} type="submit">Berechtigung bestätigen</button>
        </form>}
        {stepUpPhase === "confirmed" && <form className="admin-form" onSubmit={(event)=>void inviteAdministrator(event)}>
          <label>E-Mail des neuen Administrators<input type="email" maxLength={254} required
            value={inviteEmail} onChange={(e)=>setInviteEmail(e.target.value)}/></label>
          <button className="primary" disabled={busy} type="submit">Einladung einmalig versenden</button>
        </form>}
        {inviteNotice && <p role="status">{inviteNotice}</p>}
      </div>}
      {profileRole==="admin" && active === "sessions" && <div>
        <h3>Meine Administratorsitzungen</h3>
        <p>Hier kannst du andere Sitzungen deines Kontos nach erneuter Passwort- und E-Mail-Bestätigung beenden. Die aktuelle Sitzung bleibt bestehen.</p>
        <div className="table-wrap"><table><thead><tr><th>Erstellt</th><th>Letzter Zugriff</th><th>Status</th></tr></thead>
          <tbody>{sessions.map((item,i) => <tr key={i}>
            <td>{new Date(item.created).toLocaleString("de-DE")}</td>
            <td>{new Date(item.seen).toLocaleString("de-DE")}</td>
            <td>{item.current ? "Dieses Gerät" : "Andere Sitzung"}</td>
          </tr>)}</tbody>
        </table></div>
        <p className="caption">Sitzungskennungen und Sicherheitscodes werden nicht angezeigt. Sicherheitscodes sind nur fünf Minuten gültig.</p>
        {stepUpPhase === "password" && <form className="admin-form" onSubmit={(event)=>void requestStepUp(event)}>
          <label>Passwort erneut eingeben<input type="password" autoComplete="current-password" required
            value={stepUpPassword} onChange={(e)=>setStepUpPassword(e.target.value)} /></label>
          <button disabled={busy} className="primary" type="submit">E-Mail-Code zur Sicherheitsbestätigung anfordern</button>
        </form>}
        {stepUpPhase === "code" && <form className="admin-form" onSubmit={(event)=>void verifyStepUp(event)}>
          <label>Neuer achtstelliger E-Mail-Code<input inputMode="numeric" autoComplete="one-time-code"
            pattern="[0-9]{8}" minLength={8} maxLength={8} required value={stepUpCode}
            onChange={(e)=>setStepUpCode(e.target.value)} /></label>
          <div className="actions"><button disabled={busy} className="primary" type="submit">Bestätigung abschließen</button>
            <button type="button" onClick={()=>{setStepUpPhase("password");setStepUpCode("");}}>Abbrechen</button></div>
        </form>}
        {stepUpPhase === "confirmed" && <div>
          <p role="status">Erneute Bestätigung erfolgreich. Diese Freigabe kann einmalig verwendet werden.</p>
          <button className="primary" disabled={busy} onClick={()=>void revokeOthers()}>Andere Administratorsitzungen beenden</button>
          <div className="divider" />
          <h3>Mein Adminpasswort ändern</h3>
          <p>Nach der Änderung werden alle Sitzungen abgemeldet. Der neue Zugang erfordert wieder Passwort und E-Mail-Code.</p>
          <form className="admin-form" onSubmit={(event)=>void changePassword(event)}>
            <label>Neues Passwort (mindestens 12 Zeichen)<input type="password" minLength={12} maxLength={1024} required
              autoComplete="new-password" value={newPassword} onChange={(e)=>setNewPassword(e.target.value)} /></label>
            <label>Neues Passwort bestätigen<input type="password" minLength={12} maxLength={1024} required
              autoComplete="new-password" value={repeatPassword} onChange={(e)=>setRepeatPassword(e.target.value)} /></label>
            <button className="primary" disabled={busy} type="submit">Passwort ändern und alle Sitzungen beenden</button>
          </form>
          <div className="divider" />
          <h3>Meine Admin-E-Mail ändern</h3>
          <p>Aktuell: {profileEmail || "Wird geladen"}. Die neue Mailbox muss bestätigt werden. Anschließend werden alle Administratorsitzungen beendet.</p>
          {emailChangePhase === "idle" && <form className="admin-form" onSubmit={(event)=>void requestAdminEmailChange(event)}>
            <label>Neue E-Mail-Adresse<input type="email" required maxLength={254}
              value={newAdminEmail} onChange={e=>setNewAdminEmail(e.target.value)} /></label>
            <button type="submit" className="primary" disabled={busy}>Bestätigung an neue Mailbox senden</button>
          </form>}
        </div>}
        {emailChangePhase === "code" && <form className="admin-form" onSubmit={(event)=>void confirmAdminEmailChange(event)}>
          <h3>Neue Mailbox bestätigen</h3>
          <p>Die Änderung wird erst nach Eingabe des achtstelligen Codes aus der neuen Mailbox wirksam. Der Code gilt zehn Minuten.</p>
          <label>Code an neue E-Mail<input type="text" inputMode="numeric" autoComplete="one-time-code"
            pattern="[0-9]{8}" minLength={8} maxLength={8} required
            value={emailChangeCode} onChange={e=>setEmailChangeCode(e.target.value)} /></label>
          <button type="submit" className="primary" disabled={busy}>E-Mail ändern und alle Sitzungen beenden</button>
        </form>}
        {sessionNotice && <p role="status">{sessionNotice}</p>}
      </div>}
      {profileRole==="admin" && active==="backups" && <div>
        <h3>Private SQL-Datensicherungen</h3>
        <p>Diese Übersicht zeigt nur Dateimetadaten aus einem vom Betreiber festgelegten privaten Verzeichnis außerhalb des Webroots. SQL-Inhalte, Passwörter und absolute Serverpfade werden nicht ausgegeben.</p>
        {backupError && <p role="alert" className="error">{backupError}</p>}
        {!backupCatalog ? <p>Backupübersicht wird geladen.</p>
          : backupCatalog.status==="nicht_konfiguriert"
          ? <p>Kein privates Backup-Verzeichnis konfiguriert. Ein Administrator muss ANALYZER_BACKUP_DIR und ANALYZER_PUBLIC_ROOT ausschließlich serverseitig setzen.</p>
          : backupCatalog.backups.length===0 ? <p>Keine zulässigen, privaten SQL-Dateien gefunden.</p>
          : <div className="table-wrap"><table>
            <thead><tr><th>Datei</th><th>Erstellt laut Manifest</th><th>Größe</th><th>Schema-Version laut Manifest</th><th>Format / Integrität</th><th>Gesicherter Download</th></tr></thead>
            <tbody>{backupCatalog.backups.map(f=><tr key={f.name}>
              <td><code>{f.name}</code></td>
              <td>{f.created_at?new Date(f.created_at).toLocaleString("de-DE"):"Nicht belegt (Datei geändert: "+new Date(f.modified).toLocaleString("de-DE")+")"}</td>
              <td>{f.bytes.toLocaleString("de-DE")} Bytes</td>
              <td>{f.schema_version ?? "Nicht belegt"}</td>
              <td>{f.format} · {checksumResults[f.name] ?? f.integrity}
                <div><button type="button" disabled={busy||!f.created_at||f.bytes>128*1024*1024}
                  onClick={()=>void verifyPrivateBackup(f)}>SHA256-Integrität prüfen</button></div>
              </td>
              <td>{stepUpPhase==="confirmed"
                ? <button type="button" disabled={busy || !f.created_at || f.schema_version==null || f.bytes>64*1024*1024}
                  onClick={()=>void downloadPrivateBackup(f)}>
                  {!f.created_at || f.schema_version==null ? "Gültiges Manifest erforderlich" :
                    f.bytes>64*1024*1024?"Nur Betreiber-CLI":"Nach Bestätigung herunterladen"}</button>
                : <span className="caption">Neue Sicherheitsbestätigung erforderlich</span>}</td>
            </tr>)}</tbody>
          </table></div>}
        {stepUpPhase==="password" && <form className="admin-form" onSubmit={(event)=>void requestStepUp(event)}>
          <label>Mein Adminpasswort erneut eingeben<input type="password" autoComplete="current-password" required
            value={stepUpPassword} onChange={e=>setStepUpPassword(e.target.value)} /></label>
          <button type="submit" className="primary" disabled={busy}>Code für einen sicheren Download anfordern</button>
        </form>}
        {stepUpPhase==="code" && <form className="admin-form" onSubmit={(event)=>void verifyStepUp(event)}>
          <label>Achtstelliger E-Mail-Code<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{8}"
            minLength={8} maxLength={8} required value={stepUpCode} onChange={e=>setStepUpCode(e.target.value)} /></label>
          <button type="submit" className="primary" disabled={busy}>Sicherheitsbestätigung abschließen</button>
        </form>}
        {stepUpPhase==="confirmed" && <p role="status">Einmalige Sicherheitsfreigabe vorhanden. Wähle genau eine Sicherung.</p>}
        {backupNotice && <p role="status">{backupNotice}</p>}
        <p className="caption">Die Änderungszeit ist nicht zwingend der Erstellungszeitpunkt. Ein Manifest und passende SHA256-Prüfsumme belegen keine SQL-Syntax, Authentizität gegenüber einem kompromittierten Server oder erfolgreiche Wiederherstellbarkeit. Kein Web-Restore wird angeboten.</p>
        <button type="button" onClick={()=>void refreshBackupCatalog()}>Übersicht aktualisieren</button>
      </div>}
      {profileRole==="admin" && active === "smtp" && <div>
        <h3>SMTP- und Einmalcodeprüfung</h3>
        {config ? <dl>
          <dt>SMTP-Konfiguration</dt><dd>{config.smtp_configured ? "Konfiguriert, Versand noch zu prüfen" : "Unvollständig"}</dd>
          <dt>SMTP-TLS-Modus</dt><dd>{config.smtp_tls_mode || "STARTTLS (Standard)"}</dd>
          <dt>OTP-Geheimnis</dt><dd>{config.otp_enabled ? "Hinterlegt" : "Fehlt"}</dd>
        </dl> : <p>Konfiguration wird geladen.</p>}
        <button disabled={busy || !config?.smtp_configured} onClick={() => void smtpTest()}>Test-E-Mail an mein Adminkonto senden</button>
        {smtpStatus && <p role="status">{smtpStatus}</p>}
        <p className="caption">Maximal drei SMTP-Tests je 15 Minuten. Der Testcode kann keine Anmeldung freischalten.</p>
      </div>}
      {active === "security" && <div>
        <h3>Automatische Sicherheitsalarme</h3>
         <p>Nach einer Rate-Limit-Sperre beim Adminlogin wird höchstens ein Alarm pro Stunde an ein durch eine vollständige Anmeldung bestätigtes Adminkonto versendet. Die tatsächliche Mailzustellung muss beim SMTP-Anbieter geprüft werden.</p>
         {securityAlerts.length ? <div className="table-wrap"><table><thead><tr><th>Zeit</th><th>Alarmversand</th></tr></thead><tbody>
           {securityAlerts.map((alert, i) => <tr key={i}>
             <td>{new Date(alert.at).toLocaleString("de-DE")}</td>
             <td>{alert.status === "sent" ? "An SMTP übergeben" : alert.status === "failed" ? "Versand fehlgeschlagen" : alert.status === "no_recipient" ? "Kein bestätigter Empfänger" : "In Bearbeitung"}</td>
           </tr>)}
         </tbody></table></div> : <p>Bisher keine Rate-Limit-Sicherheitsalarme protokolliert.</p>}
         <h3>Letzte Sicherheitsereignisse</h3>
        {audit.length === 0 ? <p>Keine Ereignisse verfügbar.</p> : <div className="table-wrap"><table>
          <thead><tr><th>Zeit</th><th>Ereignis</th></tr></thead>
          <tbody>{audit.map((e,i) => <tr key={i}><td>{new Date(e.at).toLocaleString("de-DE")}</td><td>{e.type}</td></tr>)}</tbody>
        </table></div>}
      </div>}
    </> : phase === "passkey" ? <>
      <h2>Passkey-Bestätigung</h2><p>Passwort und E-Mail-Code wurden geprüft. Bestätige jetzt die Anmeldung mit deinem registrierten Passkey oder Sicherheitsschlüssel.</p>
      <div className="actions"><button className="primary" type="button" disabled={busy} onClick={()=>void finishPasskeyLogin()}>Mit Passkey bestätigen</button><button disabled={busy} type="button" onClick={()=>{setPendingPasskey(undefined);beginAdminLogin();setPhase("login");}}>Anmeldung abbrechen</button></div>
    </> : phase === "activation" ? <>
      <h2>Admin-Einladung annehmen</h2>
      <p>Gib die Einladungskennung und den achtstelligen Code aus der E-Mail ein. Die Einladung läuft nach zehn Minuten ab. Es wird kein Passwort per E-Mail versendet.</p>
      <form className="admin-form" onSubmit={(event)=>void activateInvitation(event)}>
        <label>Einladungskennung<input required minLength={64} maxLength={64} pattern="[a-fA-F0-9]{64}"
          autoComplete="off" value={activationId} onChange={(e)=>setActivationId(e.target.value)}/></label>
        <label>Einmalcode der Einladung<input required inputMode="numeric" pattern="[0-9]{8}" minLength={8} maxLength={8}
          autoComplete="one-time-code" value={activationCode} onChange={(e)=>setActivationCode(e.target.value)}/></label>
        <label>Eigenes Passwort (mindestens 12 Zeichen)<input required type="password" minLength={12} maxLength={1024}
          autoComplete="new-password" value={activationPassword} onChange={(e)=>setActivationPassword(e.target.value)}/></label>
        <label>Passwort wiederholen<input required type="password" minLength={12} maxLength={1024}
          autoComplete="new-password" value={activationRepeat} onChange={(e)=>setActivationRepeat(e.target.value)}/></label>
        <div className="actions">
          <button disabled={busy} className="primary" type="submit">Einladung aktivieren</button>
          <button type="button" onClick={()=>{setPhase("login");setError("");}}>Zur Anmeldung</button>
        </div>
      </form>
    </> : <>
      <h2>Administrationszugang</h2>
      <p>{phase === "login"
        ? "Melde dich mit deinem persönlichen Administratorkonto an. Danach wird ein einmaliger Code per E-Mail angefordert."
        : "Gib den achtstelligen Code aus deiner Admin-E-Mail ein. Er ist maximal fünf Minuten gültig."}</p>
      <form onSubmit={(event) => void submit(event)} className="admin-form">
        {phase === "login" ? <>
          <label>E-Mail-Adresse<input type="email" autoComplete="username" required maxLength={254} value={email} onChange={(e)=>setEmail(e.target.value)} /></label>
          <label>Passwort<input type="password" autoComplete="current-password" required value={password} onChange={(e)=>setPassword(e.target.value)} /></label>
        </> : <label>Einmalcode<input inputMode="numeric" autoComplete="one-time-code" minLength={8} maxLength={8} pattern="[0-9]{8}" required value={code} onChange={(e)=>setCode(e.target.value)} /></label>}
        <div className="actions">
          <button className="primary" type="submit" disabled={busy}>{busy ? "Prüfe …" : phase === "login" ? "Code anfordern" : "Anmeldung abschließen"}</button>
          {phase === "code" && <button type="button" onClick={()=>{setPhase("login");setCode("");setChallenge("");}}>Zurück</button>}
        </div>
      </form>
      {phase === "login" && <button type="button" onClick={()=>{setPhase("activation");setError("");}}>Ich habe eine Einladung erhalten</button>}
      <p className="caption">E-Mail-Einmalcodes sind eine zusätzliche Überprüfung, aber kein phishing-resistenter zweiter Authentifizierungsfaktor.</p>
    </>}
    {accountNotice && <p role="status">{accountNotice}</p>}
    {error && <p role="alert" className="error">{error}</p>}
  </section>;
}
