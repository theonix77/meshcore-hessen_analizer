import {expect,test}from "@playwright/test";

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
 await page.getByRole("button",{name:"MQTT & Observer"}).click();
 await page.getByRole("button",{name:"Beobachtetes Paket #717 als Health-Check-Ausgangspunkt auswählen"}).click();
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
 const secret="0123456789abcdef".repeat(4);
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
    expect(body.channel_secret).toBe(secret);
    expect(body.confirm_authorized).toBe(true);
    expect(body.expected_observers).toEqual(startCalls===0?["HE-A","HE-B"]:["HE-B"]);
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
 await widget.getByRole("checkbox",{name:"Observer HE-A als Testziel"}).check();
 await widget.getByRole("checkbox",{name:"Observer HE-B als Testziel"}).check();
 await widget.screenshot({path:"test-results/mhc-zielkatalog-"+info.project.name+".png"});
 await widget.getByRole("button",{name:"Diese 2 ausgewählten Observer als Zielgruppe übernehmen"}).click();
 await widget.getByLabel("Eigenes MHC-Testkanalgeheimnis").fill(secret);
 await expect(widget.getByLabel("Ziel-Observer (kommagetrennt)")).toHaveValue("HE-A,HE-B");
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
 await widget.screenshot({path:"test-results/mhc-ersatztest-"+info.project.name+".png"});
 expect(startCalls).toBe(1);expect(stepUpCalls).toBe(1);expect(stopped).toBe(false);
 await widget.getByLabel("Region aus MQTT (optional)").fill("HE");
 await widget.getByRole("checkbox",{name:"Observer HE-B als Testziel"}).check();
 await widget.getByRole("button",{name:"Diese 1 ausgewählten Observer als Zielgruppe übernehmen"}).click();
 await expect(widget.getByLabel("Ziel-Observer (kommagetrennt)")).toHaveValue("HE-B");
 await widget.getByLabel("MHC-Admin-Passwort").fill("test-password");
 await widget.getByRole("button",{name:"Bestätigungscode anfordern"}).click();
 await widget.getByLabel("MHC-E-Mail-Einmalcode").fill("12345678");
 await widget.getByRole("button",{name:"Einmalcode bestätigen"}).click();
 await widget.getByLabel("Eigenes MHC-Testkanalgeheimnis").fill(secret);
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
