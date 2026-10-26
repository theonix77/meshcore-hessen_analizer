import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { ADMIN_SESSION_ENDED, acceptAdminSession, adminApi, beginAdminLogin,
  endAdminSession, StaleAdminRequest } from "./adminApi";

beforeEach(()=>{
 vi.stubGlobal("window",new EventTarget());
 beginAdminLogin();
});
afterEach(()=>vi.unstubAllGlobals());

function reply(status:number,body:string){
 return new Response(body,{status,headers:{"Content-Type":"application/json"}});
}

for (const [path,body] of [
 ["step-up/request","Bestätigung fehlgeschlagen"],
 ["step-up/verify","Code ungültig oder abgelaufen"],
 ["email/confirm","Code ungültig oder abgelaufen"],
] as const) {
 it("ADMIN: fehlerhafter geschützter Nachweis "+path+" ist kein Session-Widerruf",async()=>{
  acceptAdminSession();
  const ended=vi.fn();
  window.addEventListener(ADMIN_SESSION_ENDED,ended);
  vi.stubGlobal("fetch",vi.fn().mockResolvedValueOnce(reply(401,body))
    .mockResolvedValueOnce(reply(200,'{"status":"ok"}')));
  await expect(adminApi(path,{method:"POST"})).rejects.toThrow(/fehlgeschlagen|ungültig/);
  expect(ended).not.toHaveBeenCalled();
  await expect(adminApi("system")).resolves.toEqual({status:"ok"});
 });
}

it("ADMIN: 401 auf geschützter API widerruft lokale Ansicht und alte Daten",async()=>{
 acceptAdminSession();
 const events:string[]=[];
 window.addEventListener(ADMIN_SESSION_ENDED,e=>{
  events.push((e as CustomEvent<string>).detail);
 });
 vi.stubGlobal("fetch",vi.fn().mockResolvedValue(reply(401,"Nicht angemeldet")));
 await expect(adminApi("system")).rejects.toBeInstanceOf(StaleAdminRequest);
 expect(events).toEqual(["expired"]);
});

it("ADMIN: alte JSON-Antwort nach Logout darf keine Systemdaten zurückgeben",async()=>{
 acceptAdminSession();
 let finish!: (value:Response)=>void;
 const delayed=new Promise<Response>(resolve=>{finish=resolve;});
 vi.stubGlobal("fetch",vi.fn().mockReturnValue(delayed));
 const pending=adminApi<{database:string}>("system");
 endAdminSession("logout");
 finish(reply(200,'{"database":"MariaDB/MySQL"}'));
 await expect(pending).rejects.toBeInstanceOf(StaleAdminRequest);
});

it("ADMIN: Backup-Binärantwort nach Sitzungswiderruf darf nicht ausgeliefert werden",async()=>{
 acceptAdminSession();
 let release!: (value:Blob)=>void;
 const delayedBlob=new Promise<Blob>(resolve=>{release=resolve;});
 const response={ok:true,status:200,blob:()=>delayedBlob};
 vi.stubGlobal("fetch",vi.fn().mockResolvedValue(response));
 const pending=adminApi<Blob>("backups/download",{method:"POST"},"blob");
 await Promise.resolve();
 endAdminSession("expired");
 release(new Blob(["private SQL"]));
 await expect(pending).rejects.toBeInstanceOf(StaleAdminRequest);
});

it("ADMIN: 403 bleibt von Sitzungswiderruf verschieden",async()=>{
 acceptAdminSession();
 const ended=vi.fn();
 window.addEventListener(ADMIN_SESSION_ENDED,ended);
 vi.stubGlobal("fetch",vi.fn().mockResolvedValue(reply(403,"CSRF-Schutz")));
 await expect(adminApi("accounts/role",{method:"POST"})).rejects.toThrow("CSRF");
 expect(ended).not.toHaveBeenCalled();
});

it("ADMIN: nach Widerruf eintreffender Netzwerkfehler wird als alte Anfrage verworfen",async()=>{
 acceptAdminSession();
 let rejectNetwork!: (error:Error)=>void;
 const delayed=new Promise<Response>((_,reject)=>{rejectNetwork=reject;});
 vi.stubGlobal("fetch",vi.fn().mockReturnValue(delayed));
 const pending=adminApi("system");
 endAdminSession("logout");
 rejectNetwork(Error("socket reset"));
 await expect(pending).rejects.toBeInstanceOf(StaleAdminRequest);
});
it("ADMIN: nach Logout verspätet fehlschlagendes JSON überschreibt den Anmeldestatus nicht",async()=>{
 acceptAdminSession();
 let rejectJSON!: (error:Error)=>void;
 const body=new Promise<unknown>((_,reject)=>{rejectJSON=reject;});
 vi.stubGlobal("fetch",vi.fn().mockResolvedValue({ok:true,status:200,json:()=>body}));
 const pending=adminApi("metrics");
 await Promise.resolve();
 endAdminSession("logout");
 rejectJSON(Error("invalid JSON"));
 await expect(pending).rejects.toBeInstanceOf(StaleAdminRequest);
});

it("ADMIN: MariaDB-Ausfall (503) sperrt Anfrage, aber widerruft nicht die gültige Session",async()=>{
 acceptAdminSession();
 const ended=vi.fn();
 window.addEventListener(ADMIN_SESSION_ENDED,ended);
 vi.stubGlobal("fetch",vi.fn()
   .mockResolvedValueOnce(reply(503,"Admin-Datenbank derzeit nicht verfügbar"))
   .mockResolvedValueOnce(reply(200,'{"status":"ok"}')));
 await expect(adminApi("system")).rejects.toThrow("nicht verfügbar");
 expect(ended).not.toHaveBeenCalled();
 await expect(adminApi("system")).resolves.toEqual({status:"ok"});
});

for (const message of ["Nicht berechtigt","Administrationsberechtigung nicht mehr vorhanden","Keine Administrationsberechtigung"]) {
 it("SERVER-403: Rollenentzug entfernt geschützte UI ("+message+")",async()=>{
  acceptAdminSession();
  const ended=vi.fn();
  window.addEventListener(ADMIN_SESSION_ENDED,ended);
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(reply(403,message)));
  await expect(adminApi("accounts/role",{method:"POST"})).rejects.toBeInstanceOf(StaleAdminRequest);
  expect(ended).toHaveBeenCalledOnce();
 });
}
it("SERVER-403: gültige Session bleibt bei fehlendem Step-up bestehen",async()=>{
 acceptAdminSession();
 const ended=vi.fn();
 window.addEventListener(ADMIN_SESSION_ENDED,ended);
 vi.stubGlobal("fetch",vi.fn()
  .mockResolvedValueOnce(reply(403,"Erneute Passwort- und E-Mail-Bestätigung erforderlich"))
  .mockResolvedValueOnce(reply(200,'{"status":"ok"}')));
 await expect(adminApi("accounts/role",{method:"POST"})).rejects.toThrow("CSRF-Token oder Sicherheitsbestätigung");
 expect(ended).not.toHaveBeenCalled();
 await expect(adminApi("system")).resolves.toEqual({status:"ok"});
});
