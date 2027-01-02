import { test, expect } from "@playwright/test";
test("Dashboard visuell", async ({ page }, info) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Dashboard", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: `test-results/dashboard-${info.project.name}.png`,
    fullPage: true,
  });
});
test("Navigation, ehrliche Leerzustände, keine Datenuploads", async ({
  page,
}) => {
  const uploads: string[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST") uploads.push(r.url());
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Dashboard", exact: true }),
  ).toBeVisible();
  for (const name of [
    "Mein Node",
    "Netzkarte",
    "Paketdecoder",
    "RF-Analyse",
    "Hashmatrix",
    "Hop-Test",
    "Paketmonitor",
    "Regionen & Routing",
    "Testhistorie",
    "Hilfe",
  ]) {
    await page
      .getByRole("navigation")
      .getByRole("link", { name, exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    expect(await page.locator("body").innerText()).not.toMatch(/observer/i);
  }
  await expect(page.getByRole("navigation").getByRole("link", {name:"Administration", exact:true})).toHaveCount(0);
  expect(uploads).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("Parser und History-Import ohne Geräteverbindung", async ({ page }) => {
  await page.goto("/#Regionen%20%26%20Routing");
  await page.getByLabel("Paket als Hex").fill("1101ab00");
  await page.getByRole("button", { name: "Analysieren", exact: true }).click();
  await expect(page.locator("pre")).toContainText("Flood");
  await page.getByLabel("Paket als Hex").fill("ffff");
  await page.getByRole("button", { name: "Analysieren", exact: true }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.goto("/#Testhistorie");
  await page.getByLabel("Datei lokal importieren").setInputFiles({
    name: "fixture.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        version: 1,
        tests: [
          {
            id: "fixture",
            at: "2026-10-19T12:00:00Z",
            route: [],
            status: "Zeitüberschreitung",
            detail: "Synthetische Testaufzeichnung, kein Hardwaretest.",
            firmware: "Test",
          },
        ],
      }),
    ),
  });
  await expect(
    page.getByRole("heading", { name: "Zeitüberschreitung" }),
  ).toBeVisible();
  await expect(
    page.getByText("Lokaler Import (nicht live verifiziert)", { exact: false }),
  ).toBeVisible();
});

test("Monitor lässt sich ohne Node pausieren und fortsetzen", async ({ page }) => {
  await page.goto("/#Paketmonitor");
  await page.getByRole("button", { name: "Anzeige anhalten" }).click();
  await expect(page.getByRole("status").filter({hasText:"Anzeige angehalten"})).toBeVisible();
  await page.getByRole("button", { name: "Anzeige fortsetzen" }).click();
  await expect(page.getByRole("button", { name: "Anzeige anhalten" })).toBeVisible();
});
test("Historische Paketwiedergabe übernimmt lokale Metadaten ohne Funkverkehr", async ({page},info)=>{
  const posts:string[]=[];
  page.on("request",r=>{if(r.method()==="POST")posts.push(r.url())});
  await page.goto("/#Paketmonitor");
  const base=Date.now()-180000;
  const event=(ms:number,hash:string)=>({at:new Date(base+ms).toISOString(),type:"Empfang",source:"Lokaler Companion",
    detail:"PRIVATE_MARKER",snr:-4.25,rssi:-92,packet:{route:"Direct",type:9,version:1,width:1,hashes:[],traceTarget:{width:1,hashes:[hash],forwardedSnrDb:[-2]},scopes:[],payloadBytes:10}});
  const replay=page.getByRole("region",{name:"Lokale historische Paketwiedergabe"});
  await expect(replay.getByRole("button",{name:/Momentaufnahme übernehmen/})).toBeDisabled();
  await page.getByLabel("Empfangsaufzeichnung importieren").setInputFiles({
    name:"packet-replay.json",mimeType:"application/json",
    buffer:Buffer.from(JSON.stringify({version:1,events:[event(120000,"bb"),event(0,"aa"),event(120000,"cc")]}))
  });
  await expect(replay.getByRole("button",{name:"Momentaufnahme übernehmen (3)"})).toBeEnabled();
  await replay.getByRole("button",{name:"Momentaufnahme übernehmen (3)"}).click();
  const table=replay.getByRole("table",{name:"Ereignisse am ausgewählten Wiedergabezeitpunkt"});
  await expect(table).toContainText("Import (nicht live verifiziert)");
  await expect(table).toContainText("aa");
  await expect(table).not.toContainText("PRIVATE_MARKER");
  await expect(table.locator("tbody tr")).toHaveCount(1);
  await table.getByRole("button",{name:"Paketdetails öffnen"}).click();
  await expect(page.locator("details.packet-entry[open]")).toHaveCount(1);
  await expect(page.locator("details.packet-entry[open]")).toContainText("aa");
  await page.getByLabel("Paketmonitor-Suche").fill("NICHT_IM_PUFFER");
  await expect(table.getByText("Nicht im aktuellen Filter/Puffer")).toBeVisible();
  await expect(table.getByRole("button",{name:"Paketdetails öffnen"})).toHaveCount(0);
  await page.getByLabel("Paketmonitor-Suche").fill("");
  await expect(table.getByRole("button",{name:"Paketdetails öffnen"})).toBeVisible();
  await replay.getByRole("button",{name:"Nächster Zeitpunkt"}).click();
  await expect(table.locator("tbody tr")).toHaveCount(2);
  await expect(table).toContainText("bb");
  await expect(table).toContainText("cc");
  expect(await table.locator("tbody tr").first().evaluate(row=>getComputedStyle(row).display)).toBe(info.project.name==="mobile"?"grid":"table-row");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await replay.screenshot({path:`test-results/packet-history-replay-${info.project.name}-light.png`,animations:"disabled"});
  await page.getByRole("button",{name:"Farbschema umschalten"}).click();
  await replay.screenshot({path:`test-results/packet-history-replay-${info.project.name}-dark.png`,animations:"disabled"});
  await page.getByRole("button",{name:"Farbschema umschalten"}).click();
  await replay.getByRole("button",{name:"Vorheriger Zeitpunkt"}).click();
  await expect(table.locator("tbody tr")).toHaveCount(1);
  await replay.getByLabel("Wiedergabetempo").selectOption("8");
  await replay.getByRole("button",{name:"Wiedergabe starten"}).click();
  await replay.getByRole("button",{name:"Wiedergabe pausieren"}).click();
  await replay.getByRole("button",{name:"Wiedergabe leeren"}).click();
  await expect(table).toHaveCount(0);
  await page.getByRole("button",{name:"Anzeige anhalten"}).click();
  await page.getByLabel("Empfangsaufzeichnung importieren").setInputFiles({name:"pause-history.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({version:1,events:[event(130000,"dd")]}))});
  await expect(replay.getByRole("button",{name:"Momentaufnahme übernehmen (3)"})).toBeEnabled();
  await replay.getByRole("button",{name:"Pausen-Ereignisse übernehmen (1)"}).click();
  await expect(table).toContainText("dd");
  await expect(table.locator("tbody tr")).toHaveCount(1);
  await expect(table.getByText("Nicht im aktuellen Filter/Puffer")).toBeVisible();
  await page.getByRole("button",{name:"Anzeige fortsetzen"}).click();
  await expect(replay.getByRole("button",{name:"Pausen-Ereignisse übernehmen (1)"})).toBeEnabled();
  await expect(table.getByRole("button",{name:"Paketdetails öffnen"})).toBeVisible();
  await replay.getByLabel("Wiedergabetempo").selectOption("0.25");
  await expect(replay.getByLabel("Wiedergabetempo")).toHaveValue("0.25");
  expect(posts).toEqual([]);
});

test("Hell ist Standard, Dunkel wird unabhängig vom Systemwunsch gespeichert", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Farbschema umschalten" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Farbschema umschalten" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("Administration ist ohne freigegebene Sitzung nur ein Anmeldeformular", async ({ page }) => {
  await page.goto("/#Administration");
  await expect(page.getByRole("heading", { name: "Administrationszugang" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Code anfordern" })).toBeVisible();
  await expect(page.getByText("Administratorkonten (nur Ansicht)")).toHaveCount(0);
  await expect(page.getByRole("region",{name:"Interne historische Observer-Wiedergabe"})).toHaveCount(0);
});

test("API-Pfade folgen dem Vite-Basispfad", async ({ page }) => {
  await page.goto("/#Hilfe");
  const requests: string[] = [];
  page.on("request", req => { if (req.url().includes("/api/status")) requests.push(req.url()); });
  await page.getByRole("button", { name: "Backend und Statusstream prüfen" }).click();
  expect(requests.some(url => new URL(url).pathname === "/api/status")).toBe(true);
});

test("Administration verlangt Code – Browser-Test mit eindeutig simuliertem Backend", async ({ page }, info) => {
  await page.route("**/api/admin/**", async (route) => {
    const req = route.request(), path = new URL(req.url()).pathname;
    const data = path.endsWith("/session") ? { status: "error" } :
      path.endsWith("/login") ? { challenge: "f".repeat(64) } :
      path.endsWith("/verify") ? { csrf: "c".repeat(64), status: "authenticated" } :
      path.endsWith("/system") ? { status: "ok", database: "MariaDB/MySQL", uptime_seconds: 15, recorded_starts: 1 } :
      path.endsWith("/accounts") ? { accounts: [] } :
      path.endsWith("/config") ? { smtp_configured: false, otp_enabled: true, smtp_tls_mode: "starttls",
        mqtt_enabled:false,mqtt_broker_configured:true,mqtt_tls_configured:true,
        observer_enabled:false,observer_identity_configured:true,managed_via:"admin_gui_2fa",
        runtime:{state:"deaktiviert",connected:false,received:0,updated_at:"2026-10-28T00:00:00Z"} } :
      { events: [] };
    await route.fulfill({ status: path.endsWith("/session") ? 401 : 200,
      contentType: "application/json", body: JSON.stringify(data) });
  });
  await page.goto("/#Administration");
  await expect(page.getByRole("heading", { name: "Administrationszugang" })).toBeVisible();
  await expect(page.getByText("Systemverwaltung")).toHaveCount(0);
  await page.getByLabel("E-Mail-Adresse").fill("admin@example.invalid");
  await page.getByLabel("Passwort").fill("nur-für-synthetischen-ui-test");
  await page.getByRole("button", { name: "Code anfordern" }).click();
  await expect(page.getByText("Gib den achtstelligen Code")).toBeVisible();
  await expect(page.getByText("Systemverwaltung")).toHaveCount(0);
  await page.getByLabel("Einmalcode").fill("12345678");
  await page.getByRole("button", { name: "Anmeldung abschließen" }).click();
  await expect(page.getByRole("heading", { name: "Systemverwaltung" })).toBeVisible();
  await expect(page.getByText("Vorbereitete Datendienste")).toBeVisible();
  await expect(page.getByText("Geschützte Admin-GUI mit erneuter E-Mail-Bestätigung")).toBeVisible();
  await expect(page.getByText("Deaktiviert", { exact:true })).toHaveCount(2);
  await page.screenshot({ path: `test-results/admin-synthetisch-${info.project.name}.png`, fullPage: true });
});

test("Sitzungsschutz benötigt nach Login erneut Passwort und Code (synthetisches Backend)", async ({ page }, info) => {
  let authenticated = false;
  let stepUpConfirmed = false;
  let revoked = false;
  await page.route("**/api/admin/**", async (route) => {
    const u = new URL(route.request().url()).pathname, method = route.request().method();
    let status = 200;
    let result: Record<string, unknown> = {};
    if (u.endsWith("/session")) {
      status = authenticated ? 200 : 401;
      result = { status: "authenticated", csrf: "c".repeat(64) };
    } else if (u.endsWith("/login")) result = { challenge: "f".repeat(64) };
    else if (u.endsWith("/verify") && !u.includes("step-up")) {
      authenticated = true; result = { csrf: "c".repeat(64), status: "authenticated" };
    } else if (u.endsWith("/step-up/request")) {
      result = { challenge: "a".repeat(64) };
    } else if (u.endsWith("/step-up/verify")) {
      stepUpConfirmed = true; result = { status: "confirmed" };
    } else if (u.endsWith("/sessions/revoke-other")) {
      if (stepUpConfirmed) { revoked = true; result = { other_sessions: 1, notice_sent: true }; }
      else { status = 403; result = { error: "Step-up erforderlich" }; }
    } else if (u.endsWith("/sessions") && method === "GET") {
      result = { sessions: [{current:true,created:"2026-10-19T10:00:00Z",seen:"2026-10-19T10:01:00Z",expires:"2026-10-19T18:00:00Z"}] };
    } else if (u.endsWith("/accounts")) result = { accounts: [] };
    else if (u.endsWith("/audit")) result = { events: [] };
    else if (u.endsWith("/config")) result = { smtp_configured:false,otp_enabled:true,
      mqtt_enabled:false,mqtt_broker_configured:false,mqtt_tls_configured:false,
      observer_enabled:false,observer_identity_configured:false,managed_via:"ssh_environment" };
    else if (u.endsWith("/system")) result = { status: "ok", database: "MariaDB/MySQL", uptime_seconds: 1, recorded_starts: 1 };
    else if (u.endsWith("/metrics")) result = { active_sessions: 2, audit_events: 1, service_starts: 1, pending_login_codes: 0, schema_version: 2 };
    await route.fulfill({ status, contentType:"application/json", body:JSON.stringify(result) });
  });
  await page.goto("/#Administration");
  await page.getByLabel("E-Mail-Adresse").fill("admin@example.invalid");
  await page.getByLabel("Passwort").fill("passwort-im-synthetischen-test");
  await page.getByRole("button", { name: "Code anfordern" }).click();
  await page.getByLabel("Einmalcode").fill("12345678");
  await page.getByRole("button", { name: "Anmeldung abschließen" }).click();
  await page.getByRole("button", { name: "Sitzungen" }).click();
  await expect(page.getByText("Meine Administratorsitzungen")).toBeVisible();
  await expect(page.getByRole("button", { name: "Andere Administratorsitzungen beenden" })).toHaveCount(0);
  await page.getByLabel("Passwort erneut eingeben").fill("sicheres-neues-passwort");
  await page.getByRole("button", { name: "E-Mail-Code zur Sicherheitsbestätigung anfordern" }).click();
  await expect(page.getByRole("button", { name: "Andere Administratorsitzungen beenden" })).toHaveCount(0);
  await page.getByLabel("Neuer achtstelliger E-Mail-Code").fill("12345678");
  await page.getByRole("button", { name: "Bestätigung abschließen" }).click();
  await page.getByRole("button", { name: "Andere Administratorsitzungen beenden" }).click();
  await expect(page.getByText("1 weitere Sitzung(en) wurden beendet", {exact:false})).toBeVisible();
  expect(revoked).toBe(true);
  await page.screenshot({path: `test-results/admin-sessions-synthetisch-${info.project.name}.png`,fullPage:true});
});

test("Admin-Passwortwechsel erzwingt nach Step-up eine neue Anmeldung (synthetisch)", async ({ page }) => {
  let authenticated = false;
  let changed = false;
  await page.route("**/api/admin/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    let status = 200;
    let result: Record<string, unknown> = {};
    if (path.endsWith("/session")) {
      status = 401;
    } else if (path.endsWith("/login")) result = {challenge:"f".repeat(64)};
    else if (path.endsWith("/verify") && !path.includes("step-up")) {
      authenticated = true; result = {status:"authenticated",csrf:"c".repeat(64)};
    } else if (path.endsWith("/step-up/request")) result = {challenge:"a".repeat(64)};
    else if (path.endsWith("/step-up/verify")) result = {status:"confirmed"};
    else if (path.endsWith("/password/change")) {
      changed = true; authenticated = false; result = {status:"password_changed",notice_sent:true};
    } else if (path.endsWith("/sessions")) result = {sessions:[]};
    else if (path.endsWith("/system")) result = {status:"ok",database:"MariaDB/MySQL",uptime_seconds:1,recorded_starts:1};
    else if (path.endsWith("/metrics")) result = {active_sessions:1,audit_events:2,service_starts:1,pending_login_codes:0,schema_version:2};
    else if (path.endsWith("/audit")) result = {events:[]};
    else if (path.endsWith("/accounts")) result = {accounts:[]};
    else if (path.endsWith("/config")) result = {smtp_configured:true,smtp_tls_mode:"starttls",otp_enabled:true,
      mqtt_enabled:false,mqtt_broker_configured:false,mqtt_tls_configured:false,
      observer_enabled:false,observer_identity_configured:false,managed_via:"ssh_environment"};
    await route.fulfill({status,contentType:"application/json",body:JSON.stringify(result)});
  });
  await page.goto("/#Administration");
  await page.getByLabel("E-Mail-Adresse").fill("admin@example.invalid");
  await page.getByLabel("Passwort", {exact:true}).fill("synthetische-eingabe");
  await page.getByRole("button",{name:"Code anfordern"}).click();
  await page.getByLabel("Einmalcode",{exact:true}).fill("12345678");
  await page.getByRole("button",{name:"Anmeldung abschließen"}).click();
  await page.getByRole("button",{name:"Sitzungen"}).click();
  await expect(page.getByRole("button",{name:"Passwort ändern und alle Sitzungen beenden"})).toHaveCount(0);
  await page.getByLabel("Passwort erneut eingeben").fill("erneute-synthetische-eingabe");
  await page.getByRole("button",{name:"E-Mail-Code zur Sicherheitsbestätigung anfordern"}).click();
  await page.getByLabel("Neuer achtstelliger E-Mail-Code").fill("12345678");
  await page.getByRole("button",{name:"Bestätigung abschließen"}).click();
  await page.getByLabel("Neues Passwort (mindestens 12 Zeichen)").fill("langes-neues-passwort-123");
  await page.getByLabel("Neues Passwort bestätigen").fill("langes-neues-passwort-123");
  await page.getByRole("button",{name:"Passwort ändern und alle Sitzungen beenden"}).click();
  await expect(page.getByRole("heading",{name:"Administrationszugang"})).toBeVisible();
  await expect(page.getByText("Passwort geändert. Alle Administratorsitzungen wurden beendet.",{exact:false})).toBeVisible();
  expect(changed).toBe(true);
  expect(authenticated).toBe(false);
});

test("Mobile Navigation verbirgt Admin-Einstieg auch beim direkten Aufruf", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#Administration");
  const active = page.getByRole("link", {name:/Administration/});
  await expect(active).toHaveCount(0);
  await expect(page.getByRole("heading", {name:"Administrationszugang"})).toBeVisible();
  await expect(page.getByRole("link", {name:"Node verbinden ↗"})).toHaveCount(0);
});

test("Neue Admin-Einladung kann ohne öffentliche Registrierung nur eingelöst werden", async ({page},info)=>{
 await page.goto("/#Administration");
 await page.getByRole("button",{name:"Ich habe eine Einladung erhalten"}).click();
 await expect(page.getByRole("heading",{name:"Admin-Einladung annehmen"})).toBeVisible();
 await expect(page.getByLabel("Einladungskennung")).toBeVisible();
 await expect(page.getByLabel("Einmalcode der Einladung")).toBeVisible();
 await expect(page.getByLabel("Eigenes Passwort (mindestens 12 Zeichen)")).toBeVisible();
 await page.screenshot({path:`test-results/admin-einladung-${info.project.name}.png`,fullPage:true});
 await page.getByRole("button",{name:"Zur Anmeldung"}).click();
 await expect(page.getByRole("heading",{name:"Administrationszugang"})).toBeVisible();
});

test("Historie zeigt belastbaren SNR-Vergleich ausschließlich aus gleichartigen Trace-Antworten", async ({page},info)=>{
  const keys=["a".repeat(64),"b".repeat(64)];
  const make=(id:string,at:string,snrs:number[])=>({
    id,at,route:keys,status:"Antwort empfangen",firmware:"v1.12.0",hashWidth:1,
    source:"Lokaler Companion",detail:"Synthetische Messdaten",
    reply:{tag:Number(id),auth:0,flags:0,hashes:["aa","bb","aa"],snrs,lastSnr:-8}
  });
  await page.addInitScript((data)=>{
    localStorage.setItem("meshcore-hessen-history-v1",JSON.stringify({version:1,tests:data}));
  },[make("1","2026-10-19T15:00:00.000Z",[-9,-8,-12]),
      make("2","2026-10-19T16:00:00.000Z",[-7,-8,-15])]);
  await page.goto("/#Testhistorie");
  const comparisons=page.locator('article.panel .actions input[type="checkbox"]');
  await expect(comparisons).toHaveCount(2);
  await comparisons.nth(0).check();
  await comparisons.nth(1).check();
  const section=page.getByRole("region",{name:"Trace-Vergleich"});
  await expect(section).toBeVisible();
  await expect(section.getByText("Die Hop-SNR-Werte stammen aus zwei passenden Trace-Antworten",{exact:false})).toBeVisible();
  await expect(section.getByRole("columnheader",{name:"Änderung (dB)"})).toBeVisible();
  const rows=section.getByRole("row");
  await expect(rows).toHaveCount(4); // Überschrift plus drei echte, vergleichbare Hop-Messwerte
  await expect(rows.nth(1).getByRole("cell").last()).toHaveText("+2");
  await expect(rows.nth(2).getByRole("cell").last()).toHaveText("0");
  await expect(rows.nth(3).getByRole("cell").last()).toHaveText("-3");
  await page.screenshot({path:`test-results/trace-vergleich-${info.project.name}.png`,fullPage:true});
});

test("Backupübersicht sperrt Downloads ohne Manifest auch nach Sicherheitsbestätigung",async({page},info)=>{
  await page.route("**/api/admin/**",async route=>{
    const path=new URL(route.request().url()).pathname;
    let status=200;
    let data:Record<string,unknown>={};
    if(path.endsWith("/session"))status=401;
    else if(path.endsWith("/login"))data={challenge:"a".repeat(64)};
    else if(path.endsWith("/verify")&&!path.includes("/step-up/"))data={csrf:"c".repeat(64),role:"admin"};
    else if(path.endsWith("/step-up/request"))data={challenge:"b".repeat(64)};
    else if(path.endsWith("/step-up/verify"))data={status:"confirmed"};
    else if(path.endsWith("/profile"))data={email:"owner@example.invalid",role:"admin"};
    else if(path.endsWith("/system"))data={status:"ok",database:"MariaDB/MySQL",uptime_seconds:3,recorded_starts:1};
    else if(path.endsWith("/metrics"))data={active_sessions:1,audit_events:0,service_starts:1,pending_login_codes:0,schema_version:5};
    else if(path.endsWith("/audit"))data={events:[]};
    else if(path.endsWith("/accounts"))data={accounts:[]};
    else if(path.endsWith("/invitations"))data={invitations:[]};
    else if(path.endsWith("/security-alerts"))data={alerts:[]};
    else if(path.endsWith("/config"))data={smtp_configured:false,otp_enabled:true,
      mqtt_enabled:false,mqtt_broker_configured:false,mqtt_tls_configured:false,
      observer_enabled:false,observer_identity_configured:false,managed_via:"ssh_environment"};
    else if(path.endsWith("/backups"))data={status:"verfügbar",backups:[
      {name:"ohne-manifest.sql",bytes:400,modified:"2026-10-20T08:00:00Z",format:"SQL-Datei (Inhalt nicht validiert)",integrity:"nicht_verifiziert"},
      {name:"mit-manifest.sql",bytes:400,modified:"2026-10-20T08:00:00Z",created_at:"2026-10-20T08:00:00Z",schema_version:5,format:"SQL-Datei mit privatem Betreiber-Manifest",integrity:"Prüfsumme vorhanden (noch nicht nachgerechnet)"}
    ]};
    await route.fulfill({status,contentType:"application/json",body:JSON.stringify(data)});
  });
  await page.goto("/#Administration");
  await page.getByLabel("E-Mail-Adresse").fill("owner@example.invalid");
  await page.getByLabel("Passwort",{exact:true}).fill("synthetisches-passwort");
  await page.getByRole("button",{name:"Code anfordern"}).click();
  await page.getByLabel("Einmalcode",{exact:true}).fill("12345678");
  await page.getByRole("button",{name:"Anmeldung abschließen"}).click();
  await page.getByRole("button",{name:"Datensicherungen"}).click();
  await expect(page.getByText("ohne-manifest.sql")).toBeVisible();
  await expect(page.getByText("mit-manifest.sql")).toBeVisible();
  await page.getByLabel("Mein Adminpasswort erneut eingeben").fill("synthetisches-passwort");
  await page.getByRole("button",{name:"Code für einen sicheren Download anfordern"}).click();
  await page.getByLabel("Achtstelliger E-Mail-Code").fill("12345678");
  await page.getByRole("button",{name:"Sicherheitsbestätigung abschließen"}).click();
  await expect(page.getByRole("button",{name:"Gültiges Manifest erforderlich"})).toBeDisabled();
  await expect(page.getByRole("button",{name:"Nach Bestätigung herunterladen"})).toBeEnabled();
  await page.screenshot({path:`test-results/backup-manifest-${info.project.name}.png`,fullPage:true});
});

test("MQTT und Observer werden nur nach Admin-Step-up sicher gespeichert",async({page},info)=>{
  let pausedStream:{send(message:string):void}|undefined;
  await page.routeWebSocket("**/api/admin/observer/stream*",ws=>{pausedStream=ws;});
  let saved: Record<string,unknown>|undefined;
  let gatewayEnabled=false;
  let gatewaySaved:Record<string,unknown>|undefined;
  const integrationConfig={smtp_configured:false,smtp_tls_mode:"starttls",otp_enabled:true,
    mqtt_enabled:false,mqtt_broker_configured:false,mqtt_tls_configured:false,
    observer_enabled:false,observer_identity_configured:false,broker_url:"",client_id:"",observer_id:"",topic_filter:"meshcore/+/packets",
    username_configured:false,password_configured:false,managed_via:"admin_gui_2fa",
    runtime:{state:"deaktiviert",connected:false,received:0,updated_at:"2026-10-28T12:00:00Z"}};
  await page.route("**/api/admin/**",async route=>{
    const request=route.request(); const path=new URL(request.url()).pathname;
    let status=200; let data:Record<string,unknown>={};
    if(path.endsWith("/session"))status=401;
    else if(path.endsWith("/login"))data={challenge:"a".repeat(64)};
    else if(path.endsWith("/verify")&&!path.includes("/step-up/"))data={csrf:"c".repeat(64),role:"admin"};
    else if(path.endsWith("/step-up/request"))data={challenge:"b".repeat(64)};
    else if(path.endsWith("/step-up/verify"))data={status:"confirmed"};
    else if(path.endsWith("/profile"))data={email:"owner@example.invalid",role:"admin"};
    else if(path.endsWith("/system"))data={status:"ok",database:"MariaDB/MySQL",uptime_seconds:3,recorded_starts:1};
    else if(path.endsWith("/metrics"))data={active_sessions:1,audit_events:0,service_starts:1,pending_login_codes:0,schema_version:6};
    else if(path.endsWith("/audit"))data={events:[]};
    else if(path.endsWith("/accounts"))data={accounts:[]};
    else if(path.endsWith("/invitations"))data={invitations:[]};
    else if(path.endsWith("/security-alerts"))data={alerts:[]};
    else if(path.endsWith("/backups"))data={status:"nicht konfiguriert",backups:[]};
    else if(path.endsWith("/observer/observations")&&new URL(request.url()).searchParams.get("limit")==="200"){
      const query=new URL(request.url()).searchParams;
      const before=query.get("before");
      if(query.has("history_from"))data={observations:[{id:"87",observer_id:"observer-exact-window",region:"HE",received_at:query.get("history_from"),packet_type:9,route_type:1,hash_size:1,path_hashes:["aa"]}],has_more:false,next_cursor:""};
      else data={observations:[{id:before?"9007199254740992":"9007199254740993",observer_id:before?"observer-older":"observer-newer",region:"HE",received_at:before?"2026-10-28T11:00:00Z":"2026-10-28T12:00:00Z",packet_fingerprint:"aabbccddeeff0011",packet_type:9,route_type:1,hash_size:1,path_hashes:["aa"]}],has_more:!before,next_cursor:before?"":"9007199254740993"};
    }
    else if(path.endsWith("/observer/observations"))data={observations:[{id:"1",observer_id:"observer-hessen",region:"HE",received_at:"2026-10-28T12:00:00Z",packet_fingerprint:"aabbccddeeff0011",packet_type:9,route_type:1,hash_size:1,path_hashes:["aa","bb"],rssi:-108,snr:4.5,raw_bytes:24,seen_by:2},{id:"4",observer_id:"observer-hessen",region:"HE",received_at:"2026-10-28T12:01:00Z",packet_fingerprint:"aabbccddeeff0044",packet_type:9,route_type:1,hash_size:1,path_hashes:["cc"],rssi:-94,snr:-2,raw_bytes:24,seen_by:1}],series:[],retention_days:30,has_more:false,next_cursor:""};
    else if(path.endsWith("/config/integrations")){
      if(request.method()==="PUT"){saved=request.postDataJSON();data={...integrationConfig,...saved,
        mqtt_broker_configured:true,mqtt_tls_configured:true,observer_identity_configured:true,
        username_configured:true,password_configured:true,runtime:{...integrationConfig.runtime,state:"verbinde"}};}
      else data=integrationConfig;
    } else if(path.endsWith("/config/gateway")){
      if(request.method()==="PUT"){gatewaySaved=request.postDataJSON();gatewayEnabled=gatewaySaved?.enabled===true;}
      data={enabled:gatewayEnabled,observer_ready:saved?.observer_enabled===true,region:gatewayEnabled?"HE":"",observer_id:gatewayEnabled?"gateway-test":"",source_id:"",lease_active:false,last_seen:null};
    } else if(path.endsWith("/config"))data=integrationConfig;
    await route.fulfill({status,contentType:"application/json",body:JSON.stringify(data)});
  });
  await page.goto("/#Administration");
  await page.getByLabel("E-Mail-Adresse").fill("owner@example.invalid");
  await page.getByLabel("Passwort",{exact:true}).fill("synthetisches-passwort");
  await page.getByRole("button",{name:"Code anfordern"}).click();
  await page.getByLabel("Einmalcode",{exact:true}).fill("12345678");
  await page.getByRole("button",{name:"Anmeldung abschließen"}).click();
  await page.getByRole("button",{name:"MQTT & Observer"}).click();
  await expect(page.getByRole("table",{name:"Interne Observer-Empfangsauswertung"})).toContainText("observer-hessen");
  await expect(page.getByRole("table",{name:"Interne Observer-Empfangsauswertung"})).not.toContainText("mqtt-secret");
  const observerReplay=page.getByRole("region",{name:"Interne historische Observer-Wiedergabe"});
  await observerReplay.getByRole("button",{name:"Momentaufnahme übernehmen (2)"}).click();
  const replayTable=observerReplay.getByRole("table",{name:"Ereignisse am ausgewählten Wiedergabezeitpunkt"});
  await expect(replayTable).toContainText("observer-hessen");
  await expect(replayTable).toContainText("Server-Empfangszeit");
  await expect(replayTable).not.toContainText("mqtt-secret");
  await expect(replayTable.getByRole("button",{name:"Empfangsbeleg öffnen #1"})).toBeVisible();
  await expect(replayTable).toContainText("aa → bb");
  await observerReplay.getByRole("button",{name:"Gefilterte Serverhistorie laden (bis 1.000)"}).click();
  await expect(observerReplay.getByRole("status")).toContainText("2 gespeicherte Empfangsbelege geladen");
  await expect(replayTable).toContainText("observer-older");
  await expect(replayTable.getByRole("button",{name:"Empfangsbeleg öffnen #9007199254740992"})).toBeVisible();
  const from=new Date(Date.now()-3*3600000).toISOString().slice(0,16),to=new Date(Date.now()-2*3600000).toISOString().slice(0,16);
  await observerReplay.getByLabel("Historie von (UTC)").fill(from);
  await observerReplay.getByLabel("Historie bis (UTC)").fill(to);
  const exactRequest=page.waitForRequest(r=>r.url().includes("/observer/observations")&&new URL(r.url()).searchParams.get("history_from")===from+":00.000Z");
  await observerReplay.getByRole("button",{name:"Zeitfenster laden"}).click();
  expect(new URL((await exactRequest).url()).searchParams.get("history_to")).toBe(to+":00.000Z");
  await expect(replayTable).toContainText("observer-exact-window");
  await expect(replayTable.getByRole("button",{name:"Empfangsbeleg öffnen #87"})).toBeVisible();
  await observerReplay.getByRole("button",{name:"Momentaufnahme übernehmen (2)"}).click();
  await expect(replayTable).toContainText("aa → bb");
  expect(await replayTable.locator("tbody tr").first().evaluate(row=>getComputedStyle(row).display)).toBe(info.project.name==="mobile"?"grid":"table-row");
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await observerReplay.screenshot({path:`test-results/observer-history-replay-${info.project.name}-light.png`,animations:"disabled"});
  await page.getByRole("button",{name:"Farbschema umschalten"}).click();
  await observerReplay.screenshot({path:`test-results/observer-history-replay-${info.project.name}-dark.png`,animations:"disabled"});
  await page.getByRole("button",{name:"Farbschema umschalten"}).click();
  await expect.poll(()=>Boolean(pausedStream)).toBe(true);
  await page.getByRole("button",{name:"Liveanzeige pausieren"}).click();
  await expect(page.getByRole("region",{name:"Observer-Echtzeitstatus"})).toContainText("Liveanzeige pausiert");
  const pausedFrame=JSON.stringify({kind:"observation",id:"2",observer_id:"observer-pause",region:"HE",received_at:new Date(Date.now()-2000).toISOString(),packet_fingerprint:"aabbccddeeff0022",packet_type:9,route_type:1,hash_size:1,path_hashes:["dd"],snr:-4.25,rssi:-88,raw_bytes:24});
  pausedStream!.send(pausedFrame);pausedStream!.send(pausedFrame);
  await observerReplay.getByRole("button",{name:"Pausen-Ereignisse übernehmen (1)"}).click();
  await expect(replayTable).toContainText("observer-pause");
  await expect(replayTable.locator("tbody tr")).toHaveCount(1);
  await expect(replayTable.getByRole("button",{name:"Empfangsbeleg öffnen #2"})).toBeVisible();
  await expect(page.getByRole("table",{name:"Interne Observer-Empfangsauswertung"})).not.toContainText("observer-pause");
  await page.getByRole("button",{name:"Liveanzeige fortsetzen"}).click();
  await expect(observerReplay.getByRole("button",{name:"Pausen-Ereignisse übernehmen (1)"})).toBeEnabled();
  await page.getByLabel("Mein Passwort").fill("synthetisches-passwort");
  await page.getByRole("button",{name:"E-Mail-Code anfordern"}).click();
  await page.getByLabel("E-Mail-Einmalcode").fill("12345678");
  await page.getByRole("button",{name:"Bestätigen"}).click();
  await page.getByLabel("MQTT aktivieren").check();
  await page.getByLabel("Observer aktivieren").check();
  await page.getByLabel("Broker (bis zu vier, je Zeile nur mqtts://)").fill("mqtts://broker.example.invalid:8883");
  await page.getByLabel("Client-ID").fill("meshcore-hessen-r1");
  await page.getByLabel("Freigegebene Observer-Kennungen (kommagetrennt)").fill("observer-hessen");
  await page.getByLabel("Topic-Filter").fill("meshcore/hessen/packets");
  await page.getByLabel("TLS-CA-Zertifikat").fill("-----BEGIN CERTIFICATE-----\nTEST\n-----END CERTIFICATE-----");
  await page.getByLabel("MQTT-Benutzer").fill("mqtt-user");
  await page.getByLabel("MQTT-Passwort").fill("mqtt-secret");
  await page.getByRole("button",{name:"Sicher speichern"}).click();
  await expect(page.getByText("Konfiguration wurde verschlüsselt gespeichert",{exact:false})).toBeVisible();
  expect(saved).toMatchObject({mqtt_enabled:true,observer_enabled:true,broker_url:"mqtts://broker.example.invalid:8883",
    username:"mqtt-user",password:"mqtt-secret"});
  await expect(page.getByLabel("MQTT-Passwort")).toHaveCount(0);
  await expect(page.getByText("Bestätige zuerst deine Identität.")).toBeVisible();
  const gateway=page.getByRole("region",{name:"Raspberry-Pi-Gateway"});
  await expect(gateway).toContainText("Freigabe: Deaktiviert");
  await expect(gateway.getByRole("button",{name:"Gateway freigeben"})).toHaveCount(0);
  const confirmGateway=async()=>{
    await page.getByLabel("Mein Passwort").fill("synthetisches-passwort");
    await page.getByRole("button",{name:"E-Mail-Code anfordern"}).click();
    await page.getByLabel("E-Mail-Einmalcode").fill("12345678");
    await page.getByRole("button",{name:"Bestätigen"}).click();
  };
  await confirmGateway();
  await gateway.getByLabel("Gateway-Region").fill("HE");
  await gateway.getByLabel("Gateway-Observer-Kennung").fill("gateway-test");
  await gateway.getByLabel("Neues Gateway-Token").fill("a".repeat(64));
  await gateway.getByRole("button",{name:"Gateway freigeben"}).click();
  await expect(gateway).toContainText("Freigabe: Aktiv");
  expect(gatewaySaved).toMatchObject({enabled:true,region:"HE",observer_id:"gateway-test",token:"a".repeat(64)});
  await expect(gateway.getByLabel("Neues Gateway-Token")).toHaveCount(0);
  await gateway.screenshot({path:`test-results/gateway-admin-${info.project.name}.png`,animations:"disabled"});
  await confirmGateway();
  await gateway.getByRole("button",{name:"Gateway widerrufen"}).click();
  await expect(gateway).toContainText("Freigabe: Deaktiviert");
  expect(gatewaySaved).toMatchObject({enabled:false,token:""});
  await confirmGateway();
  await page.getByLabel("MQTT aktivieren").uncheck();
  await page.getByLabel("Observer ausschließlich über HTTPS-Gateway freigeben").check();
  await page.getByLabel("Broker (bis zu vier, je Zeile nur mqtts://)").fill("");
  await page.getByLabel("Client-ID").fill("");
  await page.getByLabel("Topic-Filter").fill("meshcore/+/observer-hessen/packets");
  const gatewayOnlyForm=page.locator("form.admin-form").filter({has:page.getByRole("button",{name:"Sicher speichern"})});
  await gatewayOnlyForm.screenshot({path:`test-results/gateway-admin-only-${info.project.name}-light.png`,animations:"disabled"});
  await page.getByRole("button",{name:"Farbschema umschalten"}).click();
  await gatewayOnlyForm.screenshot({path:`test-results/gateway-admin-only-${info.project.name}-dark.png`,animations:"disabled"});
  await page.getByRole("button",{name:"Farbschema umschalten"}).click();
  await page.getByRole("button",{name:"Sicher speichern"}).click();
  await expect(page.getByText("Konfiguration wurde verschlüsselt gespeichert",{exact:false})).toBeVisible();
  expect(saved).toMatchObject({mqtt_enabled:false,observer_enabled:true,observer_gateway_only:true,broker_url:"",client_id:""});
  await expect(gateway).toContainText("Freigabe: Deaktiviert");

});

test("Kartenfilter bleiben lokal und weisen unbekannte Beobachtungszeiten ausdrücklich aus",async ({page})=>{
 await page.goto("/#Hop-Test");
 await expect(page.getByLabel("Karten-Stationstyp")).toBeVisible();
 await expect(page.getByLabel("Karten-Beobachtungszeit")).toBeVisible();
 await page.getByLabel("Karten-Stationstyp").selectOption("repeater");
 await page.getByLabel("Karten-Beobachtungszeit").selectOption("unbekannt");
 await expect(page.getByText("Zuletzt gesehen ist keine aktuelle Erreichbarkeitsbestätigung.",{exact:false})).toBeVisible();
 await expect(page.getByText("0 Station(en) mit verwendbarer Koordinate von 0 passenden Kontakten.",{exact:false})).toBeVisible();
});

test("Paketmonitor filtert Import, Zeitraum, Kennungen und exportiert nur sichtbare Ereignisse",async({page},info)=>{
 const now=Date.now();
 const at=(ago:number)=>new Date(now-ago).toISOString();
 const packet=(hash:string)=>({route:"Flood",type:2,version:1,width:2,hashes:[hash],scopes:[],payloadBytes:0});
 const payload=JSON.stringify({version:1,events:[
  {id:"a",at:at(10*60_000),type:"Empfang",source:"Lokaler Companion",detail:"A",packet:packet("aabb")},
  {id:"b",at:at(3*3_600_000),type:"Empfang",source:"Lokaler Companion",detail:"B",packet:packet("bbcc")},
  {id:"c",at:at(9*86_400_000),type:"Empfang",source:"Lokaler Companion",detail:"C",packet:packet("ccdd")}
 ]});
 await page.goto("/#Paketmonitor");
 await page.getByLabel("Empfangsaufzeichnung importieren").setInputFiles({name:"events.json",mimeType:"application/json",buffer:Buffer.from(payload)});
 await expect(page.getByText("3 sichtbar von 3 vorhandenen Ereignissen.",{exact:false})).toBeVisible();
 await page.getByLabel("Paketmonitor-Zeitraum").selectOption("week");
 await expect(page.getByText("2 sichtbar von 3 vorhandenen Ereignissen.",{exact:false})).toBeVisible();
 await page.getByLabel("Paketmonitor-Zeitraum").selectOption("hour");
 await expect(page.getByText("1 sichtbar von 3 vorhandenen Ereignissen.",{exact:false})).toBeVisible();
 await page.getByLabel("Paketmonitor-Datenherkunft").selectOption("imported");
 await page.getByLabel("Paketmonitor-Ereignistyp").selectOption("Import");
 await page.getByLabel("Paketmonitor-Suche").fill("aabb");
 await expect(page.getByText("1 sichtbar von 3 vorhandenen Ereignissen.",{exact:false})).toBeVisible();
 const downloadPromise=page.waitForEvent("download");
 await page.getByRole("button",{name:"Sichtbare Ereignisse als JSON exportieren"}).click();
 const downloaded=await downloadPromise;
 const stream=await downloaded.createReadStream();
 let json="";
 for await (const part of stream) json+=part.toString();
 const exported=JSON.parse(json);
 expect(exported.events).toHaveLength(1);
 expect(exported.events[0].packet.hashes).toEqual(["aabb"]);
  expect(exported.events[0].packet.width).toBe(2);
  expect(exported.events[0].packet.scopes).toEqual([]);
  expect(exported.events[0].provenance).toBe("imported");
 await page.getByRole("button",{name:"Anzeige anhalten"}).click();
 await expect(page.getByText("Anzeige angehalten.",{exact:false})).toBeVisible();
 const newer=JSON.stringify({version:1,events:[{id:"new",at:at(1000),type:"Empfang",source:"Lokaler Companion",detail:"D",packet:packet("aabb")}]});
 await page.getByLabel("Empfangsaufzeichnung importieren").setInputFiles({name:"later.json",mimeType:"application/json",buffer:Buffer.from(newer)});
 await expect(page.getByText("Anzeige angehalten.",{exact:false})).toBeVisible();
 await expect(page.getByRole("status").filter({hasText:"sichtbar von"})).toContainText("von 3 vorhandenen");
 await page.getByRole("button",{name:"Anzeige fortsetzen"}).click();
 await expect(page.getByText("2 sichtbar von 4 vorhandenen Ereignissen.",{exact:false})).toBeVisible();
 await page.getByRole("button",{name:"Alle Filter zurücksetzen"}).click();
 await expect(page.getByText("4 sichtbar von 4 vorhandenen Ereignissen.",{exact:false})).toBeVisible();
 await page.screenshot({path:"test-results/monitor-filter-"+info.project.name+".png",fullPage:true});
});

test("Karte ohne Companion erfindet weder Datenquelle noch Stationsstatus",async({page},info)=>{
 await page.goto("/#Hop-Test");
 await expect(page.getByLabel("Karten-Stationstyp")).toBeVisible();
 await expect(page.getByLabel("Karten-Beobachtungszeit")).toBeVisible();
 await expect(page.getByLabel("Karten-Datenquelle")).toHaveCount(0);
 await page.getByLabel("Karten-Stationstyp").selectOption("repeater");
 await page.getByLabel("Karten-Beobachtungszeit").selectOption("24h");
 await expect(page.getByText("Keine lokalen Kontakte mit diesen Filtern.",{exact:false})).toBeVisible();
 await expect(page.getByLabel("Karten-Station suchen")).toBeVisible();
 await expect(page.getByRole("button",{name:"Repeater für Hop-Test übernehmen"})).toHaveCount(0);
 await page.screenshot({path:"test-results/map-ohne-daten-"+info.project.name+".png",fullPage:true});
});

test("DATA-03: ein importierter Trace zählt nicht als bestätigte Funkantwort",async ({page})=>{
 await page.goto("/#Testhistorie");
 await page.getByLabel("Datei lokal importieren").setInputFiles({
  name:"history.json",mimeType:"application/json",
  buffer:Buffer.from(JSON.stringify({version:1,tests:[{
   id:"import-sample",at:new Date().toISOString(),route:[],
   status:"Antwort empfangen",firmware:"Unbekannt",detail:"Testdaten",
   source:"Lokaler Import (nicht live verifiziert)",provenance:"imported",
   reply:{tag:3,auth:0,flags:0,hashes:[],snrs:[],lastSnr:-8}
  }]}))
 });
 await page.goto("/#Dashboard");
 await expect(page.locator(".metric").filter({hasText:"Lokal bestätigte Trace-Antworten"}).locator("strong")).toHaveText("0");
 await expect(page.locator(".metric").filter({hasText:"Importierte Trace-Ergebnisse"}).locator("strong")).toHaveText("1");
});

test("DATA-03: importiertes RX-Log erzeugt keinen lokalen Empfang im Stundenbalken",async({page})=>{
 await page.goto("/#Paketmonitor");
 await page.getByLabel("Empfangsaufzeichnung importieren").setInputFiles({
  name:"historic.json",mimeType:"application/json",
  buffer:Buffer.from(JSON.stringify({version:1,events:[{
   at:new Date().toISOString(),type:"Empfang",snr:-9,rssi:-91,firmware:"v1.14.1",
   protocolVersion:3,timeBasis:"browser-receipt",
   detail:"historischer Messwert"
  }]}))
 });
 await page.goto("/#Dashboard");
 await expect(page.getByText("Keine lokalen Funkereignisse mit passendem Zeitstempel")).toBeVisible();
 await expect(page.getByText("1 importiert",{exact:false})).toBeVisible();
});

test("UI-04: Dashboard, Hop-Test und Paketmonitor unterscheiden fehlende Live-Verbindung",async({page})=>{
 for(const path of ["Dashboard","Hop-Test","Paketmonitor","Mein Node"]){
  await page.goto("/#"+encodeURIComponent(path));
  await expect(page.getByRole("region",{name:"Lokaler Verbindungsstatus"})).toBeVisible();
  await expect(page.getByText("Keine aktive Live-Datenquelle.",{exact:false})).toBeVisible();
  await expect(page.getByText("Kein Verbindungstyp")).toBeVisible();
 }
});

test("UI-05: Demo nur nach Klick, sichtbar getrennt und ohne Eingriff in lokale Daten",async({page},info)=>{
 await page.goto("/");
 await expect(page.getByRole("button",{name:"Demomodus aktivieren"})).toBeVisible();
 await expect(page.getByRole("region",{name:"Ausdrückliche Demodaten"})).toHaveCount(0);
 await page.getByRole("button",{name:"Demomodus aktivieren"}).click();
 await expect(page.getByText("DEMOMODUS AKTIV",{exact:false})).toBeVisible();
 await expect(page.getByRole("region",{name:"Ausdrückliche Demodaten"})).toContainText("keine echten Messwerte");
 await expect(page.getByText("Keine aktive Live-Datenquelle.",{exact:false})).toBeVisible();
 await page.getByRole("link",{name:"Paketmonitor"}).click();
 await expect(page.getByText("Noch keine Empfangsereignisse vorhanden.")).toBeVisible();
 await expect(page.getByRole("region",{name:"Ausdrückliche Demodaten"})).toBeVisible();
 await page.getByRole("link",{name:"Testhistorie"}).click();
 await expect(page.getByText("Noch keine lokalen Tests.")).toBeVisible();
 await page.screenshot({path:`test-results/demo-${info.project.name}.png`,fullPage:true});
 await page.getByRole("button",{name:"Demo beenden"}).click();
 await expect(page.getByRole("region",{name:"Ausdrückliche Demodaten"})).toHaveCount(0);
 await page.getByRole("button",{name:"Demomodus aktivieren"}).click();
 await expect(page.getByRole("region",{name:"Ausdrückliche Demodaten"})).toBeVisible();
 await page.reload();
 await expect(page.getByRole("region",{name:"Ausdrückliche Demodaten"})).toHaveCount(0);
 await expect(page.getByRole("button",{name:"Demomodus aktivieren"})).toHaveAttribute("aria-pressed","false");
});

test("UI-05: Demo verändert gespeicherte Historie und echten JSON-Export nicht",async({page})=>{
  const original={version:1,tests:[{
    id:"real-existing-test",at:"2026-10-20T10:00:00.000Z",route:[],
    status:"Abgebrochen",firmware:"Unbekannt",source:"Vorher vorhandener Datensatz",
    detail:"Unveränderte lokale Historie"
  }]};
  await page.addInitScript((item)=>{
    localStorage.setItem("meshcore-hessen-history-v1",JSON.stringify(item));
  },original);
  await page.goto("/#Testhistorie");
  await expect(page.getByText("Importierte historische Testmetadaten ohne Freitext.")).toBeVisible();
  await expect(page.getByRole("region",{name:"Ausdrückliche Demodaten"})).toHaveCount(0);
  const before=await page.evaluate(()=>localStorage.getItem("meshcore-hessen-history-v1"));
  await page.getByRole("button",{name:"Demomodus aktivieren"}).click();
  await expect(page.getByRole("region",{name:"Ausdrückliche Demodaten"})).toBeVisible();
  await expect(page.getByText("Importierte historische Testmetadaten ohne Freitext.")).toBeVisible();
  await page.getByRole("link",{name:"Paketmonitor"}).click();
  await expect(page.getByRole("region",{name:"Ausdrückliche Demodaten"})).toBeVisible();
  await expect(page.getByText("Noch keine Empfangsereignisse vorhanden.")).toBeVisible();
  await page.getByRole("link",{name:"Testhistorie"}).click();
  const downloadPromise=page.waitForEvent("download");
  await page.getByRole("button",{name:"JSON exportieren"}).click();
  const file=await downloadPromise;
  const stream=await file.createReadStream();
  let buffer="";
  for await(const chunk of stream) buffer+=chunk.toString();
  const exported=JSON.parse(buffer);
  expect(exported.tests).toHaveLength(1);
  expect(exported.tests[0].id).toBe("real-existing-test");
  expect(JSON.stringify(exported)).not.toContain("Beispiel-Repeater");
  expect(await page.evaluate(()=>localStorage.getItem("meshcore-hessen-history-v1"))).toBe(before);
  await page.getByRole("button",{name:"Demo beenden"}).click();
  await page.reload();
  await expect(page.getByRole("region",{name:"Ausdrückliche Demodaten"})).toHaveCount(0);
  expect(await page.evaluate(()=>localStorage.getItem("meshcore-hessen-history-v1"))).toBe(before);
});

test("DATA-03/HOP-07: gespeicherter Antwortstatus mit unpassendem Tag erhält keine SNR-Bestätigung",async({page})=>{
 const key="ab".repeat(32);
 await page.addInitScript((k)=>{
  localStorage.setItem("meshcore-hessen-history-v1",JSON.stringify({version:1,tests:[{
   id:"17",at:"2026-10-21T10:00:00Z",route:[k],hashWidth:1,
   status:"Antwort empfangen",firmware:"v1.14.2",detail:"unvalidiert",
   source:"Lokaler Companion",provenance:"local",
   reply:{tag:18,auth:0,flags:0,hashes:["ab"],snrs:[-8],lastSnr:-7}
  }]}));
 },key);
 await page.goto("/#Dashboard");
 await expect(page.locator(".metric").filter({hasText:"Lokal bestätigte Trace-Antworten"}).locator("strong"))
  .toHaveText("0");
 await page.goto("/#Testhistorie");
 await expect(page.getByRole("heading",{name:"Antwort laut Datensatz – technisch nicht bestätigt"}))
  .toBeVisible();
 await expect(page.getByText("Antwort nicht validiert",{exact:false})).toBeVisible();
 await expect(page.getByRole("columnheader",{name:"Hop / Richtung"})).toHaveCount(0);
});

test("DATA-03: Stundenstatistik kennzeichnet Empfangs-SNR nicht als bestätigten Hop",async({page})=>{
 await page.goto("/#Dashboard");
 await expect(page.getByText("Empfangs-SNR am eigenen Node (nicht Hop-SNR, keine bestätigte Route)",{exact:false}))
  .toBeVisible();
});

test("UI-Navigation toleriert fehlerhaft kodierte URL-Fragmente",async({page})=>{
  const uncaught:string[]=[];
  page.on("pageerror",error=>uncaught.push(error.message));
  await page.goto("/#%zz");
  await expect(page.getByRole("heading",{name:"Dashboard",exact:true})).toBeVisible();
  await page.evaluate(()=>{location.hash="#%E0%A4%A";});
  await expect(page.getByRole("heading",{name:"Dashboard",exact:true})).toBeVisible();
  await page.goto("/#Hop-Test");
  await expect(page.getByRole("heading",{name:"Hop-Test",exact:true})).toBeVisible();
  expect(uncaught).toEqual([]);
});

test("RX-02: Browser kombiniert MeshCore-Pakettyp, Version und datensparsamen CSV-Export",async({page})=>{
 const at=new Date(Date.now()-60_000).toISOString();
 const make=(type:number,version:number,hash:string)=>({
  at,type:"Empfang",source:"Lokaler Companion",detail:"SYNTHETIC_PRIVATE_TEXT",
  packet:{route:"Flood",type,version,width:1,hashes:type===9&&version===1?[]:[hash],...(type===9&&version===1?{traceTarget:{width:1,hashes:[hash]}}:{}),scopes:[],payloadBytes:type===9&&version===1?10:1}
 });
 const payload={version:1,events:[make(9,1,"aa"),make(9,2,"bb"),make(2,1,"cc")]};
 await page.goto("/#Paketmonitor");
 await page.getByLabel("Empfangsaufzeichnung importieren").setInputFiles({
  name:"synthetic-packet-types.json",mimeType:"application/json",
  buffer:Buffer.from(JSON.stringify(payload))
 });
 await expect(page.getByText("3 sichtbar von 3 vorhandenen Ereignissen.",{exact:false})).toBeVisible();
 const packetFilter=page.getByLabel("Paketmonitor-Pakettyp");
 await packetFilter.selectOption("2:9");
 await expect(page.getByText("1 sichtbar von 3 vorhandenen Ereignissen.",{exact:false})).toBeVisible();
 await packetFilter.selectOption("1:9");
 await page.getByLabel("Paketmonitor-Ereignistyp").selectOption("Import");
 await page.getByLabel("Paketmonitor-Datenherkunft").selectOption("imported");
 await expect(page.getByText("1 sichtbar von 3 vorhandenen Ereignissen.",{exact:false})).toBeVisible();
 const pending=page.waitForEvent("download");
 await page.getByRole("button",{name:"Sichtbare Ereignisse als CSV exportieren"}).click();
 const download=await pending;
 const stream=await download.createReadStream();
 let text="";
 for await(const chunk of stream)text+=chunk.toString();
 expect(text).toContain("MeshCore-Pakettyp;Payload-Version;Routing;Pfad-Hashes");
 expect(text).toContain('"Trace (TRACE)";"1";"Flood";""');
 expect(text).toContain(';"aa";"1";""');
 expect(text).not.toContain("SYNTHETIC_PRIVATE_TEXT");
 expect(text.split("\r\n")).toHaveLength(2);
});

test("USB-Fixture: Geräte-ACK ist kein bestätigter Funkweg; Trace-Abbruch und Sendeintervall",async({page})=>{
 // Detect accidental transmission of local Node data to an HTTP endpoint.
 const posts:string[]=[];
 page.on("request",req=>{if(req.method()==="POST")posts.push(req.url());});
 await page.addInitScript(()=>{
  // Simulierter Companion mit Web-Serial-Rahmen. Es findet keine Funkübertragung statt.
  const key="ab"+"11".repeat(31);
  const queue:Uint8Array[]=[];
  let waiting:((value:{value?:Uint8Array;done:boolean})=>void)|undefined;
  let closed=false;
  let traceCommands=0;
  const enqueue=(payload:Uint8Array)=>{
    const framed=Uint8Array.from([62,payload.length&255,payload.length>>8,...payload]);
    if(waiting){const finish=waiting;waiting=undefined;finish({value:framed,done:false});}
    else queue.push(framed);
  };
  const reader={
    read:()=>queue.length?Promise.resolve({value:queue.shift(),done:false}):
      closed?Promise.resolve({done:true}):new Promise<{value?:Uint8Array;done:boolean}>(resolve=>{waiting=resolve;}),
    cancel:async()=>{closed=true;if(waiting){const finish=waiting;waiting=undefined;finish({done:true});}},
    releaseLock:()=>{}
  };
  const writer={
    write:async(framed:Uint8Array)=>{
      const cmd=framed.slice(3);
      queueMicrotask(()=>{
        if(cmd[0]===1){
          const self=new Uint8Array(80);self[0]=5;
          self.set(new TextEncoder().encode("Simulierter Node"),58);enqueue(self);
        }else if(cmd[0]===22){
          const device=new Uint8Array(80);device[0]=13;device[1]=3;
          device.set(new TextEncoder().encode("v1.12.0"),60);enqueue(device);
        }else if(cmd[0]===4){
          const contact=new Uint8Array(144);contact[0]=3;contact[1]=0xab;
          contact.fill(0x11,2,33);contact[33]=2;
          contact.set(new TextEncoder().encode("Simulierter Repeater"),100);
          enqueue(contact);
          // Synthetischer Empfangslog: Header vom Typ ADVERT, -10 dB / -95 dBm.
          // Kein dekodierter Nachrichtentext und kein Trace-Nachweis.
          enqueue(Uint8Array.from([136,0xd8,0xa1,0x11,0x01,0xab,0x00]));
          enqueue(Uint8Array.from([4]));
        }else if(cmd[0]===36){
          traceCommands++;
          const tag=new DataView(cmd.buffer,cmd.byteOffset,cmd.byteLength).getUint32(1,true);
          const ack=new Uint8Array(10);ack[0]=6;
          const v=new DataView(ack.buffer);v.setUint32(2,tag,true);v.setUint32(6,1000,true);
          enqueue(ack); // Nur Geräte-ACK, bewusst KEINE Funk-Trace-Antwort.
        }
      });
    },
    releaseLock:()=>{}
  };
  const port={
    readable:{getReader:()=>reader},writable:{getWriter:()=>writer},
    open:async()=>{},close:async()=>{},addEventListener:()=>{},removeEventListener:()=>{}
  };
  Object.defineProperty(navigator,"serial",{configurable:true,value:{requestPort:async()=>port}});
  Object.defineProperty(window,"__meshcoreSyntheticTraceCount",{get:()=>traceCommands,configurable:true});
  Object.defineProperty(window,"__meshcoreSyntheticKey",{value:key,configurable:true});
 });
 await page.goto("/#Mein%20Node");
 await page.getByRole("button",{name:"USB / Serial verbinden"}).click();
 await expect(page.getByText("Verbunden",{exact:true}).first()).toBeVisible();
 await page.getByRole("navigation").getByRole("link",{name:"Paketmonitor"}).click();
 await expect(page.getByText("2 sichtbar von 2 vorhandenen Ereignissen.",{exact:false})).toBeVisible();
 await page.getByLabel("Paketmonitor-Pakettyp").selectOption("1:4");
 await expect(page.getByText("1 sichtbar von 2 vorhandenen Ereignissen.",{exact:false})).toBeVisible();
 await expect(page.locator("summary").filter({hasText:"SNR -10 dB"})).toContainText("RSSI -95 dBm");
 await page.getByRole("navigation").getByRole("link",{name:"Hop-Test"}).click();
 const key=await page.evaluate(()=>(window as unknown as {__meshcoreSyntheticKey:string}).__meshcoreSyntheticKey);
 await page.getByLabel("Repeater auswählen").selectOption(key);
 await page.getByRole("button",{name:"Repeater zur Route hinzufügen"}).click();
 await expect(page.getByText("Lokale Route formal gültig.",{exact:false})).toBeVisible();
 await page.getByLabel("Ich möchte einen aktiven Funk-Test über meinen Node senden.").check();
 await page.getByRole("button",{name:"Einzeltest senden"}).click();
 await expect(page.getByRole("heading",{name:"An Gerät übergeben"})).toBeVisible();
 await expect(page.getByText("Gerät meldet Sendung; Funkantwort noch offen.")).toBeVisible();
 await expect(page.getByRole("heading",{name:"Antwort empfangen"})).toHaveCount(0);
 await page.getByRole("button",{name:"Warten abbrechen"}).click();
 await expect(page.getByRole("heading",{name:"Abgebrochen",exact:true})).toBeVisible();
 await page.getByLabel("Ich möchte einen aktiven Funk-Test über meinen Node senden.").check();
 await page.getByRole("button",{name:"Einzeltest senden"}).click();
 await expect(page.getByRole("alert")).toContainText("Mindestens 15 Sekunden");
 const sent=await page.evaluate(()=>(window as unknown as {__meshcoreSyntheticTraceCount:number}).__meshcoreSyntheticTraceCount);
 expect(sent).toBe(1);
 // AT-13: same in-memory Node instance, no navigation reload or fabricated radio reply.
 await page.getByRole("navigation").getByRole("link",{name:"Testhistorie"}).click();
 await expect(page.getByRole("heading",{name:"Abgebrochen",exact:true})).toBeVisible();
 const exportPending=page.waitForEvent("download");
 await page.getByRole("button",{name:"JSON exportieren"}).click();
 const archive=await exportPending;
 const stream=await archive.createReadStream();
 let json="";
 for await(const part of stream)json+=part.toString();
 const exported=JSON.parse(json);
 expect(exported.version).toBe(1);
 expect(exported.tests).toHaveLength(1);
 expect(exported.tests[0]).toMatchObject({
   status:"Abgebrochen",provenance:"local",route:[key]
 });
 expect(exported.tests[0].reply).toBeUndefined();
 expect(json).not.toContain("Gerät meldet Sendung; Funkantwort noch offen.");
 // AT-03: manual disconnect does not destroy local results or promote old RX as live.
 await page.getByRole("navigation").getByRole("link",{name:"Mein Node"}).click();
 await page.getByRole("button",{name:"Trennen"}).click();
 await expect(page.getByText("Nicht verbunden",{exact:true}).first()).toBeVisible();
 await page.getByRole("navigation").getByRole("link",{name:"Paketmonitor"}).click();
 await expect(page.getByText("Keine aktive Live-Datenquelle.",{exact:false})).toBeVisible();
 await page.getByRole("navigation").getByRole("link",{name:"Testhistorie"}).click();
 await expect(page.getByRole("heading",{name:"Abgebrochen",exact:true})).toBeVisible();
 expect(posts).toEqual([]);
});

test("TRACE-Historie: doppelte Archiv-IDs lassen sich einzeln auswählen",async({page})=>{
 const key="ab".repeat(32);
 const example=(at:string)=>({
   id:"duplicate",at,route:[key],hashWidth:1,status:"Abgebrochen",
   detail:"Synthetischer historischer Test ohne Funkantwort",firmware:"v1.12.0",
   source:"Lokaler Import (nicht live verifiziert)"
 });
 await page.goto("/#Testhistorie");
 await page.getByLabel("Datei lokal importieren").setInputFiles({
   name:"synthetic-duplicate-history.json",mimeType:"application/json",
   buffer:Buffer.from(JSON.stringify({version:1,tests:[
     example("2026-10-22T08:00:00Z"),example("2026-10-22T09:00:00Z")
   ]}))
 });
 const items=page.locator('article.panel .actions input[type="checkbox"]');
 await expect(items).toHaveCount(2);
 await items.nth(0).check();
 await expect(items.nth(0)).toBeChecked();
 await expect(items.nth(1)).not.toBeChecked();
 await items.nth(1).check();
 await expect(page.getByRole("region",{name:"Trace-Vergleich"})).toBeVisible();
 await page.getByRole("button",{name:"Historie löschen"}).click();
 await expect(page.getByRole("region",{name:"Trace-Vergleich"})).toHaveCount(0);
});

test("NET-02/HOP-01: synthetischer Node-Kontakt bleibt nach Zeitgrenze korrekt gefiltert und als Route wählbar",async({page})=>{
 // Synthetic Web Serial Companion; no actual radio reception or successful Trace.
 const fixed="2026-10-23T12:00:00.000Z";
 await page.clock.install({time:new Date(fixed)});
 await page.setViewportSize({width:390,height:844});
 await page.addInitScript(()=>{
   let pending:((item:{value?:Uint8Array;done:boolean})=>void)|undefined;
   const queue:Uint8Array[]=[];
   let closed=false;
   const push=(payload:Uint8Array)=>{
     const frame=Uint8Array.from([62,payload.length&255,payload.length>>8,...payload]);
     if(pending){const reply=pending;pending=undefined;reply({value:frame,done:false});}
     else queue.push(frame);
   };
   const reader={
     read:()=>queue.length?Promise.resolve({value:queue.shift(),done:false}):
       closed?Promise.resolve({done:true}):new Promise<{value?:Uint8Array;done:boolean}>(resolve=>{pending=resolve;}),
     cancel:async()=>{closed=true;if(pending){const reply=pending;pending=undefined;reply({done:true});}},
     releaseLock:()=>{}
   };
   const writer={
     write:async(raw:Uint8Array)=>{
       const cmd=raw.slice(3);
       queueMicrotask(()=>{
         if(cmd[0]===1){
           const self=new Uint8Array(80);self[0]=5;
           self.set(new TextEncoder().encode("Synthetischer Node"),58);
           push(self);
         }else if(cmd[0]===22){
           const device=new Uint8Array(80);device[0]=13;device[1]=3;
           device.set(new TextEncoder().encode("v1.12.0"),60);
           push(device);
         }else if(cmd[0]===4){
           const station=new Uint8Array(144);station[0]=3;station[1]=0xab;
           station.fill(0x11,2,33);station[33]=2;
           station.set(new TextEncoder().encode("Synthetischer Repeater"),100);
           const view=new DataView(station.buffer);
           const at=Date.parse("2026-10-22T12:01:00.000Z")/1000; // 60s margin for UI interaction
           view.setUint32(132,at,true);
           view.setInt32(136,50500000,true);
           view.setInt32(140,8500000,true);
           push(station);
           push(Uint8Array.from([4]));
         }
       });
     },
     releaseLock:()=>{}
   };
   const port={
     readable:{getReader:()=>reader},writable:{getWriter:()=>writer},
     open:async()=>{},close:async()=>{},addEventListener:()=>{},removeEventListener:()=>{}
   };
   Object.defineProperty(navigator,"serial",{configurable:true,
     value:{requestPort:async()=>port}});
 });
 await page.goto("/#Mein%20Node");
 await page.getByRole("button",{name:"USB / Serial verbinden"}).click();
 await expect(page.getByText("Verbunden",{exact:true}).first()).toBeVisible();
 // Client-side navigation is essential: page.goto would reconnect a fresh app.
 await page.getByRole("navigation").getByRole("link",{name:"Hop-Test"}).click();
 await page.getByLabel("Karten-Beobachtungszeit").selectOption("24h");
 await expect(page.getByText("1 Station(en) mit verwendbarer Koordinate von 1 passenden Kontakten.",{exact:false})).toBeVisible();
 const pane=page.locator(".leaflet-map-pane");
 await expect(page.locator(".network-map")).toBeVisible();
 await expect(pane).toBeAttached();
 await page.locator(".leaflet-control-zoom-in").click();
 await pane.evaluate(el=>el.setAttribute("data-kept-map","true"));
 await page.getByLabel("Karten-Station suchen").fill("Synthetischer Repeater");
 await page.getByRole("button",{name:/Synthetischer Repeater.*ab1111/}).click();
 await page.getByRole("button",{name:"Repeater für Hop-Test übernehmen"}).click();
 await expect(page.getByText("1 Ziel-Repeater",{exact:false})).toBeVisible();
 // Route changes must update overlays, not destroy the manually zoomed map.
 await expect(pane).toHaveAttribute("data-kept-map","true");
 await page.clock.fastForward(65000);
 await expect(page.getByText("0 Station(en) mit verwendbarer Koordinate von 0 passenden Kontakten.",{exact:false})).toBeVisible();
 await expect(pane).toHaveAttribute("data-kept-map","true");
 await expect(page.getByText("1 Ziel-Repeater",{exact:false})).toBeVisible();
 await page.getByLabel("Karten-Beobachtungszeit").selectOption("alle");
 await expect(page.getByText("1 Station(en) mit verwendbarer Koordinate von 1 passenden Kontakten.",{exact:false})).toBeVisible();
 await expect(page.getByRole("button",{name:"Kartenausschnitt auf sichtbare Stationen anpassen"})).toBeVisible();
 await expect(pane).toHaveAttribute("data-kept-map","true");
});

test("Lokale Analyzer-Einstellungen lassen sich ohne Backend importieren und unzulässige Daten werden abgewiesen", async ({page}) => {
  await page.goto("/#Mein%20Node");
  const file=page.getByLabel("Lokale Einstellungen importieren");
  await file.setInputFiles({
    name:"public-settings.json",mimeType:"application/json",
    buffer:Buffer.from(JSON.stringify({
      version:1,favoriteStations:["ab".repeat(32)],
      routes:[{name:"Lokale Route",keys:["ab".repeat(32)]}],
    })),
  });
  await expect(page.getByRole("status").filter({hasText:"Einstellungen lokal importiert"})).toBeVisible();
  await page.goto("/#Hop-Test");
  await page.getByText("Routenfavoriten auf diesem Gerät", {exact:true}).click();
  await expect(page.getByRole("button",{name:"Lokale Route laden"})).toBeVisible();
  await page.goto("/#Mein%20Node");
  await file.setInputFiles({
    name:"invalid.json",mimeType:"application/json",
    buffer:Buffer.from(JSON.stringify({version:1,favoriteStations:["SECRET"],routes:[]})),
  });
  await expect(page.getByRole("status").filter({hasText:"Ungültige Kennung"})).toBeVisible();
});

test("Hop-Test integriert eine durchsuchbare Repeaterauswahl und lokale Trace-Vorprüfung", async ({ page }) => {
  await page.goto("/#Hop-Test");
  const search = page.getByRole("textbox", { name: "Hop-Test Repeater suchen" });
  await expect(search).toBeVisible();
  await search.fill("DE-HE-GI");
  await expect(page.getByRole("combobox", { name: "Repeater auswählen" })).toBeVisible();
  await expect(page.getByLabel("Technische Route vor dem Sendetest")).toContainText("Wähle mindestens einen Ziel-Repeater");
  await expect(page.getByRole("button", { name: "Einzeltest senden" })).toBeDisabled();
});

test("ROUTE-05: Sollwerte separat erfassen, bewusst mit einem Import vergleichen und exportieren", async ({page}) => {
  await page.goto("/#Paketmonitor");
  await page.getByLabel("Empfangsaufzeichnung importieren").setInputFiles({
    name:"route05.json", mimeType:"application/json",
    buffer:Buffer.from(JSON.stringify({version:1,events:[{
      at:new Date().toISOString(),type:"Empfang",source:"Lokaler Companion",detail:"PRIVATE_MARKER",
      packet:{route:"Transport-Flood",type:4,version:1,width:2,hashes:["aabb","ccdd"],scopes:[4660,0],payloadBytes:1}
    }]}))
  });
  await page.getByRole("navigation").getByRole("link",{name:"Regionen & Routing",exact:true}).click();
  const panel=page.getByRole("article",{name:"Routing-Soll-Ist-Vergleich"});
  await panel.getByLabel("Erwartete Routingart").selectOption("Transport-Flood");
  await panel.getByLabel("Erwarteter Scope-Code (dezimal)").fill("4660");
  await panel.getByLabel("Erwartete Pfad-Hashfolge vergleichen").check();
  await panel.getByLabel("Erwartete Hashbreite").selectOption("2");
  await panel.getByLabel("Erwartete Pfad-Hashes (Hex, durch Leerzeichen getrennt)").fill("aabb ccdd");
  await expect(panel.getByRole("button",{name:"Sollangaben übernehmen"})).toBeDisabled();
  await panel.getByLabel("Ich bin zur Nutzung dieser separat erfassten Sollangaben berechtigt.").check();
  await panel.getByRole("button",{name:"Sollangaben übernehmen"}).click();
  await panel.getByLabel("Beobachtetes Paket auswählen").selectOption({index:1});
  await expect(panel.getByText("Importiert (nicht live verifiziert)",{exact:false}).filter({hasText:"Datenherkunft:"})).toBeVisible();
  await expect(panel.getByRole("cell",{name:"Gleich",exact:true})).toHaveCount(4);
  const pending=page.waitForEvent("download");
  await panel.getByRole("button",{name:"Vergleich als JSON exportieren",exact:true}).click();
  const stream=await (await pending).createReadStream();
  let output="";
  for await (const part of stream) output+=part.toString();
  expect(JSON.parse(output).provenance).toBe("imported");
  expect(output).not.toContain("PRIVATE_MARKER");
  await panel.getByLabel("Erwarteter Scope-Code (dezimal)").fill("12");
  await expect(panel.getByRole("button",{name:"Vergleich als JSON exportieren"})).toHaveCount(0);
  await panel.getByRole("button",{name:"Sollangaben übernehmen"}).click();
  await panel.getByLabel("Beobachtetes Paket auswählen").selectOption({index:1});
  await expect(panel.getByRole("row").filter({hasText:"Scope-Code (Transportcode 1)"})).toContainText("Abweichend");
});

test("RX-Pfadradar: Aufzeichnungen sind keine echten RX-Belege und Exporte bleiben deaktiviert", async ({page})=>{
 await page.goto("/#Paketmonitor");
 const radar=page.getByRole("region",{name:"Lokaler RX-Pfadradar"});
 await page.getByLabel("Empfangsaufzeichnung importieren").setInputFiles({
  name:"rx-history.json",mimeType:"application/json",
  buffer:Buffer.from(JSON.stringify({version:1,events:[{at:new Date().toISOString(),type:"Empfang",source:"Lokaler Companion",
    snr:-4.25,rssi:-92,packet:{route:"Flood",type:5,version:1,width:2,hashes:["b012"],scopes:[],payloadBytes:0}}]}))
 });
 await expect(page.getByText("1 sichtbar von 1 vorhandenen Ereignissen.",{exact:false})).toBeVisible();
 await expect(radar.getByRole("button",{name:"Sichtbare Hashgruppen als CSV"})).toBeDisabled();
 await expect(radar.getByRole("button",{name:"Sichtbare Hashgruppen als JSON"})).toBeDisabled();
 await radar.getByLabel("RX-Pfadradar-Hashbreite").selectOption("2");
 await radar.getByLabel("RX-Pfadradar-Zuordnung").selectOption("ambiguous");
 await radar.getByLabel("RX-Pfadradar-Suche").fill("b0");
 await radar.getByLabel("RX-Pfadradar-Sortierung").selectOption("snr");
 await radar.getByRole("button",{name:"RX-Filter zurücksetzen"}).click();
 await expect(radar.getByLabel("RX-Pfadradar-Hashbreite")).toHaveValue("0");
 await expect(radar.getByLabel("RX-Pfadradar-Suche")).toHaveValue("");
 await expect(radar.getByText("Keine passenden lokalen RX-Logs", {exact:false})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test("Lokale Schnellsuche verzahnt Paketmonitor und Historie ohne Backend-Suche",async({page},info)=>{
 const at=new Date().toISOString();
 const posts:string[]=[];
 page.on("request",r=>{if(r.method()==="POST")posts.push(r.url())});
 await page.goto("/#Paketmonitor");
 await page.getByLabel("Empfangsaufzeichnung importieren").setInputFiles({
  name:"spotlight-events.json",mimeType:"application/json",
  buffer:Buffer.from(JSON.stringify({version:1,events:[
    {at,type:"Empfang",packet:{route:"Direct",type:9,version:1,width:1,hashes:[],traceTarget:{width:2,hashes:["cafe"],forwardedSnrDb:[-2]},scopes:[],payloadBytes:11}},
    {at,type:"Empfang",packet:{route:"Direct",type:9,version:1,width:1,hashes:[],traceTarget:{width:2,hashes:["beef"],forwardedSnrDb:[-2]},scopes:[],payloadBytes:11}}
  ]}))
 });
 await expect(page.getByText("2 sichtbar von 2 vorhandenen Ereignissen.",{exact:false})).toBeVisible();
 await page.getByRole("navigation").getByRole("link",{name:"Dashboard",exact:true}).click();
 await page.getByRole("button",{name:"Lokale Schnellsuche öffnen"}).click();
 const search=page.getByRole("dialog",{name:"Lokale Schnellsuche"});
 await search.getByLabel("Suchbegriff").fill("cafe");
 await expect(search.getByText("1 von 1 Treffern",{exact:false})).toBeVisible();
 await expect(search.getByText("Importiert (nicht live verifiziert)",{exact:false})).toBeVisible();
 await page.screenshot({path:"test-results/schnellsuche-"+info.project.name+".png",fullPage:true});
 await search.getByLabel("Suchbegriff").press("Enter");
 await expect(page.getByRole("heading",{name:"Paketmonitor",exact:true})).toBeVisible();
 await expect(page.getByText("Gezielte lokale Auswahl aus der Schnellsuche.")).toBeVisible();
 await expect(page.getByText("1 sichtbar von 1 vorhandenen Ereignissen.",{exact:false})).toBeVisible();
 expect(page.url()).not.toContain("cafe");
 await page.getByRole("button",{name:"Auswahl aufheben"}).click();
 await expect(page.getByText("2 sichtbar von 2 vorhandenen Ereignissen.",{exact:false})).toBeVisible();
 await page.getByRole("navigation").getByRole("link",{name:"Testhistorie",exact:true}).click();
 await page.getByLabel("Datei lokal importieren").setInputFiles({
  name:"spotlight-tests.json",mimeType:"application/json",
  buffer:Buffer.from(JSON.stringify({version:1,tests:[
   {id:"test-1",at,route:[],status:"Zeitüberschreitung",detail:"synthetisch",firmware:"Test"},
   {id:"test-2",at,route:[],status:"Abgebrochen",detail:"synthetisch",firmware:"Test"}
  ]}))
 });
 await expect(page.getByRole("heading",{name:"Zeitüberschreitung",exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Lokale Schnellsuche öffnen"}).click();
 await search.getByLabel("Suchbegriff").fill("Zeitüberschreitung");
 await search.getByRole("button",{name:"Testhistorie",exact:true}).click();
 await expect(search.getByText("1 von 1 Treffern",{exact:false})).toBeVisible();
 await search.getByLabel("Suchbegriff").press("Enter");
 await expect(page.getByRole("heading",{name:"Abgebrochen",exact:true})).toHaveCount(0);
 await page.getByRole("button",{name:"Auswahl aufheben"}).click();
 await expect(page.getByRole("heading",{name:"Abgebrochen",exact:true})).toBeVisible();
 expect(posts).toEqual([]);
});


test("HopRadar-Wiedergabe folgt ausschließlich einer synthetisch korrelierten USB-Trace-Antwort",async({page},info)=>{
 // Browser fixture only; no real radio or network send.
 await page.emulateMedia({reducedMotion:"no-preference"});
 const posts:string[]=[];
 page.on("request",r=>{if(r.method()==="POST")posts.push(r.url());});
 await page.addInitScript(()=>{
  const queue:Uint8Array[]=[];
  let waiting:((value:{value?:Uint8Array;done:boolean})=>void)|undefined;
  let closed=false;
  const enqueue=(payload:Uint8Array)=>{
   const frame=Uint8Array.from([62,payload.length&255,payload.length>>8,...payload]);
   if(waiting){const finish=waiting;waiting=undefined;finish({value:frame,done:false});}else queue.push(frame);
  };
  const reader={read:()=>queue.length?Promise.resolve({value:queue.shift(),done:false}):closed?Promise.resolve({done:true}):new Promise<{value?:Uint8Array;done:boolean}>(resolve=>{waiting=resolve;}),
   cancel:async()=>{closed=true;if(waiting){const finish=waiting;waiting=undefined;finish({done:true});}},releaseLock:()=>{}};
  const writer={write:async(framed:Uint8Array)=>{
   const cmd=framed.slice(3);
   queueMicrotask(()=>{
    if(cmd[0]===1){const self=new Uint8Array(80);self[0]=5;self.set(new TextEncoder().encode("Synthetischer Node"),58);enqueue(self);}
    else if(cmd[0]===22){const device=new Uint8Array(80);device[0]=13;device[1]=3;device.set(new TextEncoder().encode("v1.12.0"),60);enqueue(device);}
    else if(cmd[0]===4){
     for(const [hash,lat,lon,name] of [[0xab,50500000,8500000,"Test-Repeater A"],[0xcd,50600000,8600000,"Test-Repeater B"]] as const){
      const contact=new Uint8Array(144);contact[0]=3;contact.fill(hash,1,33);contact[33]=2;
      contact.set(new TextEncoder().encode(name),100);const v=new DataView(contact.buffer);
      v.setUint32(132,Math.floor(Date.now()/1000),true);v.setInt32(136,lat,true);v.setInt32(140,lon,true);enqueue(contact);
     }
     enqueue(Uint8Array.from([4]));
    }else if(cmd[0]===36){
     const tag=new DataView(cmd.buffer,cmd.byteOffset,cmd.byteLength).getUint32(1,true);
     const ack=new Uint8Array(10);ack[0]=6;const av=new DataView(ack.buffer);av.setUint32(2,tag,true);av.setUint32(6,1000,true);enqueue(ack);
     const path=cmd.slice(10),reply=new Uint8Array(13+2*path.length);reply[0]=0x89;reply[2]=path.length;reply[3]=0;
     new DataView(reply.buffer).setUint32(4,tag,true);reply.set(path,12);reply.fill(4,12+path.length);
     window.setTimeout(()=>enqueue(reply),100);
    }
   });
  },releaseLock:()=>{}};
  const port={readable:{getReader:()=>reader},writable:{getWriter:()=>writer},open:async()=>{},close:async()=>{},addEventListener:()=>{},removeEventListener:()=>{}};
  Object.defineProperty(navigator,"serial",{configurable:true,value:{requestPort:async()=>port}});
 });
 await page.goto("/#Mein%20Node");
 await page.getByRole("button",{name:"USB / Serial verbinden"}).click();
 await expect(page.getByText("Verbunden",{exact:true}).first()).toBeVisible();
 await page.getByRole("navigation").getByRole("link",{name:"Hop-Test"}).click();
 const repeaterChoice=page.getByLabel("Repeater auswählen");
 await expect(repeaterChoice.locator("option")).toHaveCount(3);
 await expect(repeaterChoice.locator('option[value="'+"ab".repeat(32)+'"]')).toHaveCount(1);
 const addRepeater=page.getByRole("button",{name:"Repeater zur Route hinzufügen"});
 await expect(addRepeater).toBeDisabled();
 await repeaterChoice.selectOption("ab".repeat(32));
 await expect(repeaterChoice).toHaveValue("ab".repeat(32));
 await expect(page.getByLabel("Technische Route vor dem Sendetest")).toContainText("0 Ziel-Repeater");
 await expect(addRepeater).toBeEnabled();
 await addRepeater.click();
 await expect(page.getByLabel("Technische Route vor dem Sendetest")).toContainText("1 Ziel-Repeater");
 await expect(repeaterChoice).toHaveValue("");
 await expect(addRepeater).toBeDisabled();
 await expect(repeaterChoice.locator("option")).toHaveCount(2);
 await repeaterChoice.selectOption("cd".repeat(32));
 await expect(repeaterChoice).toHaveValue("cd".repeat(32));
 await addRepeater.click();
 await expect(page.getByText("2 Ziel-Repeater",{exact:false})).toBeVisible();
 await expect(page.getByText("Lokale Route formal gültig.",{exact:false})).toBeVisible();
 await expect(page.getByText("2 Station(en) mit verwendbarer Koordinate von 2 passenden Kontakten.",{exact:false})).toBeVisible();
 await page.getByLabel("Animationsdauer je Abschnitt").selectOption("1800");
 const follow=page.getByRole("checkbox",{name:"Neueste bestätigte Antwort verfolgen"});
 await follow.check();
 await expect(follow).toBeChecked();
 await expect(page.getByRole("button",{name:"Trace-Wiedergabe",exact:true})).toBeDisabled();
 const confirm=page.getByLabel("Ich möchte einen aktiven Funk-Test über meinen Node senden.");
 await confirm.check();
 await expect(confirm).toBeChecked();
 const send=page.getByRole("button",{name:"Einzeltest senden"});
 await expect(send).toBeEnabled();
 await send.click();
 await expect(page.getByRole("heading",{name:"Antwort empfangen"})).toBeVisible();
 await expect(follow).toBeChecked();
 const selection=page.getByLabel("Gespeicherten Trace hervorheben");
 await expect(selection.locator("option")).toHaveCount(2);
 await expect(selection).not.toHaveValue("");
 await expect(page.locator(".mesh-trace-highlight")).toHaveCount(2);
 const replay=page.getByRole("button",{name:"Trace-Wiedergabe",exact:true});
 await expect(replay).toBeEnabled();
 // The mobile scroll/interaction may finish a short replay before the assertion.
 // Either active playback or its final second segment proves auto-follow.
 await expect.poll(async()=>await replay.getAttribute("aria-pressed")==="true"||
  await page.getByText("Abschnitt 2 von 2 darstellbaren Abschnitten",{exact:false}).isVisible()).toBe(true);
 if(await replay.getAttribute("aria-pressed")==="true")await replay.click();
 if(await replay.getAttribute("aria-pressed")==="true")await replay.click();
 await expect(replay).toHaveAttribute("aria-pressed","false");
 await expect(page.locator(".mesh-trace-pulse")).toHaveCount(1);
 await expect(page.locator(".mesh-trace-active")).toHaveCount(1);
 await page.getByRole("button",{name:"Vorheriger Abschnitt"}).isEnabled().then(async enabled=>{if(enabled)await page.getByRole("button",{name:"Vorheriger Abschnitt"}).click();});
 await page.getByRole("button",{name:"Nächster Abschnitt"}).click();
 await expect(page.getByText("Abschnitt 2 von 2 darstellbaren Abschnitten",{exact:false})).toBeVisible();
 await page.locator(".network-map").screenshot({path:`test-results/trace-replay-${info.project.name}.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 await page.locator(".network-map").screenshot({path:`test-results/trace-replay-${info.project.name}-dark.png`,animations:"disabled"});
 await page.emulateMedia({reducedMotion:"reduce"});
 await expect(replay).toBeDisabled();
 await page.getByText("Parallele Trace-Routen vergleichen",{exact:true}).click();
 const compare=page.getByLabel("Trace für Kartenvergleich");
 await expect(compare.locator("option")).toHaveCount(2);
 await compare.selectOption({index:1});
 await page.getByRole("button",{name:"Zum Kartenvergleich hinzufügen"}).click();
 const routes=page.locator(".trace-comparison-list");
 await expect(routes).toBeVisible();
 await expect(page.locator(".mesh-trace-compare-1")).toHaveCount(2);
 await routes.getByRole("button",{name:/^Hop /}).first().click();
 await expect(page.getByRole("region",{name:"Trace-Abschnittsdetails"})).toContainText("gemeldeter Hop-SNR");
 await page.locator(".trace-map-comparison").screenshot({path:`test-results/trace-replay-vergleich-${info.project.name}-dark.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 await page.locator(".trace-map-comparison").screenshot({path:`test-results/trace-replay-vergleich-${info.project.name}-light.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Vergleich zurücksetzen"}).click();
 await expect(routes).toHaveCount(0);
 await expect(page.locator(".mesh-trace-compare-1")).toHaveCount(0);
 expect(posts).toEqual([]);
});

test("Manueller Paketdecoder arbeitet ohne Node, Upload oder Empfangsaufzeichnung", async({page},info)=>{
  await page.goto("/#Paketmonitor");
  await page.getByText("Manuellen Paketdecoder öffnen",{exact:true}).click();
  const panel=page.getByRole("region",{name:"Manueller Paketdecoder"});
  const sent:string[]=[];
  page.on("request",r=>{if(/deadbeef/i.test((r.postData()??"").replace(/\s/g,""))||/deadbeef/i.test(r.url()))sent.push(r.url());});
  await panel.getByLabel("Funkpaket als Hex-Bytes").fill("14 34 12 00 00 42 AB CD EF 12 DE AD BE EF");
  await panel.getByRole("button",{name:"Paket lokal dekodieren"}).click();
  await expect(panel.getByRole("table",{name:"Byteabschnitte der manuellen Eingabe"})).toBeVisible();
  await expect(panel.getByText("abcd → ef12",{exact:false})).toBeVisible();
  await expect(panel.getByLabel("Funkpaket als Hex-Bytes")).toHaveValue("");
  await expect(panel).not.toContainText("DE AD BE EF");
  await expect(page.getByText("Noch keine Empfangsereignisse vorhanden.",{exact:false})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await panel.screenshot({path:`test-results/manual-decoder-${info.project.name}-light.png`,animations:"disabled"});
  await page.getByRole("button",{name:"Farbschema umschalten"}).click();
  await panel.screenshot({path:`test-results/manual-decoder-${info.project.name}-dark.png`,animations:"disabled"});
  await page.getByRole("button",{name:"Farbschema umschalten"}).click();
  const file=page.waitForEvent("download");
  await panel.getByRole("button",{name:"Manuelle Paketmetadaten als JSON exportieren"}).click();
  expect((await file).suggestedFilename()).toBe("meshcore-manuelle-paketmetadaten.json");
  await panel.getByLabel("Funkpaket als Hex-Bytes").fill("12 00 "+"AA".repeat(32)+"78563412"+"BB".repeat(64)+"82"+"4E6F6465");
  await panel.getByRole("button",{name:"Paket lokal dekodieren"}).click();
  await expect(panel).toContainText("ADVERT-Rolle (nicht signaturgeprüft)");
  await expect(panel).toContainText("Repeater · Code 2");
  await expect(panel).toContainText("Namens-Flag");
  await expect(panel).not.toContainText("4E6F6465");
  await panel.screenshot({path:`test-results/manual-advert-${info.project.name}-light.png`,animations:"disabled"});
  await page.getByRole("button",{name:"Farbschema umschalten"}).click();
  await panel.screenshot({path:`test-results/manual-advert-${info.project.name}-dark.png`,animations:"disabled"});
  await page.getByRole("button",{name:"Farbschema umschalten"}).click();
  await panel.getByLabel("Funkpaket als Hex-Bytes").fill("15 02 AA");
  await panel.getByLabel("Funkpaket als Hex-Bytes").press("Control+Enter");
  await expect(panel.getByRole("alert")).toBeVisible();
  await expect(panel.getByRole("table")).toHaveCount(0);
  expect(sent).toEqual([]);
});

test("Lokaler VCR zeichnet ausdrücklich auf und importiert mehr als 1000 Ereignisse ohne Funkaktion",async({page},info)=>{
 const posts:string[]=[];
 page.on("request",r=>{if(r.method()==="POST")posts.push(r.url())});
 await page.addInitScript(()=>{
  const queue:Uint8Array[]=[];let waiting:((value:{value?:Uint8Array;done:boolean})=>void)|undefined;
  const enqueue=(payload:Uint8Array)=>{
   const frame=Uint8Array.from([62,payload.length&255,payload.length>>8,...payload]);
   if(waiting){const finish=waiting;waiting=undefined;finish({value:frame,done:false})}else queue.push(frame);
  };
  const reader={read:()=>queue.length?Promise.resolve({value:queue.shift(),done:false}):new Promise<{value?:Uint8Array;done:boolean}>(resolve=>{waiting=resolve}),cancel:async()=>{if(waiting){const finish=waiting;waiting=undefined;finish({done:true})}},releaseLock:()=>{}};
  const writer={write:async(framed:Uint8Array)=>{
   const cmd=framed.slice(3);
   queueMicrotask(()=>{
    if(cmd[0]===1){const self=new Uint8Array(80);self[0]=5;enqueue(self)}
    else if(cmd[0]===22){const device=new Uint8Array(80);device[0]=13;device[1]=3;device.set(new TextEncoder().encode("v1.12.0"),60);enqueue(device)}
    else if(cmd[0]===4){enqueue(Uint8Array.from([4]));}
   });
  },releaseLock:()=>{}};
  const port={readable:{getReader:()=>reader},writable:{getWriter:()=>writer},open:async()=>{},close:async()=>{},addEventListener:()=>{},removeEventListener:()=>{}};
  Object.defineProperty(navigator,"serial",{configurable:true,value:{requestPort:async()=>port}});
 });
 await page.goto("/#Paketmonitor");
 const root=page.getByRole("region",{name:"Lokale VCR-Langzeitaufzeichnung"});
 await expect(root.getByRole("button",{name:"Langzeitarchiv exportieren"})).toBeDisabled();
 await root.getByRole("button",{name:"Langzeitaufzeichnung starten"}).click();
 await page.getByRole("navigation").getByRole("link",{name:"Mein Node"}).click();
 await page.getByRole("button",{name:"USB / Serial verbinden"}).click();
 await expect(page.getByText("Verbunden",{exact:true}).first()).toBeVisible();
 await page.getByRole("navigation").getByRole("link",{name:"Paketmonitor"}).click();
 await expect(root.getByRole("status")).toContainText("Aufzeichnung läuft");
 await expect(root.getByRole("status")).not.toContainText(/ · 0 Ereignisse/);
 await root.getByRole("button",{name:"Langzeitaufzeichnung stoppen"}).click();
 const pending=page.waitForEvent("download");
 await root.getByRole("button",{name:"Langzeitarchiv exportieren"}).click();
 const downloaded=await pending;
 expect(downloaded.suggestedFilename()).toBe("meshcore-langzeit-vcr.json");
 let json="";const stream=await downloaded.createReadStream();for await(const part of stream)json+=part.toString();
 const exported=JSON.parse(json);expect(exported.version).toBe(2);expect(exported.events.length).toBeGreaterThan(0);
 expect(json).not.toContain("Synthetischer Node");
 const base=Date.now()-1000000;
 const events=Array.from({length:1005},(_,i)=>({at:new Date(base+i*100).toISOString(),type:"Empfang",source:"Lokaler Companion",detail:"PRIVATE_MARKER",packet:{route:"Flood",type:5,version:1,width:1,hashes:[i===1004?"ff":"aa"],scopes:[],payloadBytes:1}}));
 await root.getByLabel("Langzeitarchiv importieren").setInputFiles({name:"long-vcr.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify({version:2,format:"meshcore-local-vcr",events}))});
 const replay=root.getByRole("region",{name:"VCR-Langzeitwiedergabe"});
 await replay.getByRole("button",{name:"Momentaufnahme übernehmen (1005)"}).click();
 const table=replay.getByRole("table",{name:"Ereignisse am ausgewählten Wiedergabezeitpunkt"});
 await expect(table).toContainText("aa");
 await expect(replay).toContainText("1005 Ereignisse");
 await replay.getByLabel("Zeitposition").focus();
 await replay.getByLabel("Zeitposition").press("End");
 await expect(table).toContainText("ff");
 await expect(table).not.toContainText("PRIVATE_MARKER");
 await root.screenshot({path:`test-results/local-long-vcr-${info.project.name}-light.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 await root.screenshot({path:`test-results/local-long-vcr-${info.project.name}-dark.png`,animations:"disabled"});
 expect(posts).toEqual([]);
});
