import {expect,test,type Page,type Locator,type TestInfo}from "@playwright/test";

async function captureAnalystPanel(page:Page,panel:Locator,info:TestInfo,name:string){
 await expect(page.locator("html")).toHaveAttribute("data-theme","light");
 expect(await panel.evaluate(el=>{const box=el.getBoundingClientRect();return box.width<=innerWidth+1&&Array.from(el.querySelectorAll(".table-wrap")).every(table=>table.getBoundingClientRect().right<=box.right+1);})).toBe(true);
 await panel.screenshot({path:`test-results/${name}-${info.project.name}.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 await expect(page.locator("html")).toHaveAttribute("data-theme","dark");
 await panel.screenshot({path:`test-results/${name}-${info.project.name}-dark.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 await expect(page.locator("html")).toHaveAttribute("data-theme","light");
}

const mockNetwork={
 source:"authorized_observer_public_metadata",window_hours:24,nodes:[],edges:[],routes:[],collisions:[],truncated:false,
 status:{observations:0,observers:0,broker_sources:0,recent_observers_5m:0,
 recent_advert_nodes_30m:0,evidence:"Keine synthetischen Empfangsbeobachtungen."},
};
const mockConfig={
 smtp_configured:false,smtp_tls_mode:"starttls",otp_enabled:true,
 mqtt_enabled:false,mqtt_broker_configured:false,mqtt_tls_configured:false,
 observer_enabled:false,observer_identity_configured:false,
 broker_url:"",client_id:"",observer_id:"",topic_filter:"",
 username_configured:false,password_configured:false,managed_via:"admin_gui_2fa",
 runtime:{state:"deaktiviert",connected:false,received:0,updated_at:"2026-10-29T12:00:00Z"},
};

test("Admin: ein real gespeicherter Observer-Empfang kann ausdrücklich als Health-Check-Vorschlag dienen",async({page})=>{
 const hash="f".repeat(64);
 const receivedAt=new Date(Date.now()-60_000).toISOString();
 await page.route("**/api/admin/**",async route=>{
  const u=new URL(route.request().url()),path=u.pathname;
  let status=200;
  let data:Record<string,unknown>={};
  if(path.endsWith("/session"))status=401;
  else if(path.endsWith("/login"))data={challenge:"a".repeat(64)};
  else if(path==="/api/admin/verify")data={csrf:"c".repeat(64),role:"admin"};
  else if(path.endsWith("/profile"))data={email:"admin@example.invalid",role:"admin"};
  else if(path.endsWith("/system"))data={status:"ok",database:"MariaDB/MySQL",uptime_seconds:2,recorded_starts:1};
  else if(path.endsWith("/metrics"))data={active_sessions:1,audit_events:0,service_starts:1,pending_login_codes:0,schema_version:19};
  else if(path.endsWith("/audit"))data={events:[]};
  else if(path.endsWith("/accounts"))data={accounts:[]};
  else if(path.endsWith("/invitations"))data={invitations:[]};
  else if(path.endsWith("/security-alerts"))data={alerts:[]};
  else if(path.endsWith("/backups"))data={status:"not_configured",backups:[]};
  else if(path.endsWith("/observer/health-checks"))data={health_checks:[]};
  else if(path.endsWith("/observer/receipts"))data={anchor_id:"717",packet_fingerprint:hash.slice(0,16),full_packet_fingerprint:hash,anchor_received_at:receivedAt,receipts:[],observer_count:1,receipt_count:1};
  else if(path.endsWith("/observer/health-targets"))data={targets:[],window_hours:24,source:"admin_observer_metadata",interpretation:"Keine Beobachtung."};
  else if(path.endsWith("/observer/observations"))data={observations:[{
   id:"717",observer_id:"HE-Test-1",source_id:"",region:"HE",
   received_at:receivedAt,
   packet_fingerprint:hash.slice(0,16),raw_bytes:40,seen_by:1,
   scope_state:"unscoped",packet_type:5,route_type:1,
  }],series:[],retention_days:30,has_more:false,next_cursor:""};
  else if(path.endsWith("/observer/summary"))data={
   source:"admin_observer_metadata",window_hours:24,measured_until:new Date().toISOString(),
   total_observations:0,unique_observers:0,observers:[],hourly:[],packet_types:[],shared_observations:[],
   diagnostics:[],scope_profiles:[],observer_packet_profiles:[],path_profiles:[],repeat_candidates:[],trace_profiles:[],
  };
  else if(path.endsWith("/config"))data=mockConfig;
  else if(path.endsWith("/observer/network"))data=mockNetwork;
  await route.fulfill({status,contentType:"application/json",body:JSON.stringify(data)});
 });
 await page.goto("/#Administration");
 await page.getByLabel("E-Mail-Adresse").fill("admin@example.invalid");
 await page.getByLabel("Passwort",{exact:true}).fill("dummy-password");
 await page.getByRole("button",{name:"Code anfordern"}).click();
 await page.getByLabel("Einmalcode",{exact:true}).fill("12345678");
 await page.getByRole("button",{name:"Anmeldung abschließen"}).click();
 await page.getByRole("button",{name:"MeshCore Beacon · Empfang",exact:true}).click();
 await expect(page.getByRole("heading",{name:"MQTT und Observer",exact:true})).toHaveCount(0);
 await expect(page.getByRole("heading",{name:"Observer Health-Checks"})).toHaveCount(0);
 await page.getByRole("button",{name:"Beobachtetes Paket #717 als Health-Check-Ausgangspunkt auswählen"}).click();
 await expect(page.getByRole("button",{name:"Mesh Health Check",exact:true})).toHaveAttribute("aria-pressed","true");
 const panel=page.getByRole("region",{name:"Observer Health-Checks"});
 await expect(panel.getByLabel("Oder vollständiger Paketfingerabdruck")).toHaveValue(hash);
 await expect(panel.getByLabel("Bezeichnung",{exact:true})).toHaveValue("Observer-Empfang #717");
 await expect(panel.getByText("Bitte prüfen, ob dies wirklich dein eigenes Testpaket ist",{exact:false})).toBeVisible();
 // A mere selection must not create a Health-Check or start radio transmission.
 await expect(page.getByRole("heading",{name:"Observer Health-Checks"})).toBeVisible();
 // Selecting a mode must not create a record or send over radio.
 await expect(panel.getByLabel("Health-Check-Zuordnungsmodus")).toBeVisible();
 await panel.getByLabel("Health-Check-Zuordnungsmodus").selectOption("content");
 await expect(panel).toContainText("keine bewiesene Weiterleitung");
 const post=page.waitForRequest(request=>request.url().includes("/api/admin/observer/health-checks")&&request.method()==="POST");
 await panel.getByRole("button",{name:"Testlauf auswerten"}).click();
 const request=await post;
 const submitted=request.postDataJSON();
 expect(submitted.packet_anchor_id).toBe(0);
  expect(submitted.packet_anchor_id_text).toBe("717");
 expect(submitted.match_mode).toBe("content");
 expect(submitted.packet_fingerprint).toBe(hash);
 expect(submitted.trace_tag).toBeUndefined();

});

test("Admin: unvollständige Health-API-Antwort zerstört nicht den geschützten UI-Bereich",async({page})=>{
 await page.route("**/api/admin/**",async route=>{
  const path=new URL(route.request().url()).pathname;
  const body=path.endsWith("/session")?{status:"authenticated",csrf:"c".repeat(64),role:"admin"}:
  path.endsWith("/profile")?{email:"admin@example.invalid",role:"admin"}:
  path.endsWith("/observer/health-checks")?{}:
  path.endsWith("/observer/health-targets")?{}:
  path.endsWith("/observer/network")?mockNetwork:
  path.endsWith("/config")?mockConfig:
  path.endsWith("/observer/summary")?{source:"admin_observer_metadata",window_hours:24,total_observations:0,unique_observers:0,observers:[],hourly:[],packet_types:[],shared_observations:[],diagnostics:[],scope_profiles:[],observer_packet_profiles:[],path_profiles:[],repeat_candidates:[],trace_profiles:[]}:
  path.endsWith("/audit")?{events:[]}:path.endsWith("/accounts")?{accounts:[]}:path.endsWith("/invitations")?{invitations:[]}:
  path.endsWith("/security-alerts")?{alerts:[]}:path.endsWith("/backups")?{status:"not_configured",backups:[]}:
  {status:"ok"};
  await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(body)});
 });
 await page.goto("/#Administration");
 await page.getByRole("button",{name:"MQTT & Observer"}).click();
 await expect(page.getByText("Unvollständige Health-Check-Antwort vom Backend.")).toBeVisible();
 await expect(page.getByText("Unvollständige Observer-Zielliste vom Backend.")).toBeVisible();
 await expect(page.getByRole("heading",{name:"MQTT und Observer"})).toBeVisible();
});


