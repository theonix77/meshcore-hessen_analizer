import { apiBase } from "./apiPaths";

// The backend's public routes do not require an existing admin session.
// Step-up and email confirmation DO require one, even though invalid codes
// also return HTTP 401. Distinguish these replies by their documented bodies.
const publicOperations = new Set(["login", "verify", "accounts/activate", "passkeys/login"]);
const invalidProof401: Record<string,string> = {
  "step-up/request": "Bestätigung fehlgeschlagen",
  "step-up/verify": "Code ungültig oder abgelaufen",
  "email/confirm": "Code ungültig oder abgelaufen",
  "passkeys/register/finish": "Passkey-Nachweis ungültig oder abgelaufen",
};
export const ADMIN_SESSION_ENDED = "meshcore-admin-session-ended";
export type SessionEndReason = "expired" | "logout";
export class StaleAdminRequest extends Error {
  constructor() { super("Veraltete Admin-Anfrage verworfen."); }
}
let epoch = 0;
let authenticated = false;

/** Every session transition invalidates results of all older requests. */
export function beginAdminLogin() { epoch++; authenticated = false; }
export function acceptAdminSession() { epoch++; authenticated = true; }
export function endAdminSession(reason:SessionEndReason) {
  epoch++; authenticated = false;
  window.dispatchEvent(new CustomEvent<SessionEndReason>(ADMIN_SESSION_ENDED, {detail:reason}));
}
export function isStaleAdminRequest(error:unknown):boolean {
  return error instanceof StaleAdminRequest;
}

/** All admin REST access, including binary backup downloads, goes through here. */
export async function adminApi<T>(
  path:string, init?:RequestInit, resultType:"json"|"blob"="json",
):Promise<T> {
  const started=epoch;
  let response:Response;
  try {
    response=await fetch(apiBase+"admin/"+path,{
      credentials:"same-origin",
      cache:"no-store",
      ...init,
      headers:{"Content-Type":"application/json",...init?.headers},
    });
  } catch(e) {
    if(started!==epoch) throw new StaleAdminRequest();
    throw e;
  }
  if (started!==epoch) throw new StaleAdminRequest();
  if (!response.ok) {
    const message=(response.status===401||response.status===403)
      ? (await response.text().catch(()=>"")).trim() : "";
    if (started!==epoch) throw new StaleAdminRequest();
    // A live downgrade/revocation may return 403 rather than 401. Only the
    // backend's explicit permission-denied responses invalidate the local
    // privileged view; CSRF and missing step-up grants must remain distinct.
    const permissionRevoked=response.status===403 && (
      message==="Nicht berechtigt" ||
      message==="Administrationsberechtigung nicht mehr vorhanden" ||
      message==="Keine Administrationsberechtigung"
    );
    if(permissionRevoked && authenticated){
      endAdminSession("expired");
      throw new StaleAdminRequest();
    }
    const proofRejected=invalidProof401[path]===message;
    if (response.status===401 && !publicOperations.has(path) && !proofRejected) {
      if (authenticated) {
        endAdminSession("expired");
        throw new StaleAdminRequest();
      }
      throw Error("Nicht angemeldet oder Sitzung abgelaufen.");
    }
    throw Error(
      proofRejected ? (path==="step-up/request"
        ? "Erneute Passwortbestätigung fehlgeschlagen."
        : "Bestätigungscode ungültig oder abgelaufen.") :
      response.status===401 ? "Anmeldedaten oder Einmalcode ungültig." :
      response.status===403 ? "Zugriff verweigert: Berechtigung, CSRF-Token oder Sicherheitsbestätigung prüfen." :
      response.status===429 ? "Zu viele Anfragen – später erneut versuchen." :
      response.status===503 ? "Der Admin-Dienst ist nicht verfügbar. Backend, MariaDB und SMTP prüfen." :
      "Anfrage fehlgeschlagen (HTTP "+response.status+")."
    );
  }
  // Parsing a successful JSON response or receiving a binary payload can
  // itself take time. Never return data from an older authenticated session.
  let data:unknown;
  try {
    data=await (resultType==="blob" ? response.blob() : response.json());
  } catch(e) {
    if(started!==epoch) throw new StaleAdminRequest();
    throw e;
  }
  if (started!==epoch) throw new StaleAdminRequest();
  return data as T;
}
