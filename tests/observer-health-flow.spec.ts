import {expect,test}from "@playwright/test";

const mockNetwork={
 source:"admin_observer_metadata",window_hours:24,nodes:[],edges:[],collisions:[],truncated:false,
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
  else if(path.endsWith("/verify"))data={csrf:"c".repeat(64),role:"admin"};
  else if(path.endsWith("/profile"))data={email:"admin@example.invalid",role:"admin"};
  else if(path.endsWith("/system"))data={status:"ok",database:"MariaDB/MySQL",uptime_seconds:2,recorded_starts:1};
  else if(path.endsWith("/metrics"))data={active_sessions:1,audit_events:0,service_starts:1,pending_login_codes:0,schema_version:19};
  else if(path.endsWith("/audit"))data={events:[]};
  else if(path.endsWith("/accounts"))data={accounts:[]};
  else if(path.endsWith("/invitations"))data={invitations:[]};
  else if(path.endsWith("/security-alerts"))data={alerts:[]};
  else if(path.endsWith("/backups"))data={status:"not_configured",backups:[]};
  else if(path.endsWith("/observer/health-checks"))data={health_checks:[]};
  else if(path.endsWith("/observer/receipts"))data={anchor_id:717,packet_fingerprint:hash.slice(0,16),full_packet_fingerprint:hash,anchor_received_at:receivedAt,receipts:[],observer_count:1,receipt_count:1};
  else if(path.endsWith("/observer/health-targets"))data={targets:[],window_hours:24,source:"admin_observer_metadata",interpretation:"Keine Beobachtung."};
  else if(path.endsWith("/observer/observations"))data={observations:[{
   id:717,observer_id:"HE-Test-1",source_id:"",region:"HE",
   received_at:receivedAt,
   packet_fingerprint:hash.slice(0,16),raw_bytes:40,seen_by:1,
   scope_state:"unscoped",packet_type:5,route_type:1,
  }],series:[],retention_days:30,has_more:false,next_cursor:0};
  else if(path.endsWith("/observer/summary"))data={
   source:"admin_observer_metadata",window_hours:24,measured_until:new Date().toISOString(),
   total_observations:0,unique_observers:0,observers:[],hourly:[],packet_types:[],shared_observations:[],
   diagnostics:[],scope_profiles:[],observer_packet_profiles:[],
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
 await expect(panel.getByLabel("Bezeichnung")).toHaveValue("Observer-Empfang #717");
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
 expect(submitted.packet_anchor_id).toBe(717);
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
  path.endsWith("/observer/summary")?{source:"admin_observer_metadata",window_hours:24,total_observations:0,unique_observers:0,observers:[],hourly:[],packet_types:[],shared_observations:[],diagnostics:[],scope_profiles:[],observer_packet_profiles:[]}:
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