test("Autorisierter MHC: Passwort + Mail-OTP, einmaliger Testkanal und sicherer Stop",async({page},info)=>{
 // Deterministic isolated browser fixture, never used on air.
  const mockChannel="0123456789abcdef".repeat(4);
 let started=false;
 let stopped=false;
 let startCalls=0, stepUpCalls=0;
 const activeID="e".repeat(32),replacementID="f".repeat(32);
 const markers:string[]=[];
 const startedAt=new Date().toISOString(),endsAt=new Date(Date.now()+10*60_000).toISOString();
 const candidate=(id:string)=>({observer_id:id,observations:3,last_seen:startedAt,broker_sources:1});
 await page.route("**/api/admin/**",async route=>{
  const req=route.request();
  const path=new URL(req.url()).pathname;
  let status=200;
  let data:Record<string,unknown>={};
  if(path.endsWith("/session"))status=401;
  else if(path.endsWith("/login"))data={challenge:"a".repeat(64)};
  else if(path==="/api/admin/verify")data={csrf:"c".repeat(64),role:"admin"};
  else if(path.endsWith("/profile"))data={email:"admin@example.invalid",role:"admin"};
  else if(path.endsWith("/system"))data={status:"ok",database:"MariaDB/MySQL",uptime_seconds:2,recorded_starts:1};
  else if(path.endsWith("/metrics"))data={active_sessions:1,audit_events:0,service_starts:1,pending_login_codes:0,schema_version:20};
  else if(path.endsWith("/audit"))data={events:[]};
  else if(path.endsWith("/accounts"))data={accounts:[]};
  else if(path.endsWith("/invitations"))data={invitations:[]};
  else if(path.endsWith("/security-alerts"))data={alerts:[]};
  else if(path.endsWith("/backups"))data={status:"not_configured",backups:[]};
  else if(path.endsWith("/step-up/request")){stepUpCalls++;data={challenge:"d".repeat(64),status:"code_sent"};}
  else if(path.endsWith("/step-up/verify")){
   const proof=req.postDataJSON();
   expect(proof.challenge).toBe("d".repeat(64));
   expect(proof.code).toBe("12345678");
   data={status:"confirmed"};
  }
  else if(path.endsWith("/observer/mhc-sessions")){
   if(req.method()==="POST"){
    const body=req.postDataJSON();
    expect(body.channel_secret).toBe(mockChannel);
    expect(body.confirm_authorized).toBe(true);
    expect(body.expected_observers).toEqual(startCalls===0?["HE-A","HE-B"]:["HE-B"]);
    expect(body.public_scope_names).toEqual(startCalls===0?["#Fictional-Cloud","#fictional-cloud"]:[]);
    expect(body.marker).toMatch(/^MHC-[0-9A-F]{10}$/);
    started=true;startCalls++;markers.push(body.marker);
    data={id:startCalls===1?activeID:replacementID,marker:body.marker,status:"listening",ends_at:endsAt};
   }else{
    const report=(id:string,ids:string[],finished:boolean)=>({id,label:"MeshCore Hessen Test",starts_at:startedAt,ends_at:endsAt,status:finished?"stopped":"listening",receipts:0,expected_observers:ids,observers:ids.map(observer_id=>({observer_id,receipts:0,status:finished?"undetermined":"pending"})),paths:[],paths_truncated:false});
    data={sessions:started?[...(startCalls===2?[report(replacementID,["HE-B"],stopped)]:[]),report(activeID,["HE-A","HE-B"],false)]:[],has_more:false,next_cursor:"0"};
   }
  }
  else if(path.endsWith("/observer/mhc-stop")){
   expect(req.postDataJSON().id).toBe(replacementID);
   stopped=true;
   data={stopped:true};
  }
  else if(path.endsWith("/observer/health-checks"))data={health_checks:[]};
  else if(path.endsWith("/observer/health-targets"))data={targets:new URL(req.url()).searchParams.get("region")==="HE"?[candidate("HE-A"),candidate("HE-B")]:[candidate("OTHER")],window_hours:24,source:"admin_observer_metadata",interpretation:"Synthetische Testbelege."};
  else if(path.endsWith("/observer/observations"))data={observations:[],series:[],retention_days:30,has_more:false,next_cursor:""};
  else if(path.endsWith("/observer/summary"))data={source:"admin_observer_metadata",window_hours:24,total_observations:0,unique_observers:0,observers:[],hourly:[],packet_types:[],shared_observations:[],diagnostics:[],scope_profiles:[],observer_packet_profiles:[],path_profiles:[],repeat_candidates:[],trace_profiles:[]};
  else if(path.endsWith("/observer/network"))data=mockNetwork;
  else if(path.endsWith("/config"))data=mockConfig;
  await route.fulfill({status,contentType:"application/json",body:JSON.stringify(data)});
 });
 await page.goto("/#Administration");
 await page.getByLabel("E-Mail-Adresse").fill("admin@example.invalid");
 await page.getByLabel("Passwort",{exact:true}).fill("dummy-password");
 await page.getByRole("button",{name:"Code anfordern"}).click();
 await page.getByLabel("Einmalcode",{exact:true}).fill("12345678");
 await page.getByRole("button",{name:"Anmeldung abschließen"}).click();
 await page.getByRole("button",{name:"MQTT & Observer"}).click();
 const widget=page.getByRole("region",{name:"Autorisierter Mesh Health Check"});
 await expect(widget.getByRole("button",{name:"Autorisierte MHC-Testsitzung starten"})).toBeDisabled();
 await widget.getByLabel("MHC-Admin-Passwort").fill("test-password");
 await widget.getByRole("button",{name:"Bestätigungscode anfordern"}).click();
 await widget.getByLabel("MHC-E-Mail-Einmalcode").fill("12345678");
 await widget.getByRole("button",{name:"Einmalcode bestätigen"}).click();
 await expect(widget).toContainText("Zusätzliche Sicherheitsbestätigung erteilt");
 await widget.getByRole("button",{name:"MHC-Ziel-Observer aus Katalog auswählen"}).click();
 await widget.getByLabel("Region aus MQTT (optional)").fill("HE");
 await widget.getByRole("button",{name:"Bis zu zehn aktivste sichtbare Observer markieren"}).click();
 await expect(widget.getByRole("checkbox",{name:"Observer HE-A als Testziel"})).toBeChecked();
 await expect(widget.getByRole("checkbox",{name:"Observer HE-B als Testziel"})).toBeChecked();
 expect(startCalls).toBe(0);
 await widget.getByRole("button",{name:"Zielauswahl zurücksetzen"}).click();
 await widget.getByRole("button",{name:"Geografische Zielauswahl öffnen"}).click();
 const geo=widget.getByRole("region",{name:"Geografische Observer-Zielauswahl"});
 const verified=startedAt.slice(0,10);
 await geo.getByLabel("Bestätigten Standortkatalog als JSON einfügen").fill(JSON.stringify([
  {observer_id:"HE-A",lat:50,lon:8,source:"Synthetische Prüfquelle",verified_on:verified},
  {observer_id:"HE-B",lat:50.1,lon:8,source:"Synthetische Prüfquelle",verified_on:verified},
  {observer_id:"UNBEKANNT",lat:50,lon:8,source:"Synthetische Prüfquelle",verified_on:verified}
 ]));
 await expect(geo.getByRole("button",{name:"Standortkatalog lokal übernehmen"})).toBeDisabled();
 await geo.getByRole("checkbox").check();
 await geo.getByRole("button",{name:"Standortkatalog lokal übernehmen"}).click();
 await geo.getByLabel("Geografische Gruppe (Deutschland)").selectOption("West");
 await geo.getByLabel("Bundesland").selectOption("Hessen");
 await geo.getByRole("button",{name:"Bis zu zehn aktivste Observer im gewählten Gebiet markieren"}).click();
 await expect(widget.getByRole("checkbox",{name:"Observer HE-A als Testziel"})).toBeChecked();
 await expect(widget.getByRole("checkbox",{name:"Observer HE-B als Testziel"})).toBeChecked();
 expect(startCalls).toBe(0);
 await captureAnalystPanel(page,geo,info,"mhc-geo-zielauswahl-gebiete");
 await widget.getByRole("button",{name:"Zielauswahl zurücksetzen"}).click();
 await geo.getByLabel("Geografische Gruppe (Deutschland)").selectOption("");
 await geo.getByText("Eigene GeoJSON-Gebietsgrenzen (optional)",{exact:true}).click();
 await geo.getByLabel("GeoJSON-Gebietsgrenzen",{exact:true}).fill(JSON.stringify({type:"FeatureCollection",features:[{type:"Feature",properties:{name:"Testgebiet",group:"Testgruppe"},geometry:{type:"Polygon",coordinates:[[[7.9,49.9],[8.2,49.9],[8.2,50.2],[7.9,50.2],[7.9,49.9]]]}}]}));
 await geo.getByRole("button",{name:"Eigene Gebietsgrenzen lokal verwenden"}).click();
 await geo.getByLabel("Geografische Gruppe (eigene Gebiete)").selectOption("Testgruppe");
 await geo.getByLabel("Gebiet",{exact:true}).selectOption("Testgebiet");
 await geo.getByRole("button",{name:"Bis zu zehn aktivste Observer im gewählten Gebiet markieren"}).click();
 await expect(widget.getByRole("checkbox",{name:"Observer HE-A als Testziel"})).toBeChecked();
 await expect(widget.getByRole("checkbox",{name:"Observer HE-B als Testziel"})).toBeChecked();
 expect(startCalls).toBe(0);
 await geo.getByRole("button",{name:"Deutschland-Gebietsgrenzen verwenden"}).click();
 await widget.getByRole("button",{name:"Zielauswahl zurücksetzen"}).click();
 await geo.getByText("Eigene GeoJSON-Gebietsgrenzen (optional)",{exact:true}).click();
 // Map center is an explicit fallback without device geolocation or target mutation.
 await geo.getByRole("button",{name:"Kartenmitte als Bezugsort verwenden"}).click();
 await expect(geo.getByText("Kartenmitte lokal übernommen.",{exact:false})).toBeVisible();
 await expect(geo.getByLabel("Breitengrad des Bezugsorts")).not.toHaveValue("");
 await expect(widget.getByRole("checkbox",{name:"Observer HE-A als Testziel"})).not.toBeChecked();
 expect(startCalls).toBe(0);
 await geo.getByLabel("Breitengrad des Bezugsorts").fill("");
 await geo.getByLabel("Längengrad des Bezugsorts").fill("");
 // Only synthetic browser-provided location; no real location access.
 await page.context().grantPermissions(["geolocation"]);
 await page.context().setGeolocation({latitude:50,longitude:8,accuracy:25});
 await expect(geo.getByLabel("Breitengrad des Bezugsorts")).toHaveValue("");
 await geo.getByRole("button",{name:"Browserstandort einmalig als Bezugsort verwenden"}).click();
 await expect(geo.getByLabel("Breitengrad des Bezugsorts")).toHaveValue("50");
 await expect(geo.getByLabel("Längengrad des Bezugsorts")).toHaveValue("8");
 await expect(geo.getByText(/gemeldete Genauigkeit ca. 25 m/)).toBeVisible();
 expect(startCalls).toBe(0);
 await geo.getByLabel("Breitengrad des Bezugsorts").fill("50");
 await geo.getByLabel("Längengrad des Bezugsorts").fill("8");
 const nearby=geo.getByRole("table",{name:"Observer nach Luftlinienentfernung"});
 await expect(nearby.getByRole("row")).toHaveCount(3);
 await expect(nearby).not.toContainText("UNBEKANNT");
 await expect(widget.getByRole("checkbox",{name:"Observer HE-A als Testziel"})).not.toBeChecked();
 await expect(geo.locator(".leaflet-container")).toBeAttached();
 await captureAnalystPanel(page,geo,info,"mhc-geo-zielauswahl");
 await geo.getByRole("button",{name:"Bis zu zehn nächste Observer als Zielgruppe markieren"}).click();
 await expect(widget.getByRole("checkbox",{name:"Observer HE-A als Testziel"})).toBeChecked();
 await expect(widget.getByRole("checkbox",{name:"Observer HE-B als Testziel"})).toBeChecked();
 expect(startCalls).toBe(0);
 await widget.getByRole("button",{name:"Geografische Auswahl schließen"}).click();
 await captureAnalystPanel(page,widget,info,"mhc-zielkatalog");
 await widget.getByRole("button",{name:"Diese 2 ausgewählten Observer als Zielgruppe übernehmen"}).click();
 await widget.getByLabel("Eigenes MHC-Testkanalgeheimnis").fill(mockChannel);
 await expect(widget.getByLabel("Ziel-Observer (kommagetrennt)")).toHaveValue("HE-A,HE-B");
 await widget.getByLabel("Öffentliche MeshCore-Regionsnamen (optional, kommagetrennt)").fill("#Fictional-Cloud, #fictional-cloud");
 expect(startCalls).toBe(0);
 await widget.getByRole("checkbox",{name:/Ich verwalte diesen Testkanal/}).check();
 await widget.getByRole("button",{name:"Autorisierte MHC-Testsitzung starten"}).click();
 await expect(widget).toContainText("Aktive, nur für diese Sitzung sichtbare Testkennung");
 await expect(widget.getByLabel("Eigenes MHC-Testkanalgeheimnis")).toHaveValue("");
 expect(started).toBe(true);
 await widget.getByRole("button",{name:"Ersatztest mit neuer Zielgruppe vorbereiten"}).click();
 await expect(widget.getByText("Neue Sitzung mit neuer Testkennung vorbereiten.",{exact:false})).toBeVisible();
 await expect(widget.getByLabel("Ziel-Observer (kommagetrennt)")).toHaveValue("HE-A,HE-B");
 await expect(widget.getByLabel("Eigenes MHC-Testkanalgeheimnis")).toHaveValue("");
 await expect(widget.getByRole("button",{name:"Autorisierte MHC-Testsitzung starten"})).toBeDisabled();
 await expect(widget.getByLabel("MHC-Admin-Passwort")).toBeVisible();
 expect(startCalls).toBe(1);expect(stepUpCalls).toBe(1);expect(stopped).toBe(false);
 await widget.getByLabel("Region aus MQTT (optional)").fill("HE");
 await widget.getByRole("checkbox",{name:"Observer HE-B als Testziel"}).check();
 await captureAnalystPanel(page,widget,info,"mhc-ersatztest");
 await widget.getByRole("button",{name:"Diesen ausgewählten Observer als Zielgruppe übernehmen"}).click();
 await expect(widget.getByLabel("Ziel-Observer (kommagetrennt)")).toHaveValue("HE-B");
 await widget.getByLabel("MHC-Admin-Passwort").fill("test-password");
 await widget.getByRole("button",{name:"Bestätigungscode anfordern"}).click();
 await widget.getByLabel("MHC-E-Mail-Einmalcode").fill("12345678");
 await widget.getByRole("button",{name:"Einmalcode bestätigen"}).click();
 await widget.getByLabel("Eigenes MHC-Testkanalgeheimnis").fill(mockChannel);
 await widget.getByRole("checkbox",{name:/Ich verwalte diesen Testkanal/}).check();
 await widget.getByRole("button",{name:"Autorisierte MHC-Testsitzung starten"}).click();
 await expect(widget.getByRole("table",{name:"MHC-Testsitzungen"}).getByRole("row")).toHaveCount(3);
 expect(startCalls).toBe(2);expect(stepUpCalls).toBe(2);expect(markers[1]).not.toBe(markers[0]);expect(stopped).toBe(false);
 // Explicit creation never sends any radio packet; it only authorizes reading.
 await widget.getByRole("button",{name:"Aktiven Test stoppen"}).click();
 await expect(widget).not.toContainText("Aktive, nur für diese Sitzung sichtbare Testkennung");
 expect(stopped).toBe(true);
});

