import { useEffect, useState, type FormEvent } from "react";

type Audit = { type: string; at: string };
type System = { status: string; database: string; uptime_seconds: number; recorded_starts: number };
async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch("/api/admin/" + path, {
    credentials: "same-origin",
    cache: "no-store",
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!response.ok) throw new Error(
    response.status === 401 ? "Nicht angemeldet oder Sitzung abgelaufen." :
    response.status === 429 ? "Zu viele Anfragen – später erneut versuchen." :
    response.status === 503 ? "Der Admin-Dienst ist nicht verfügbar. Backend, MariaDB und SMTP prüfen." :
    "Anfrage fehlgeschlagen (HTTP " + response.status + ")."
  );
  return response.json() as Promise<T>;
}
export function AdminPanel() {
  const [phase, setPhase] = useState<"login" | "code" | "session">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [challenge, setChallenge] = useState("");
  const [code, setCode] = useState("");
  const [csrf, setCsrf] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [system, setSystem] = useState<System>();
  const [audit, setAudit] = useState<Audit[]>([]);
  const [active, setActive] = useState<"status" | "security">("status");
  useEffect(() => {
    let cancelled = false;
    void api<{ status: string; csrf: string }>("session")
      .then((session) => { if (!cancelled && session.csrf) { setCsrf(session.csrf); setPhase("session"); } })
      .catch(() => { /* No authenticated session: show login without exposing details. */ });
    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    if (phase !== "session") return;
    void api<System>("system").then(setSystem).catch((e) => setError(String(e)));
    void api<{ events: Audit[] }>("audit").then((x) => setAudit(x.events)).catch((e) => setError(String(e)));
  }, [phase]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      if (phase === "login") {
        const result = await api<{ challenge: string }>("login", {
          method: "POST", body: JSON.stringify({ email, password }),
        });
        setPassword("");
        setChallenge(result.challenge);
        setPhase("code");
      } else {
        const result = await api<{ csrf: string }>("verify", {
          method: "POST", body: JSON.stringify({ challenge, code }),
        });
        setCsrf(result.csrf); setCode(""); setPhase("session");
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error));
    } finally { setBusy(false); }
  }
  async function logout() {
    setBusy(true); setError("");
    try {
      await api("logout", { method: "POST", headers: { "X-CSRF-Token": csrf }, body: "{}" });
      setCsrf(""); setSystem(undefined); setAudit([]); setPhase("login");
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error));
    } finally { setBusy(false); }
  }
  return <section className="panel admin-panel" aria-label="Administration">
    {phase === "session" ? <>
      <div className="admin-heading">
        <div><h2>Systemverwaltung</h2><p>Geschützter Bereich · nur für Administratoren</p></div>
        <button disabled={busy} onClick={() => void logout()}>Sicher abmelden</button>
      </div>
      <div className="actions" role="group" aria-label="Adminbereiche">
        <button aria-pressed={active === "status"} onClick={() => setActive("status")}>Systemstatus</button>
        <button aria-pressed={active === "security"} onClick={() => setActive("security")}>Sicherheitsereignisse</button>
      </div>
      {active === "status" && <div>
        <h3>Backend und Datenbank</h3>
        {system ? <dl>
          <dt>Status</dt><dd>{system.status}</dd>
          <dt>Datenbank</dt><dd>{system.database}</dd>
          <dt>Laufzeit</dt><dd>{system.uptime_seconds} Sekunden</dd>
          <dt>Registrierte Starts</dt><dd>{system.recorded_starts}</dd>
        </dl> : <p>Systeminformationen werden geladen.</p>}
      </div>}
      {active === "security" && <div>
        <h3>Letzte Sicherheitsereignisse</h3>
        {audit.length === 0 ? <p>Keine Ereignisse verfügbar.</p> : <div className="table-wrap"><table>
          <thead><tr><th>Zeit</th><th>Ereignis</th></tr></thead>
          <tbody>{audit.map((e,i) => <tr key={i}><td>{new Date(e.at).toLocaleString("de-DE")}</td><td>{e.type}</td></tr>)}</tbody>
        </table></div>}
      </div>}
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
      <p className="caption">E-Mail-Einmalcodes sind eine zusätzliche Überprüfung, aber kein phishing-resistenter zweiter Authentifizierungsfaktor.</p>
    </>}
    {error && <p role="alert" className="error">{error}</p>}
  </section>;
}