test("Routingdiagnose führt Zielgruppenbefund und lokale Trace-Grenzen zusammen",async({page},info)=>{
 const at=new Date(Date.now()-60000).toISOString();
 const item={id:"health-test",label:"Synthetische Zielgruppe",starts_at:new Date(Date.now()-120000).toISOString(),ends_at:at,created_at:at,status:"beobachtet",trace_tag:12,
  expected_observers:["HE-PRIVATE-A","HE-PRIVATE-B"],observers:[
   {observer_id:"HE-PRIVATE-A",receipts:2,status:"beobachtet",first_seen:at},
   {observer_id:"HE-PRIVATE-B",receipts:0,status:"nicht beobachtet"},
   {observer_id:"OTHER-PRIVATE",receipts:1,status:"beobachtet",first_seen:at}
  ],paths:[{path:["ab","cd"],receipts:1,observers:1}],routing_evidence:"Synthetischer Pfadbeleg"};
 const writes:string[]=[];
 await page.route("**/api/admin/**",async route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  if(req.method()==="POST")writes.push(path);
  const body=path.endsWith("/session")?{status:"authenticated",csrf:"c".repeat(64),role:"admin"}:
  path.endsWith("/profile")?{email:"admin@example.invalid",role:"admin"}:
  path.endsWith("/observer/health-checks")?{health_checks:[item]}:
  path.endsWith("/observer/health-targets")?{targets:[]}:
  path.endsWith("/observer/observations")?{observations:[],series:[],retention_days:30,has_more:false,next_cursor:""}:
  path.endsWith("/observer/network")?mockNetwork:path.endsWith("/config")?mockConfig:
  path.endsWith("/observer/summary")?{source:"admin_observer_metadata",window_hours:24,total_observations:0,unique_observers:0,observers:[],hourly:[],packet_types:[],shared_observations:[],diagnostics:[],scope_profiles:[],observer_packet_profiles:[],path_profiles:[],repeat_candidates:[],trace_profiles:[]}:
  path.endsWith("/audit")?{events:[]}:path.endsWith("/accounts")?{accounts:[]}:path.endsWith("/invitations")?{invitations:[]}:
  path.endsWith("/security-alerts")?{alerts:[]}:path.endsWith("/backups")?{status:"not_configured",backups:[]}:{status:"ok"};
  await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(body)});
 });
 await page.goto("/#Administration");
 await page.getByRole("button",{name:"MQTT & Observer"}).click();
 await page.getByRole("button",{name:"Routingdiagnose öffnen"}).click();
 const panel=page.getByRole("region",{name:"Routingdiagnose für die gewählte Zielgruppe"});
 await expect(panel).toBeVisible();
 await expect(panel).toContainText("1 von 2 ausgewählten Ziel-Observern mit zugeordnetem Empfang; 1 nicht beobachtet");
 await expect(panel).toContainText("Kein ausdrücklich zugeordneter lokaler Trace-Beleg");
 await expect(panel).toContainText("Weitere empfangende Observer");
 const downloaded=page.waitForEvent("download");
 await panel.getByRole("button",{name:"Aggregierten Diagnosebericht als JSON exportieren"}).click();
 const file=await downloaded;
 let data="";const stream=await file.createReadStream();
 for await(const part of stream)data+=part.toString();
 const report=JSON.parse(data);
 expect(report.targets).toEqual({total:2,observed:1,notObserved:1,undetermined:0});
 expect(report.otherObserved).toBe(1);
 expect(data).not.toContain("PRIVATE");
 expect(writes).toEqual([]);
 await page.screenshot({path:"test-results/routingdiagnose-"+info.project.name+".png",fullPage:true});
 await panel.getByRole("button",{name:"Routingdiagnose schließen"}).click();
 await expect(panel).not.toBeVisible();
});


test("Geschützte zentrale Schnellsuche verbindet paginierte Empfangsbelege mit exakten Details",async({page},info)=>{
 const at=new Date(Date.now()-60000).toISOString(),node="a".repeat(64),first="9007199254741100",cursor=(9007199254741100n-24n).toString();
 const row=(i:number)=>({id:(9007199254741100n-BigInt(i)).toString(),observer_id:"HE-Search",region:"HE",received_at:at,packet_fingerprint:"0123456789abcdef",
  ...(i===0?{advert_verified:true,advert_search_node_id:node,advert_name:"Verifizierter Testnode"}:i===1?{advert_verified:false,advert_search_node_id:"b".repeat(64),advert_name:"Unbestätigter Name",private_message:"Privater Inhalt"}:{})});
 const requests:string[]=[];
 await page.route("**/api/admin/**",async route=>{
  const req=route.request(),u=new URL(req.url()),path=u.pathname;
  if(req.method()!=="GET")requests.push(req.method()+" "+path);
  let status=200;
  let body:unknown;
  if(path.endsWith("/observer/directory")){
   expect(u.searchParams.get("search")).toBe("Testnode");
   expect(u.searchParams.get("hours")).toBe("720");
   const kind=u.searchParams.get("kind");
   expect(["node","observer"]).toContain(kind);
   body={kind,hits:[{id:kind==="node"?node:"HE-Search",...(kind==="node"?{name:"Verifizierter Testnode"}:{}),region:"HE",last_seen:at,matching_receipts:7}],truncated:false};
  }else if(path.endsWith("/observer/observations")&&u.searchParams.get("search_only")==="1"){
   expect(u.searchParams.get("search")).toBe("Testnode");
   expect(u.searchParams.get("limit")).toBe("25");
   expect(u.searchParams.get("hours")).toBe("24");
   if(u.searchParams.has("before")){
    expect(u.searchParams.get("before")).toBe(cursor);
    body={observations:[row(25)],has_more:false,next_cursor:""};
   }else body={observations:Array.from({length:25},(_,i)=>row(i)),has_more:true,next_cursor:cursor};
  }else if(/\/observer\/(node|detail|receipts)$/.test(path)){
   // The existing detail views handle service errors. Here verify that the
   // central search uses exact server targets, not shortened hashes or labels.
   status=503;body={};
  }else body=path.endsWith("/session")?{status:"authenticated",csrf:"c".repeat(64),role:"admin"}:
   path.endsWith("/profile")?{email:"admin@example.invalid",role:"admin"}:
   path.endsWith("/observer/health-checks")?{health_checks:[]}:
   path.endsWith("/observer/mhc-sessions")?{sessions:[],has_more:false,next_cursor:"0"}:
   path.endsWith("/observer/health-targets")?{targets:[]}:
   path.endsWith("/observer/observations")?{observations:[],series:[],retention_days:30,has_more:false,next_cursor:""}:
   path.endsWith("/observer/network")?mockNetwork:path.endsWith("/config")?mockConfig:
   path.endsWith("/observer/summary")?{source:"admin_observer_metadata",window_hours:24,total_observations:0,unique_observers:0,observers:[],hourly:[],packet_types:[],shared_observations:[],diagnostics:[],scope_profiles:[],observer_packet_profiles:[],path_profiles:[],repeat_candidates:[],trace_profiles:[]}:
   path.endsWith("/audit")?{events:[]}:path.endsWith("/accounts")?{accounts:[]}:path.endsWith("/invitations")?{invitations:[]}:
   path.endsWith("/security-alerts")?{alerts:[]}:path.endsWith("/backups")?{status:"not_configured",backups:[]}:{status:"ok"};
  await route.fulfill({status,contentType:"application/json",body:JSON.stringify(body)});
 });
 await page.goto("/#Administration");
 await page.getByRole("button",{name:"MQTT & Observer"}).click();
 await page.getByRole("button",{name:"Zentrale Schnellsuche öffnen"}).click();
 const panel=page.getByRole("region",{name:"Geschützte zentrale Schnellsuche"});
 await panel.getByLabel("Suchbegriff").fill("Testnode");
 await panel.getByRole("button",{name:"Empfangsbelege suchen"}).click();
 await expect(panel.getByRole("table",{name:"Zentrale Suchbelege"}).getByRole("row")).toHaveCount(26);
 await expect(panel.getByText("Verifizierter Testnode")).toBeVisible();
 await expect(panel).not.toContainText("Unbestätigter Name");
 await expect(panel).not.toContainText("Privater Inhalt");
 await expect(panel.getByRole("button",{name:"Node aus Suchbeleg #"+(9007199254741100n-1n).toString()+" öffnen"})).toHaveCount(0);
 await captureAnalystPanel(page,panel,info,"zentrale-schnellsuche");
 const receipt=page.waitForRequest(r=>new URL(r.url()).pathname.endsWith("/observer/receipts")&&new URL(r.url()).searchParams.get("id")===first);
 await panel.getByRole("button",{name:"Suchbeleg #"+first+" öffnen",exact:true}).click();await receipt;
 await panel.getByRole("button",{name:"Vergleich schließen"}).click();
 const observer=page.waitForRequest(r=>new URL(r.url()).pathname.endsWith("/observer/detail")&&new URL(r.url()).searchParams.get("id")==="HE-Search"&&new URL(r.url()).searchParams.get("region")==="HE");
 await panel.getByRole("button",{name:"Observer HE-Search aus Suchbeleg #"+first+" öffnen"}).click();await observer;
 await panel.getByRole("region",{name:"Observer-Detail HE-Search"}).getByRole("button",{name:"Schließen",exact:true}).click();
 const detail=page.waitForRequest(r=>new URL(r.url()).pathname.endsWith("/observer/node")&&new URL(r.url()).searchParams.get("id")===node);
 await panel.getByRole("button",{name:"Node aus Suchbeleg #"+first+" öffnen"}).click();await detail;
 await panel.getByRole("region",{name:"Knotendetail "+node}).getByRole("button",{name:"Schließen",exact:true}).click();
 await panel.getByRole("button",{name:"Weitere Suchbelege laden"}).click();
 await expect(panel.getByRole("table",{name:"Zentrale Suchbelege"}).getByRole("row")).toHaveCount(27);
 await expect(panel.getByRole("button",{name:"Weitere Suchbelege laden"})).toHaveCount(0);
 await panel.getByLabel("Suchkategorie").selectOption("node");
 await panel.getByLabel("Suchzeitraum").selectOption("720");
 await panel.getByRole("button",{name:"Nodes suchen"}).click();
 const nodes=panel.getByRole("table",{name:"Gefundene Nodes"});
 await expect(nodes.getByRole("row")).toHaveCount(2);
 await expect(nodes).toContainText("Verifizierter Testnode");
 await expect(nodes).toContainText("7");
 await expect(panel.getByRole("table",{name:"Zentrale Suchbelege"})).toHaveCount(0);
 await captureAnalystPanel(page,panel,info,"zentrale-schnellsuche-verzeichnis");
 const nodeResult=page.waitForRequest(r=>new URL(r.url()).pathname.endsWith("/observer/node")&&new URL(r.url()).searchParams.get("id")===node&&new URL(r.url()).searchParams.get("hours")==="720");
 await nodes.getByRole("button",{name:"Node "+node+" öffnen"}).click();await nodeResult;
 await panel.getByRole("region",{name:"Knotendetail "+node}).getByRole("button",{name:"Schließen",exact:true}).click();
 await panel.getByLabel("Suchkategorie").selectOption("observer");
 await panel.getByRole("button",{name:"Observer suchen"}).click();
 const observers=panel.getByRole("table",{name:"Gefundene Observer"});
 await expect(observers.getByRole("row")).toHaveCount(2);
 const observerResult=page.waitForRequest(r=>new URL(r.url()).pathname.endsWith("/observer/detail")&&new URL(r.url()).searchParams.get("id")==="HE-Search"&&new URL(r.url()).searchParams.get("region")===""&&new URL(r.url()).searchParams.get("hours")==="720");
 await observers.getByRole("button",{name:"Observer HE-Search aus Verzeichnis öffnen"}).click();await observerResult;
 await panel.getByRole("region",{name:"Observer-Detail HE-Search"}).getByRole("button",{name:"Schließen",exact:true}).click();
 expect(requests).toEqual([]);
 await page.getByRole("button",{name:"Zentrale Schnellsuche schließen"}).click();
 await expect(panel).toHaveCount(0);
});
