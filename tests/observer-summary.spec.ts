import { expect, test } from "@playwright/test";

async function mockObserverAdmin(page: import("@playwright/test").Page, invalid=false, limited=false, trace=false) {
  await page.route("**/api/admin/**",async route=>{
    const url=new URL(route.request().url());
    const path=url.pathname;
    let status=200;
    let data:Record<string,unknown>={};
    if(path.endsWith("/session")) status=401;
    else if(path.endsWith("/login"))data={challenge:"a".repeat(64)};
    else if(path.endsWith("/verify"))data={csrf:"c".repeat(64),role:"admin"};
    else if(path.endsWith("/profile"))data={email:"owner@example.invalid",role:"admin"};
    else if(path.endsWith("/system"))data={status:"ok",database:"MariaDB/MySQL",uptime_seconds:1,recorded_starts:1};
    else if(path.endsWith("/metrics"))data={active_sessions:1,audit_events:0,service_starts:1,pending_login_codes:0,schema_version:7};
    else if(path.endsWith("/audit"))data={events:[]};
    else if(path.endsWith("/accounts"))data={accounts:[]};
    else if(path.endsWith("/invitations"))data={invitations:[]};
    else if(path.endsWith("/security-alerts"))data={alerts:[]};
    else if(path.endsWith("/backups"))data={status:"not_configured",backups:[]};
    else if(path.endsWith("/observer/observations"))data={observations:Number(url.searchParams.get("min_observers")||"0")>2?[]:[{
      id:"17",observer_id:"HE-A",region:"HE",received_at:"2026-10-28T11:30:00Z",
      packet_fingerprint:"cafebabe11223344",raw_bytes:24,seen_by:2,rssi:-101,snr:4,
    }],series:[],retention_days:30,has_more:false,next_cursor:""};
    else if(path.endsWith("/observer/compare")){
      const mode=url.searchParams.get("mode")||"frame";
      data={
       source:"admin_observer_metadata",observer_a:url.searchParams.get("a"),
       observer_b:url.searchParams.get("b"),mode,window_hours:Number(url.searchParams.get("hours")||24),
       since:"2026-10-28T11:00:00Z",until:"2026-10-28T12:00:00Z",
       only_a:mode==="content"?0:1,both:mode==="content"?1:0,
       only_b:mode==="content"?0:1,total_packets:mode==="content"?1:2,
        shared_latest_observation_id:mode==="content"?"17":"",
       evidence:mode==="content"?"Gleicher Inhalt, keine bewiesene Weiterleitung.":"Gleiche rohe Frames.",
      };
    }
    else if(path.endsWith("/observer/path-candidates")){
      const changed=url.searchParams.get("changed_only")==="1";
      data={
        anchor_id:"17",available:true,window_seconds:30,changed_only:changed,candidate_count:changed?1:2,
        truncated:false,evidence:"Kandidaten, kein Beweis einer Funkstrecke.",
        candidates:[
          {id:"22",observer_id:"RP-B",received_at:"2026-10-28T11:30:08Z",offset_ms:8000,exact_frame:false,path_hashes:["a1","b2"]},
          ...(!changed?[{id:"23",observer_id:"HE-A",received_at:"2026-10-28T11:30:09Z",offset_ms:9000,exact_frame:true,path_hashes:["a1"]}]:[]),
        ],
      };
    }
    else if(path.endsWith("/observer/receipts"))data={
      anchor_id:url.searchParams.get("id")||"17",packet_fingerprint:"cafebabe11223344",full_packet_fingerprint:"cafebabe11223344"+"0".repeat(48),
      path_hashes:["a1"],path_resolutions:[],path_resolution_limited:false,scope_state:"unscoped",
      anchor_received_at:"2026-10-28T11:30:00Z",time_window_seconds:30,
      observer_count:2,receipt_count:2,truncated:false,
      evidence:"Nur ein Beobachtungsnachweis; kein Zustellbeweis.",
      receipts:[
        {id:"17",observer_id:"HE-A",region:"HE",received_at:"2026-10-28T11:30:00Z",offset_ms:0,rssi:-101,snr:4,raw_bytes:24},
        {id:"18",observer_id:"RP-B",region:"RP",received_at:"2026-10-28T11:30:08Z",offset_ms:8000,rssi:-91,snr:8,raw_bytes:24},
      ],
    };
    else if(path.endsWith("/observer/traces"))data={source:"admin_observer_metadata",trace_tag:77,window_hours:Number(url.searchParams.get("hours")||24),truncated:false,receipts:[
      {id:"17",observer_id:"HE-A",region:"HE",received_at:"2026-10-28T11:30:00Z",packet_fingerprint:"cafebabe11223344",hash_size:1,hop_count:2,path_hashes:["aa","bb"],forwarded_snr_db:[-2,3.75],rssi:-91,snr:7},
      {id:"18",observer_id:"RP-B",region:"RP",received_at:"2026-10-28T11:31:00Z",packet_fingerprint:"cafebabe11223344",hash_size:1,hop_count:2,path_hashes:["aa","bb"],rssi:-95,snr:4}
    ]};
    else if(path.endsWith("/observer/summary"))data=invalid?{}:{
      source:"admin_observer_metadata",window_hours:Number(url.searchParams.get("hours")||24),
      measured_until:"2026-10-28T12:00:00Z",
      total_observations:3,unique_observers:2,
      observers:[
        {observer_id:"HE-A",region:"HE",count:2,last_seen:"2026-10-28T11:30:00Z",avg_rssi:-101,avg_snr:4},
        {observer_id:"RP-B",region:"RP",count:1,last_seen:"2026-10-28T11:31:00Z",avg_rssi:-90,avg_snr:8},
      ],
      hourly:[{hour:"2026-10-28T11:00:00Z",count:3,avg_rssi:-97.3,avg_snr:5.3}],
      packet_types:[{packet_type:2,route_type:1,count:3}],
      shared_observations:[{packet_fingerprint:"cafebabe11223344",time_bucket:"2026-10-28T11:30:00Z",observers:2,receipts:2,latest_observation_id:"17"}],
      diagnostics:[],scope_profiles:limited?[{latest_observation_id:"17",scope_state:"unresolved",route_type:undefined,count:2,observers:1}]:[],
      observer_packet_profiles:[],path_profiles:limited?[{latest_observation_id:"17",hash_size:2,hop_count:3,packet_type:9,route_type:1,count:4,observers:2}]:[],catalog_limits:limited?{
       observers:true,packet_types:true,path_profiles:true,observer_packet_profiles:true,scope_profiles:true
      }:{observers:false,packet_types:false,path_profiles:false,observer_packet_profiles:false,scope_profiles:false},
      repeat_candidates_truncated:limited,trace_profiles_truncated:limited,shared_observations_truncated:limited,
      repeat_candidates:[{
        observer_id:"HE-A",packet_fingerprint:"cafebabe11223344",first_seen:"2026-10-28T11:30:00Z",
        last_seen:"2026-10-28T11:30:09Z",receipts:2,latest_observation_id:"17"
      }],trace_profiles:trace?[{trace_tag:77,first_seen:"2026-10-28T11:30:00Z",last_seen:"2026-10-28T11:31:00Z",observations:2,observers:2,path_variants:1,max_hops:2,average_rssi:-93,average_snr:5.5,latest_observation_id:"17"}]:[],
    };
    else if(path.endsWith("/observer/network"))data={
      source:"authorized_observer_public_metadata",window_hours:24,
      nodes:[
        {id:"ab"+"10".repeat(31),prefix:"ab10",name:"Signierter Repeater A",role:2,
         observations:2,observers:2,last_seen:"2026-10-29T15:00:00Z"},
        {id:"ab"+"21".repeat(31),prefix:"ab21",name:"Signierter Repeater B",role:2,
         observations:1,observers:1,last_seen:"2026-10-29T15:01:00Z"},
      ],
      edges:[],routes:[],collisions:[],truncated:false,
      status:{observations:3,observers:2,broker_sources:1,
       recent_observers_5m:2,recent_advert_nodes_30m:2,
       evidence:"Nur signaturgeprüfte öffentliche ADVERT-Beobachtungen"},
    };
    else if(path.endsWith("/observer/detail"))data={
       source:"admin_observer_metadata",observer_id:url.searchParams.get("id"),region:url.searchParams.get("region")||"HE",
       window_hours:Number(url.searchParams.get("hours")||24),
       first_seen:"2026-10-29T14:00:00Z",last_seen:"2026-10-29T15:00:00Z",
       count:2,unique_packets:2,clock_samples:0,
       hourly:[{hour:"2026-10-29T14:00:00Z",count:2}],packet_profiles:[],
       recent_packets:[{id:"17",received_at:"2026-10-29T14:00:00Z",packet_fingerprint:"cafebabe11223344"}],
       recent_packets_truncated:false,broker_sources:[],verified_nodes:[{id:"ab"+"21".repeat(31),name:"Signierter Repeater B",role:2,count:1,last_seen:"2026-10-29T15:00:00Z"}],verified_nodes_truncated:false,
       coverage_points:[],coverage_points_truncated:false,
       evidence:"Tatsächlich gespeicherte Empfangsdaten, kein Live- oder Zustellnachweis."
     };
    else if(path.endsWith("/observer/node"))data={
      id:url.searchParams.get("id")||("ab"+"10".repeat(31)),prefix:"ab10",name:url.searchParams.get("id")===("ab"+"21".repeat(31))?"Signierter Repeater B":"Signierter Repeater A",role:2,
      source:"authorized_observer_public_metadata",
      first_seen:"2026-10-29T14:00:00Z",last_seen:"2026-10-29T15:00:00Z",
      observations:2,observers:2,prefix_identities:2,
      observer_perspectives:[{observer_id:"HE-A",region:"HE",count:2,last_seen:"2026-10-29T15:00:00Z"}],reach_regions:[],recent_packets:[],recent_packets_truncated:false,paths_truncated:false,timeline:[],paths:[],uptime_heatmap:[],hop_distribution:[],
      analytics:{observed_hours:1,window_hours:24,average_adverts_per_day:2,longest_silence_ms:0},
      evidence:"Signierte ADVERT-Daten aus realen Observer-Empfängen; keine nachgewiesene Funkstrecke.",
    };
    else if(path.endsWith("/config"))data={
      smtp_configured:false,smtp_tls_mode:"starttls",otp_enabled:true,
      mqtt_enabled:false,mqtt_broker_configured:false,mqtt_tls_configured:false,
      observer_enabled:false,observer_identity_configured:false,
      broker_url:"",client_id:"",observer_id:"",topic_filter:"",
      username_configured:false,password_configured:false,managed_via:"admin_gui_2fa",
      runtime:{state:"deaktiviert",connected:false,received:0,updated_at:"2026-10-28T12:00:00Z"},
    };
    await route.fulfill({status,contentType:"application/json",body:JSON.stringify(data)});
  });
}
async function loginAsSyntheticAdmin(page:import("@playwright/test").Page) {
  await page.goto("/#Administration");
  await page.getByLabel("E-Mail-Adresse").fill("owner@example.invalid");
  await page.getByLabel("Passwort",{exact:true}).fill("synthetisches-passwort");
  await page.getByRole("button",{name:"Code anfordern"}).click();
  await page.getByLabel("Einmalcode",{exact:true}).fill("12345678");
  await page.getByRole("button",{name:"Anmeldung abschließen"}).click();
  await page.getByRole("button",{name:"MQTT & Observer"}).click();
}

test("Observer-Netzanalyse bleibt vor Anmeldung unsichtbar und ist danach filterbar",async({page})=>{
  await mockObserverAdmin(page);
  await page.goto("/#Administration");
  await expect(page.getByRole("heading",{name:"Observer-Netzwerkanalyse"})).toHaveCount(0);
  await loginAsSyntheticAdmin(page);
  await expect(page.getByRole("heading",{name:"Observer-Netzwerkanalyse"})).toBeVisible();
  await expect(page.getByRole("table",{name:"Observer-Statistik"})).toContainText("HE-A");
  await expect(page.getByRole("table",{name:"Observer-Statistik"})).toContainText("RP-B");
  await expect(page.getByRole("table",{name:"Mehrbeobachter-Empfangsvergleich"})).toContainText("cafebabe11223344");
  await page.getByLabel("Observer-Statistik-Region").selectOption("HE");
  await expect(page.getByRole("table",{name:"Observer-Statistik"})).not.toContainText("RP-B");
  const pending=page.waitForEvent("download");
  await page.getByRole("button",{name:"Gefilterte Observer-Statistik lokal als CSV exportieren"}).click();
  const archive=await pending;
  const reader=await archive.createReadStream();
  let initialCSV="";
  for await(const item of reader) initialCSV+=item.toString();
  expect(initialCSV).toContain("HE-A");
  expect(initialCSV).not.toContain("RP-B");
  expect(initialCSV).not.toContain("raw_packet");
  await page.getByLabel("Observer-Statistik-Suche").fill("he-a");
  await expect(page.getByRole("table",{name:"Observer-Statistik"})).toContainText("HE-A");
  await page.getByLabel("Observer-Statistik-Zeitraum").selectOption("6");
  await expect(page.getByText("Geschützte, aggregierte Empfangsbeobachtungen",{exact:false})).toBeVisible();
  const exported=page.waitForEvent("download");
  await page.getByRole("button",{name:"Gefilterte Observer-Statistik als CSV exportieren"}).click();
  const file=await exported;
  expect(file.suggestedFilename()).toBe("observer-empfangsstatistik-6h.csv");
  const stream=await file.createReadStream();
  let csv="";
  for await(const part of stream)csv+=part.toString();
  expect(csv).toContain("HE-A");
  expect(csv).not.toContain("RP-B");
  expect(csv).not.toContain("mqtt-secret");
  await expect(page.locator("body")).not.toContainText("PRIVATE_PACKET");
});

test("Ungültige Observer-Antwort führt zu Hinweis statt weißer Admin-Seite",async({page})=>{
  await mockObserverAdmin(page,true);
  await loginAsSyntheticAdmin(page);
  await expect(page.getByText("Unvollständige Observer-Statistik vom Backend.",{exact:false})).toBeVisible();
  await expect(page.getByRole("heading",{name:"MQTT und Observer"})).toBeVisible();
});

test("Paketempfang wird über echte Observer-IDs statt erfundene Hops verglichen",async({page},info)=>{
  await mockObserverAdmin(page);
  await loginAsSyntheticAdmin(page);
  await expect(page.getByRole("table",{name:"Interne Observer-Empfangsauswertung"}))
    .toContainText("cafebabe11223344");
  await page.getByRole("button",{name:"Observer-Empfangsvergleich für #17"}).click();
  const detail=page.getByRole("region",{name:"Paket-Empfangsvergleich"});
  await expect(detail).toContainText("2 Beobachtungen von 2 Observern");
  await expect(detail.getByRole("table",{name:"Einzelne Observer-Empfangsnachweise"}))
    .toContainText("RP-B");
  await expect(detail).toContainText("+8000 ms");
  await expect(detail).not.toContainText("not-for-export");
  await detail.getByRole("button",{name:"Pfadvarianten aus geschützten Empfangsdaten prüfen"}).click();
  await expect(detail.getByRole("table",{name:"Beobachtete Pfadkandidaten"})).toContainText("Gleicher Inhalt, abweichender Frame");
  await expect(detail.getByRole("table",{name:"Beobachtete Pfadkandidaten"})).toContainText("Exakter Frame");
  const trie=detail.getByRole("region",{name:"Scrollbarer Hashpfadgraph"});
  await expect(trie).toBeVisible();
  await trie.screenshot({path:`test-results/litescope-pfadgraph-${info.project.name}.png`,animations:"disabled"});
  await page.getByRole("button",{name:"Farbschema umschalten"}).click();
  await trie.screenshot({path:`test-results/litescope-pfadgraph-${info.project.name}-dark.png`,animations:"disabled"});
  await page.getByRole("button",{name:"Farbschema umschalten"}).click();
  await expect(detail).toContainText("kein Beweis einer Funkstrecke");
  await expect(detail.getByRole("table",{name:"Beobachtete Pfadkandidaten"})).toContainText("Ankerfolge ist Präfix des Kandidaten");
  await detail.getByLabel("Nur abweichende Funkframes anzeigen").check();
  await detail.getByRole("button",{name:"Pfadvarianten aus geschützten Empfangsdaten prüfen"}).click();
  await expect(detail).toContainText("1 zusätzliche Paketbeobachtung(en)");
  await expect(detail.getByRole("table",{name:"Beobachtete Pfadkandidaten"})).not.toContainText("Exakter Frame");
  const csvRequest=page.waitForEvent("download");
  await detail.getByRole("button",{name:"Angezeigte Pfadkandidaten als CSV exportieren"}).click();
  const candidateArchive=await csvRequest;
  expect(candidateArchive.suggestedFilename()).toBe("observer-pfadkandidaten-17.csv");
  let candidateCsv="";
  const dataStream=await candidateArchive.createReadStream();
  for await(const part of dataStream) candidateCsv+=part.toString();
  expect(candidateCsv).toContain("RP-B");
  expect(candidateCsv).toContain("receipt_id");
  expect(candidateCsv).toContain(';"22"');
  expect(candidateCsv).toContain("Ankerfolge ist Präfix des Kandidaten");
  expect(candidateCsv).not.toContain("mqtt-secret");

  await detail.getByRole("button",{name:"Paketbeleg öffnen"}).click();
  await expect(detail).toContainText("Beobachtung #22");
  await detail.getByRole("button",{name:"Vergleich schließen"}).click();
  await expect(detail).toHaveCount(0);
});


test("Observervergleich verwirft widersprüchliche Aggregatwerte vor Anzeige und Export",async({page})=>{
 await mockObserverAdmin(page);
 await page.route("**/api/admin/observer/compare?*",async route=>{
  const url=new URL(route.request().url());
  await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({
   source:"admin_observer_metadata",mode:url.searchParams.get("mode")||"frame",
   observer_a:"HE-A",observer_b:"RP-B",window_hours:24,
   since:"2026-11-01T00:00:00Z",until:"2026-11-01T01:00:00Z",
   total_packets:2,only_a:1,both:1,only_b:1,
   shared_latest_observation_id:"not-a-numeric-id",evidence:"invalid fixture"
  })});
 });
 await loginAsSyntheticAdmin(page);
 const comparison=page.getByRole("region",{name:"Zwei Observer vergleichen"});
 await comparison.getByLabel("Observer A",{exact:true}).selectOption("HE-A");
 await comparison.getByLabel("Observer B",{exact:true}).selectOption("RP-B");
 await comparison.getByRole("button",{name:"Vergleichen"}).click();
 await expect(comparison).toContainText("Unvollständiger oder widersprüchlicher Observer-Vergleich.");
 await expect(comparison.getByRole("button",{name:"Vergleich als CSV exportieren"})).toHaveCount(0);
 await expect(comparison.getByRole("button",{name:"Gemeinsamen Frame-Empfang öffnen"})).toHaveCount(0);
});

test("Observervergleich trennt Roh-Frames und pfadunabhängige Empfangskandidaten",async({page})=>{
 await mockObserverAdmin(page);
 await loginAsSyntheticAdmin(page);
 const comparison=page.getByRole("region",{name:"Zwei Observer vergleichen"});
 await comparison.getByLabel("Observer A",{exact:true}).selectOption("HE-A");
 await comparison.getByLabel("Observer B",{exact:true}).selectOption("RP-B");
 await comparison.getByRole("button",{name:"Vergleichen"}).click();
 await expect(comparison).toContainText("Vergleich exakter Funkframes geladen.");
 await expect(comparison).toContainText("2 zeitlich getrennte Empfangsgruppen");
 await comparison.getByLabel("Vergleichsgrundlage").selectOption("content");
 await expect(comparison).toContainText("Auswahl geändert. Erneut vergleichen.");
 await comparison.getByRole("button",{name:"Vergleichen"}).click();
 await expect(comparison).toContainText("Vergleich pfadunabhängiger Inhaltskandidaten geladen.");
 await expect(comparison).toContainText("1 zeitlich getrennte Empfangsgruppen");
 await expect(comparison).toContainText("keine bewiesene Weiterleitung");
 const csvReady=page.waitForEvent("download");
 await comparison.getByRole("button",{name:"Vergleich als CSV exportieren"}).click();
 const csvArchive=await csvReady;
 expect(csvArchive.suggestedFilename()).toBe("observer-vergleich-24h-content.csv");
 let csv="";
 for await(const chunk of await csvArchive.createReadStream())csv+=chunk.toString();
 expect(csv).toContain("content");
 expect(csv).toContain("HE-A");
 expect(csv).not.toContain("packet_payload");
 const jsonReady=page.waitForEvent("download");
 await comparison.getByRole("button",{name:"Vergleich als JSON exportieren"}).click();
 const jsonArchive=await jsonReady;
 expect(jsonArchive.suggestedFilename()).toBe("observer-vergleich-24h-content.json");
 let raw="";
 for await(const chunk of await jsonArchive.createReadStream())raw+=chunk.toString();
 const evidence=JSON.parse(raw) as Record<string,unknown>;
 expect(evidence).toMatchObject({mode:"content",observer_a:"HE-A",observer_b:"RP-B",both:1});
 expect(Object.keys(evidence)).toHaveLength(13);
 expect(evidence.shared_latest_observation_id).toBe("17");
 await comparison.getByRole("button",{name:"Inhaltskandidaten-Ankerpaket öffnen"}).click();
 await expect(page.getByRole("region",{name:"Paket-Empfangsvergleich"})).toContainText("Beobachtung #17");
 await page.getByLabel("Observer-Statistik-Zeitraum").selectOption("6");
 await expect(comparison).toContainText("Zeitraum oder Observerliste geändert. Erneut vergleichen.");
 await expect(comparison).not.toContainText("1 zeitlich getrennte Empfangsgruppen");
 await comparison.getByRole("button",{name:"Vergleichen"}).click();
 await expect(comparison).toContainText("Vergleich pfadunabhängiger Inhaltskandidaten geladen.");
});

test("ADVERT-Präfixmatrix öffnet Node-Drilldown ohne SHA-Pseudonyme als Public Keys zu missbrauchen",async({page})=>{
 await mockObserverAdmin(page);
 await loginAsSyntheticAdmin(page);
 const matrix=page.getByRole("article",{name:"Hashmatrix signaturgeprüfter öffentlicher ADVERT-Präfixe"});
 await expect(matrix.getByRole("heading",{name:"Hashmatrix öffentlicher ADVERT-Präfixe"})).toBeVisible();
 await expect(matrix).toContainText("2 Nodes mit belegtem 1-Byte-Präfix");
 // Pseudonymous Observer IDs are not full local repeater public keys.
 await expect(matrix.getByRole("button",{name:"Lokalen Repeater zum Hop-Test"})).toHaveCount(0);
 await matrix.getByRole("button",{name:"Präfix ab"}).click();
 await expect(matrix).toContainText("Signierter Repeater A");
 await expect(matrix).toContainText("Signierter Repeater B");
 await expect(matrix).toContainText("mehrdeutig");
 await matrix.getByRole("button",{name:"Signierter Repeater A"}).click();
 const detail=page.getByRole("region",{name:"Knotendetail "+("ab"+"10".repeat(31))});
 await expect(detail.getByRole("heading",{name:/Knotendetail/})).toBeVisible();
 await expect(detail).toContainText("ADVERT-Verfügbarkeit");
 await expect(detail).toContainText("Signierter Repeater A");
 await matrix.getByRole("button",{name:"2 Byte"}).click();
 await matrix.getByRole("button",{name:"Präfix ab"}).click();
 await expect(matrix).toContainText("ab10");
 await expect(matrix).toContainText("ab21");

});

test("Fehlerhafte Netzwerk-API leert die zentrale Hashmatrix ohne Admin-Absturz",async({page})=>{
 await mockObserverAdmin(page);
 await page.route("**/api/admin/observer/network?*",route=>route.fulfill({
  status:200,contentType:"application/json",body:JSON.stringify({nodes:[],window_hours:24}),
 }));
 await loginAsSyntheticAdmin(page);
 await expect(page.getByText("Unvollständige öffentliche ADVERT-Netzantwort vom geschützten Backend.")).toBeVisible();
 await expect(page.getByRole("heading",{name:"MQTT und Observer"})).toBeVisible();
 await expect(page.getByRole("article",{name:"Hashmatrix signaturgeprüfter öffentlicher ADVERT-Präfixe"})).toHaveCount(0);
});

test("MHC-Integration unterscheidet vollständiges Negativfenster von Unterbrechung und Abbruch",async({page},info)=>{
 await mockObserverAdmin(page);
 const fixture=(id:string,label:string,status:string,targetStatus:string)=>({
  id,label,starts_at:"2026-10-29T15:00:00Z",ends_at:"2026-10-29T15:10:00Z",
  status,receipts:0,paths_truncated:false,paths:[],
  expected_observers:["HE-A"],
  observers:[{observer_id:"HE-A",receipts:0,status:targetStatus}],
 });
 await page.route("**/api/admin/observer/mhc-sessions",route=>route.fulfill({
  contentType:"application/json",
  body:JSON.stringify({
   sessions:[
    fixture("a".repeat(32),"Vollständiges Fenster","finished","not_observed"),
    fixture("b".repeat(32),"MQTT-Unterbrechung","interrupted","undetermined"),
    fixture("c".repeat(32),"Manueller Abbruch","stopped","undetermined"),
    {...fixture("d".repeat(32),"Scope-Test","finished","observed"),receipts:1,observers:[{observer_id:"HE-A",receipts:1,status:"observed"}],scopes:[{observer_id:"HE-A",receipts:1,state:"ambiguous",names:["#HE","#he"]}],scopes_truncated:false},
   ],
   has_more:false,next_cursor:"0",
  }),
 }));
 await loginAsSyntheticAdmin(page);
 const panel=page.getByRole("region",{name:"Autorisierter Mesh Health Check"});
 const table=panel.getByRole("table",{name:"MHC-Testsitzungen"});
 await expect(table).toContainText("Vollständiges Fenster");
 await expect(table).toContainText("MQTT-Unterbrechung");
 await expect(table).toContainText("Manueller Abbruch");
 await expect(table).toContainText("Manuell abgebrochen");
 const scopeRow=table.getByRole("row").filter({hasText:"Scope-Test"});
 await expect(scopeRow).toContainText("Mehrdeutige Namenskandidaten · #HE, #he");
 expect(await scopeRow.evaluate(row=>getComputedStyle(row).display)).toBe(info.project.name==="mobile"?"grid":"table-row");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await scopeRow.screenshot({path:`test-results/mhc-scope-history-${info.project.name}-light.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 await scopeRow.screenshot({path:`test-results/mhc-scope-history-${info.project.name}-dark.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 const complete=table.getByRole("row").filter({hasText:"Vollständiges Fenster"});
 await expect(complete).toContainText("0 %");
 await expect(complete).toContainText("kein Empfang im abgeschlossenen Testfenster");
 for(const label of ["MQTT-Unterbrechung","Manueller Abbruch"]){
  const row=table.getByRole("row").filter({hasText:label});
  await expect(row).toContainText("nicht abschließend bestimmbar");
  await expect(row).toContainText("Nicht bestimmbar");
  await expect(row).not.toContainText("0 %");
 }
});

test("Node → Observer → gespeicherter Paketbeleg ist über die gemeinsamen Admin-Ansichten erreichbar",async({page})=>{
 await mockObserverAdmin(page);
 await loginAsSyntheticAdmin(page);
 const explorer=page.getByRole("region",{name:"Zentraler Node- und Routing-Explorer"});
 await explorer.getByRole("table",{name:"Bekannte Observer-Nodes"}).getByRole("row",{name:/Signierter Repeater A/}).getByRole("button",{name:"Verlauf"}).click();
 const node=explorer.getByRole("region",{name:"Knotendetail "+("ab"+"10".repeat(31))});
 await expect(node.getByRole("button",{name:"Observer HE-A aus Node-Analyse öffnen"})).toBeVisible();
 await node.getByRole("button",{name:"Observer HE-A aus Node-Analyse öffnen"}).click();
 const observer=node.getByRole("region",{name:"Observer-Detail HE-A"});
 await expect(observer).toContainText("2");
 await expect(observer.getByRole("button",{name:"Paketdetails"})).toBeVisible();
 await observer.getByRole("button",{name:"Paketdetails"}).click();
 await expect(page.getByRole("region",{name:"Paket-Empfangsvergleich"})).toBeVisible();
 await observer.getByRole("button",{name:"Node-Dashboard"}).click();
 const second=explorer.getByRole("region",{name:"Knotendetail "+("ab"+"21".repeat(31))});
 await expect(second).toBeVisible();
 await expect(second).toContainText("Signierter Repeater B");
 await expect(explorer.getByRole("region",{name:"Observer-Detail HE-A"})).toHaveCount(0);
});


test("Observer-Statistik → verifizierter ADVERT-Node öffnet den bestehenden Node-Viewer",async({page})=>{
 await mockObserverAdmin(page);
 await loginAsSyntheticAdmin(page);
 const summary=page.getByRole("region",{name:"Observer-Netzwerkanalyse"});
 await summary.getByRole("table",{name:"Observer-Statistik"}).getByRole("row",{name:/HE-A/}).getByRole("button",{name:"Öffnen"}).click();
 const detail=summary.getByRole("region",{name:"Observer-Detail HE-A"});
 await expect(detail.getByRole("button",{name:"Node-Dashboard"})).toBeVisible();
 await detail.getByRole("button",{name:"Node-Dashboard"}).click();
 const node=summary.getByRole("region",{name:"Knotendetail "+("ab"+"21".repeat(31))});
 await expect(node).toBeVisible();
 await expect(node).toContainText("Signierter Repeater B");
});


test("CoreScope-Wiederholungsgruppe öffnet echten Paketbeleg statt eines isolierten Statistik-Widgets",async({page})=>{
 await mockObserverAdmin(page);
 await loginAsSyntheticAdmin(page);
 const summary=page.getByRole("region",{name:"Observer-Netzwerkanalyse"});
 const repeats=summary.getByRole("table",{name:"Wiederholungskandidaten"});
 await expect(repeats).toContainText("cafebabe11223344");
 await repeats.getByRole("button",{name:"Gespeicherten Empfang öffnen"}).click();
 const evidence=page.getByRole("region",{name:"Paket-Empfangsvergleich"});
 await expect(evidence).toContainText("2 Beobachtungen von 2 Observern");
});


test("Gemeinsam empfangene Pakete öffnen belegte Observer-Einzelempfänge",async({page})=>{
 await mockObserverAdmin(page);
 await loginAsSyntheticAdmin(page);
 const summary=page.getByRole("region",{name:"Observer-Netzwerkanalyse"});
 const table=summary.getByRole("table",{name:"Mehrbeobachter-Empfangsvergleich"});
 await expect(table).toContainText("cafebabe11223344");
 await table.getByRole("button",{name:"Empfangsbelege vergleichen"}).click();
 const detail=page.getByRole("region",{name:"Paket-Empfangsvergleich"});
 await expect(detail).toContainText("2 Beobachtungen von 2 Observern");
});


test("Begrenzte CoreScope-, Scope- und Beacon-Kataloge zeigen keine vorgetäuschte Vollständigkeit",async({page})=>{
 await mockObserverAdmin(page,false,true);
 await loginAsSyntheticAdmin(page);
 const root=page.getByRole("region",{name:"Observer-Netzwerkanalyse"});
 for(const phrase of [
  "Mehr als 100 Observer-/Regionsgruppen",
  "Mehr als 64 Paket-/Routinggruppen",
  "Mehr als 128 Scope-Gruppen",
  "Mehr als 256 Paketpfad-/Hashbreitengruppen",
  "Mehr als 1.000 Observer-/Paketgruppen",
  "Mehr als 100 TRACE-Gruppen",
  "Mehr als 100 Wiederholungsgruppen",
  "Mehr als 50 gemeinsame Empfangsgruppen",
 ]){
  await expect(root.getByText(phrase,{exact:false})).toBeVisible();
 }
 const scope=root.getByRole("table",{name:"Route- und Scope-Profile"});
 await expect(scope).toContainText("Unbekannt");
 await expect(scope).not.toContainText("Flood");
});

test("CoreScope-Scope-Gruppen führen zu tatsächlich gespeicherten Paketbelegen",async({page})=>{
 await mockObserverAdmin(page,false,true);
 await loginAsSyntheticAdmin(page);
 const root=page.getByRole("region",{name:"Observer-Netzwerkanalyse"});
 const scope=root.getByRole("table",{name:"Route- und Scope-Profile"});
 await expect(scope).toContainText("Unbekannt");
 await scope.getByRole("button",{name:"Scope-Beleg öffnen"}).click();
 await expect(page.getByRole("region",{name:"Paket-Empfangsvergleich"})).toContainText("2 Beobachtungen von 2 Observern");
});

test("Paketpfad- und Hashbreitenmatrix öffnet belegte Empfangsdetails",async({page})=>{
 await mockObserverAdmin(page,false,true);
 await loginAsSyntheticAdmin(page);
 const root=page.getByRole("region",{name:"Observer-Netzwerkanalyse"});
 const matrix=root.getByRole("table",{name:"Paketpfad- und Hashbreitenmatrix"});
 await expect(matrix).toContainText("3");
 await matrix.getByRole("button",{name:"Pfad-Beleg öffnen"}).click();
 await expect(page.getByRole("region",{name:"Paket-Empfangsvergleich"})).toContainText("2 Beobachtungen von 2 Observern");
});

test("Scope- und Hashbreitenfilter begrenzen die angezeigten Audit-CSV-Gruppen gemeinsam",async({page})=>{
 await mockObserverAdmin(page,false,true);
 await loginAsSyntheticAdmin(page);
 const root=page.getByRole("region",{name:"Observer-Netzwerkanalyse"});
 const scope=root.getByRole("table",{name:"Route- und Scope-Profile"});
 const path=root.getByRole("table",{name:"Paketpfad- und Hashbreitenmatrix"});
 await expect(scope.getByRole("button",{name:"Scope-Beleg öffnen"})).toHaveCount(1);
 await expect(path.getByRole("button",{name:"Pfad-Beleg öffnen"})).toHaveCount(1);
 await root.getByRole("combobox",{name:"Scope-Zustand filtern"}).selectOption("unresolved");
 await root.getByRole("combobox",{name:"Matrix-Hashbreite filtern"}).selectOption("3");
 await expect(scope.getByRole("button",{name:"Scope-Beleg öffnen"})).toHaveCount(1);
 await expect(path.getByRole("button",{name:"Pfad-Beleg öffnen"})).toHaveCount(0);
 const received=page.waitForEvent("download");
 await root.getByRole("button",{name:"Routing-Audit als CSV exportieren"}).click();
 const download=await received;
 let contents="";
 const stream=await download.createReadStream();
 for await(const part of stream)contents+=part.toString();
 expect(contents).toContain('"scope_profile";');
 expect(contents).not.toContain('"path_profile";');
 expect(contents).toContain('"catalog_limit";');
 await root.getByRole("combobox",{name:"Matrix-Hashbreite filtern"}).selectOption("2");
 await expect(path.getByRole("button",{name:"Pfad-Beleg öffnen"})).toHaveCount(1);
});

test("Zwei-Observer-Vergleich akzeptiert verifizierte manuelle Kennungen außerhalb der begrenzten Liste",async({page})=>{
 await mockObserverAdmin(page);
 await loginAsSyntheticAdmin(page);
 const comparison=page.getByRole("region",{name:"Zwei Observer vergleichen"});
 await comparison.getByRole("textbox",{name:"Observer A manuell"}).fill("external-observer-a");
 await comparison.getByRole("textbox",{name:"Observer B manuell"}).fill("external-observer-b");
 await comparison.getByRole("button",{name:"Vergleichen"}).click();
 await expect(comparison).toContainText("external-observer-a");
 await expect(comparison).toContainText("external-observer-b");
 await expect(comparison).toContainText("Vergleich exakter Funkframes geladen.");
 await comparison.getByRole("textbox",{name:"Observer A manuell"}).fill("external-observer-b");
 await comparison.getByRole("button",{name:"Vergleichen"}).click();
 await expect(comparison).toContainText("Bitte zwei unterschiedliche Observer auswählen.");
 await expect(comparison.getByRole("button",{name:"Vergleich als JSON exportieren"})).toHaveCount(0);
});

for(const theme of ["light", "dark"] as const) {
 test(`Geschützte Analyseansichten – visuelle Testdaten (${theme})`,async({page},info)=>{
   await mockObserverAdmin(page);
   await loginAsSyntheticAdmin(page);
   if(theme==="dark") await page.getByRole("button",{name:"Farbschema umschalten"}).click();
   await expect(page.locator("html")).toHaveAttribute("data-theme",theme);
   const summary=page.getByRole("region",{name:"Observer-Netzwerkanalyse"});
   const explorer=page.getByRole("region",{name:"Zentraler Node- und Routing-Explorer"});
   await expect(summary.getByRole("table",{name:"Observer-Statistik"})).toContainText("HE-A");
   await expect(explorer.getByRole("table",{name:"Bekannte Observer-Nodes"})).toContainText("Signierter Repeater A");
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   await summary.screenshot({path:`test-results/observer-summary-${info.project.name}-${theme}.png`,animations:"disabled"});
   await explorer.screenshot({path:`test-results/observer-network-${info.project.name}-${theme}.png`,animations:"disabled"});
 });
}


test("Geschützter RF-Flottenvergleich verwendet nur autorisierte deklarierte Messungen",async({page},info)=>{
 await mockObserverAdmin(page);
 await loginAsSyntheticAdmin(page);
 const root=page.getByRole("region",{name:"Observer-Netzwerkanalyse"});
 await root.getByRole("button",{name:"Funkparameter und TX-Airtime auswerten"}).click();
 const panel=root.getByRole("region",{name:"Observer-Funkparameter und Airtime"});
 const end=new Date(Date.now()-60000).toISOString(),start=new Date(Date.parse(end)-3600000).toISOString();
 const base={source:"Synthetischer TX-Messbericht",start,end,frequency_mhz:869.618,bandwidth_khz:62.5,sf:8,cr:8};
 await panel.getByLabel("Autorisierte Messdaten als JSON einfügen").fill(JSON.stringify([
  {...base,observer_id:"HE-A",tx_airtime_ms:36000},{...base,observer_id:"RP-B",sf:9},{...base,observer_id:"UNBEKANNT",tx_airtime_ms:0}
 ]));
 await expect(panel.getByRole("button",{name:"RF-Messdaten auswerten"})).toBeDisabled();
 await panel.getByRole("checkbox").check();
 await panel.getByRole("button",{name:"RF-Messdaten auswerten"}).click();
 const table=panel.getByRole("table",{name:"RF-Flottenvergleich"});
 await expect(table.getByRole("row")).toHaveCount(3);
 await expect(table).toContainText("1 %");
 await expect(table).toContainText("Nicht bestimmbar");
 await expect(table).not.toContainText("UNBEKANNT");
 await panel.screenshot({path:`test-results/rf-flottenvergleich-${info.project.name}.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 await panel.screenshot({path:`test-results/rf-flottenvergleich-${info.project.name}-dark.png`,animations:"disabled"});
 await panel.getByLabel("Observer suchen").fill("HE-A");
 await expect(table.getByRole("row")).toHaveCount(2);
 const pending=page.waitForEvent("download");
 await panel.getByRole("button",{name:"Gefilterte RF-Auswertung als JSON exportieren"}).click();
 const file=await pending,stream=await file.createReadStream();
 let json="";for await(const part of stream)json+=part.toString();
 expect(JSON.parse(json).rows.map((r:{observer_id:string})=>r.observer_id)).toEqual(["HE-A"]);
 await panel.getByLabel("Observer suchen").fill("");
 await panel.getByText("RF-Profile geografisch vergleichen",{exact:true}).click();
 const geo=panel.locator(".rf-neighbor-review");
 const position={source:"Synthetischer Standort",lat:50,lon:8,verified_on:new Date(Date.now()-86400000).toISOString().slice(0,10)};
 await geo.getByLabel("Autorisierte Standorte für RF-Vergleich (JSON)").fill(JSON.stringify([{...position,observer_id:"HE-A"},{...position,observer_id:"RP-B",lat:50.01},{...position,observer_id:"UNBEKANNT"}]));
 await expect(geo.getByRole("button",{name:"Standorte für RF-Vergleich übernehmen"})).toBeDisabled();
 await geo.getByRole("checkbox").check();
 await geo.getByRole("button",{name:"Standorte für RF-Vergleich übernehmen"}).click();
 await geo.getByLabel("RF-Bezugsobserver").selectOption("HE-A");
 const geoTable=geo.getByRole("table",{name:"Geografischer RF-Profilvergleich"});
 await expect(geoTable.getByRole("row")).toHaveCount(2);
 await expect(geoTable).toContainText("RP-B");
 await expect(geoTable).toContainText("SF");
 await expect(geoTable).not.toContainText("UNBEKANNT");
 const geoPending=page.waitForEvent("download");
 await geo.getByRole("button",{name:"RF-Profilvergleich ohne Koordinaten exportieren"}).click();
 const geoFile=await geoPending,geoStream=await geoFile.createReadStream();
 let report="";for await(const part of geoStream)report+=part.toString();
 const data=JSON.parse(report);
 expect(data.rows.map((r:{observer_id:string})=>r.observer_id)).toEqual(["RP-B"]);
 expect(data.rows[0].different_fields).toEqual(["SF"]);
 expect(data.rows[0]).not.toHaveProperty("lat");
 await geo.screenshot({path:`test-results/rf-flottenvergleich-nachbarn-${info.project.name}-dark.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 await geo.screenshot({path:`test-results/rf-flottenvergleich-nachbarn-${info.project.name}-light.png`,animations:"disabled"});
});

test("Geschützter Scope-Audit verknüpft Deklaration mit eindeutigem gespeicherten Empfangsbeleg",async({page},info)=>{
 await mockObserverAdmin(page);
 const id="ab"+"10".repeat(31),at=new Date(Date.now()-60000).toISOString(),declared=new Date(Date.now()-1800000).toISOString();
 await page.route(/\/api\/admin\/observer\/scope-candidates\?/,async route=>{
  const params=new URL(route.request().url()).searchParams;
  expect(params.get("id")).toBe(id);
  expect(params.get("hours")).toBe("24");
  await route.fulfill({contentType:"application/json",body:JSON.stringify({node_id:id,window_hours:24,ids:["17"],truncated:false})});
 });
 await page.route(/\/api\/admin\/observer\/receipts\?/,async route=>{
  expect(new URL(route.request().url()).searchParams.get("id")).toBe("17");
  await route.fulfill({contentType:"application/json",body:JSON.stringify({
   anchor_id:"17",anchor_received_at:at,packet_version:0,packet_type:5,route_type:0,transport_code1:"1234",scope_state:"unresolved",
   path_hashes:["ab"],path_resolution_limited:false,path_resolutions:[{hash:"ab",state:"unique",matches:[{id,prefix_evidence:"full_prefix_match"}]}]
  })});
 });
 await loginAsSyntheticAdmin(page);
 const root=page.getByRole("region",{name:"Observer-Netzwerkanalyse"});
 await root.getByRole("button",{name:"Repeater-Scope-Soll-Ist-Audit öffnen"}).click();
 const panel=root.getByRole("region",{name:"Repeater-Scope-Soll-Ist-Audit"});
 await panel.getByLabel("Autorisierte Scope-Deklarationen mit gespeicherten Empfangs-IDs als JSON einfügen").fill(JSON.stringify([
  {repeater_id:id,source:"Synthetische Deklaration",declared_at:declared,scope_codes:["1234","abcd"],wildcard:false,observation_ids:[]}
 ]));
 await expect(panel.getByRole("button",{name:"Gespeicherte Scope-Belege vergleichen"})).toBeDisabled();
 await panel.getByRole("checkbox").check();
 await panel.getByRole("button",{name:"Gespeicherte Scope-Belege vergleichen"}).click();
 const table=panel.getByRole("table",{name:"Scope-Audit je Repeater"});
 await expect(table).toContainText("Nicht beobachtet: abcd");
 await expect(table).toContainText("1 vergleichbar · 0 ausgeschlossen");
 await panel.screenshot({path:`test-results/repeater-scope-audit-${info.project.name}.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 await panel.screenshot({path:`test-results/repeater-scope-audit-${info.project.name}-dark.png`,animations:"disabled"});
 const pending=page.waitForEvent("download");
 await panel.getByRole("button",{name:"Gefiltertes Scope-Audit als JSON exportieren"}).click();
 const file=await pending,stream=await file.createReadStream();
 let json="";for await(const part of stream)json+=part.toString();
 expect(JSON.parse(json).results[0].observed_codes).toEqual(["1234"]);
});

test("Zentraler Operator-Messkatalog verbindet sichere Verwaltung und RF-Auswertung",async({page},info)=>{
 await mockObserverAdmin(page);
 const end=new Date(Date.now()-60000).toISOString(),start=new Date(Date.parse(end)-3600000).toISOString();
 const sample={observer_id:"HE-A",source:"Synthetische Messquelle",start,end,frequency_mhz:869.618,bandwidth_khz:62.5,sf:8,cr:8,tx_airtime_ms:36000};
 const expires_at=new Date(Date.now()+86400000).toISOString();
 let rows:unknown[]=[],revision="",stepUp=false,writes=0;
 await page.route(/\/api\/admin\/step-up\/(request|verify)$/,route=>{
  if(route.request().url().endsWith("/verify"))stepUp=true;
  return route.fulfill({contentType:"application/json",body:JSON.stringify({challenge:"b".repeat(64),status:"confirmed"})});
 });
 await page.route(/\/api\/admin\/observer\/evidence-catalog\?/,async route=>{
  expect(new URL(route.request().url()).searchParams.get("kind")).toBe("rf");
  if(route.request().method()==="PUT"){
   const input=route.request().postDataJSON();
   expect(stepUp).toBe(true);expect(input.revision).toBe(revision);expect(input.confirm_authorized).toBe(true);
   expect(route.request().headers()["x-csrf-token"]).toBe("c".repeat(64));
   expect(input.rows).toEqual([sample]);rows=input.rows;revision="a".repeat(32);writes++;stepUp=false;
   await route.fulfill({contentType:"application/json",body:JSON.stringify({kind:"rf",revision,expires_at,rows:[]})});return;
  }
  await route.fulfill({contentType:"application/json",body:JSON.stringify({kind:"rf",revision,rows,...(revision?{expires_at}:{})})});
 });
 await loginAsSyntheticAdmin(page);
 const catalog=page.getByRole("region",{name:"Zentraler freigegebener Analysedatenkatalog"});
 await catalog.getByRole("button",{name:"Katalogverwaltung öffnen"}).click();
 await catalog.getByRole("combobox",{name:"Analysedaten-Katalogtyp",exact:true}).selectOption("rf");
 await catalog.getByRole("button",{name:"Katalogstatus laden"}).click();
 await expect(catalog.getByText("Kein aktiver Katalog mit freigegebenen Datensätzen.")).toBeVisible();
 await catalog.getByLabel("Autorisierte Katalogdaten (JSON)").fill(JSON.stringify([sample]));
 await catalog.getByRole("checkbox",{name:/Ich habe Quelle/}).check();
 await catalog.getByLabel("Admin-Passwort").fill("synthetisches Passwort");
 await catalog.getByRole("button",{name:"Katalog-Einmalcode anfordern"}).click();
 await catalog.getByLabel("E-Mail-Einmalcode").fill("12345678");
 await catalog.getByRole("button",{name:"Katalog-Einmalcode bestätigen"}).click();
 await catalog.getByRole("button",{name:"Katalog verschlüsselt ersetzen"}).click();
 await expect(catalog.getByText(/Katalog verschlüsselt gespeichert/)).toBeVisible();
 expect(writes).toBe(1);
 await catalog.screenshot({path:`test-results/zentraler-analysedatenkatalog-${info.project.name}.png`,animations:"disabled"});
 const root=page.getByRole("region",{name:"Observer-Netzwerkanalyse"});
 await root.getByRole("button",{name:"Funkparameter und TX-Airtime auswerten"}).click();
 const panel=root.getByRole("region",{name:"Observer-Funkparameter und Airtime"});
 await panel.getByRole("button",{name:"Zentrale RF-/TX-Messwerte laden"}).click();
 await expect(panel.getByLabel("Autorisierte Messdaten als JSON einfügen")).toHaveValue(JSON.stringify([sample],null,2));
 await expect(panel.getByRole("button",{name:"RF-Messdaten auswerten"})).toBeDisabled();
 await panel.getByRole("checkbox").check();
 await panel.getByRole("button",{name:"RF-Messdaten auswerten"}).click();
 await expect(panel.getByRole("table",{name:"RF-Flottenvergleich"})).toContainText("1 %");
});

test("Explizit freigegebene MQTT-RF-Statusberichte erscheinen mit Quellzeit und Zählerdelta",async({page},info)=>{
 await mockObserverAdmin(page);
 await page.route("**/api/admin/observer/rf-status",async route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({enabled:true,source:"authorized_mqtt_reported_status",rows:[{
  observer_id:"HE-A",region:"HE",broker_source:"synthetic-broker",reported_at:"2026-10-28T12:00:00Z",profile:{frequency_mhz:869.618,bandwidth_khz:62.5,sf:8,cr:8},uptime_secs:1060,tx_air_secs:36,interval_seconds:60,tx_delta_seconds:6,tx_percent:10,interval_start:"2026-10-28T11:59:00Z",rolling_start:"2026-10-28T11:00:00Z",rolling_seconds:3600,rolling_tx_seconds:180,rolling_tx_percent:5
 }]})}));
 await loginAsSyntheticAdmin(page);
 const root=page.getByRole("region",{name:"Observer-Netzwerkanalyse"});
 await root.getByRole("button",{name:"Funkparameter und TX-Airtime auswerten"}).click();
 const panel=root.getByRole("region",{name:"Gemeldete MQTT-Funkparameter"});
 await panel.getByRole("button",{name:"MQTT-Statusberichte laden"}).click();
 const table=panel.getByRole("table",{name:"Automatische RF-Statusberichte"});
 await expect(table).toContainText("HE-A");await expect(table).toContainText("10 %");await expect(table).toContainText("869.618/62.5/8/8");await expect(table).toContainText("5 %");await expect(table).toContainText("60 min");
 await panel.getByRole("button",{name:"Gemeldete MQTT-Profile geografisch vergleichen"}).click();
 await expect(panel.getByText("RF-Profile geografisch vergleichen",{exact:true})).toBeVisible();
 await panel.getByRole("button",{name:"MQTT-Profilvergleich schließen"}).click();
 await panel.screenshot({path:`test-results/rf-status-${info.project.name}.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 await panel.screenshot({path:`test-results/rf-status-${info.project.name}-dark.png`,animations:"disabled"});
 await panel.getByLabel("Status-Observer suchen").fill("unbekannt");
 await expect(table).toHaveCount(0);
});

test("Signaturgeprüfte Standortangaben werden vor geographischer Übernahme getrennt bestätigt",async({page})=>{
 await mockObserverAdmin(page);
 await page.route("**/api/admin/observer/signed-geo",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({source:"signed_advert_exact_observer_key",rows:[{observer_id:"a".repeat(64),lat:50.5,lon:8.5,source:"Signaturgeprüftes ADVERT, eigene Standortangabe",verified_on:"2026-10-28"}]})}));
 await loginAsSyntheticAdmin(page);
 const root=page.getByRole("region",{name:"Observer-Netzwerkanalyse"});
 await root.getByRole("button",{name:"Funkparameter und TX-Airtime auswerten"}).click();
 const panel=root.getByRole("region",{name:"Observer-Funkparameter und Airtime"});
 const end=new Date(Date.now()-60000).toISOString(),start=new Date(Date.parse(end)-3600000).toISOString();
 await panel.getByLabel("Autorisierte Messdaten als JSON einfügen").fill(JSON.stringify([{observer_id:"HE-A",source:"Synthetischer Messbericht",start,end,frequency_mhz:869.618,bandwidth_khz:62.5,sf:8,cr:8}]));
 await panel.getByRole("checkbox").check();
 await panel.getByRole("button",{name:"RF-Messdaten auswerten"}).click();
 await panel.getByText("RF-Profile geografisch vergleichen",{exact:true}).click();
 const geo=panel.locator(".rf-neighbor-review");
 await geo.getByRole("button",{name:"Signierte Observer-Standorte aus ADVERTs laden"}).click();
 await expect(geo.getByLabel("Autorisierte Standorte für RF-Vergleich (JSON)")).toHaveValue(/Signaturgeprüftes ADVERT/);
 await expect(geo.getByRole("button",{name:"Standorte für RF-Vergleich übernehmen"})).toBeDisabled();
 await geo.getByRole("checkbox").check();
 await geo.getByRole("button",{name:"Standorte für RF-Vergleich übernehmen"}).click();
 await expect(geo).toContainText("0 von 1 RF-Messungen");
});

test("Geschützte MQTT-Scope-Selbstdeklarationen sind separat filterbar und öffnen den Repeater",async({page},info)=>{
 await mockObserverAdmin(page);
 const repeater="ab"+"10".repeat(31);
 await page.route("**/api/admin/observer/scope-reports",route=>route.fulfill({contentType:"application/json",body:JSON.stringify({enabled:true,source:"authorized_mqtt_self_scope_reports",rows:[{repeater_id:repeater,region:"HE",broker_source:"synthetic-source",reported_at:new Date(Date.now()-60000).toISOString(),reported_scope_names:["he","gi"],name_case_preserved:true,reported_wildcard:true}]})}));
 await loginAsSyntheticAdmin(page);
 const root=page.getByRole("region",{name:"Observer-Netzwerkanalyse"});
 await root.getByRole("button",{name:"Repeater-Scope-Soll-Ist-Audit öffnen"}).click();
 const panel=root.getByRole("region",{name:"Gemeldete Repeater-Scope-Deklarationen"});
 await panel.getByRole("button",{name:"MQTT-Scope-Deklarationen laden"}).click();
 const table=panel.getByRole("table",{name:"Automatische Scope-Berichte"});
 await expect(table).toContainText("he");await expect(table).toContainText("Ja");
 await panel.getByRole("button",{name:"Benannte Regionsdeklarationen vergleichen"}).click();
 const group=panel.getByRole("region",{name:"Regionsdeklarationen je Repeater"});
 await group.getByLabel("Exakter öffentlicher Scope-Name").fill("he");
 await expect(group.getByRole("table")).toContainText("Gemeldet");
 await group.getByLabel("Exakter öffentlicher Scope-Name").fill("HE");
 await expect(group.getByRole("table")).toContainText("Nicht aufgelistet");
 await panel.getByRole("button",{name:"Regionsdeklarationen schließen"}).click();
 await panel.screenshot({path:`test-results/scope-selbstberichte-${info.project.name}.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 await panel.screenshot({path:`test-results/scope-selbstberichte-${info.project.name}-dark.png`,animations:"disabled"});
 await table.getByRole("button",{name:repeater}).click();
 await expect(root.getByRole("region",{name:"Knotendetail "+repeater})).toBeVisible();
});
test("Observer-Distanzvergleich nutzt vorhandene ADVERT-Punkte mit ausdrücklicher Standortübernahme",async({page},info)=>{
 await mockObserverAdmin(page);
 const id="ab"+"21".repeat(31),at="2026-10-29T14:00:00Z";
 await page.route("**/api/admin/observer/detail?*",route=>route.fulfill({contentType:"application/json",body:JSON.stringify({
  source:"admin_observer_metadata",observer_id:"HE-A",region:"HE",window_hours:24,first_seen:at,last_seen:at,count:2,unique_packets:2,clock_samples:0,
  hourly:[],packet_profiles:[],recent_packets:[],recent_packets_truncated:false,broker_sources:[],verified_nodes:[],verified_nodes_truncated:false,
  coverage_points:[{id,name:"Synthetischer Node",role:2,latitude:50.1,longitude:8,observations:2,first_seen:at,last_seen:at}],coverage_points_truncated:false,evidence:"Synthetischer Test."
 })}));
 await loginAsSyntheticAdmin(page);
 const summary=page.getByRole("region",{name:"Observer-Netzwerkanalyse"});
 await summary.getByRole("table",{name:"Observer-Statistik"}).getByRole("row",{name:/HE-A/}).getByRole("button",{name:"Öffnen"}).click();
 const detail=summary.getByRole("region",{name:"Observer-Detail HE-A"});
 await detail.getByText("Geografische Empfangsdistanzen vergleichen",{exact:true}).click();
 const section=detail.locator('details[aria-label="Geografische Empfangsdistanzen"]');
 await section.getByLabel("Autorisierte Standortdaten für Empfangsdistanzen (JSON)").fill(JSON.stringify([{observer_id:"HE-A",lat:50,lon:8,source:"Synthetische Quelle",verified_on:"2026-10-28"}]));
 await expect(section.getByRole("button",{name:"Bezugsstandort übernehmen"})).toBeDisabled();
 await section.getByRole("checkbox").check();await section.getByRole("button",{name:"Bezugsstandort übernehmen"}).click();
 const table=section.getByRole("table",{name:"Beobachtete geografische Distanzen"});
 await expect(table).toContainText("11,12 km");
 await section.screenshot({path:`test-results/observer-empfangsdistanzen-${info.project.name}.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 await section.screenshot({path:`test-results/observer-empfangsdistanzen-${info.project.name}-dark.png`,animations:"disabled"});
 await section.getByLabel("Entfernungsradius").selectOption("5");await expect(table).toHaveCount(0);
});

test("Geschützte Empfangsliste filtert verschiedene Observer serverseitig",async({page},info)=>{
 await mockObserverAdmin(page);
 await loginAsSyntheticAdmin(page);
 const table=page.getByRole("table",{name:"Interne Observer-Empfangsauswertung"});
 await expect(table).toContainText("cafebabe11223344");
 const filter=page.getByLabel("Mindestzahl verschiedener Observer");
 const req2=page.waitForRequest(r=>r.url().includes("/observer/observations?")&&new URL(r.url()).searchParams.get("min_observers")==="2");
 await filter.selectOption("2");await req2;
 await expect(table).toContainText("2 Observer");
 const filterPanel=page.locator('[aria-label="Observer-Auswertung filtern"]');
 await filterPanel.screenshot({path:`test-results/min-observers-${info.project.name}-light.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 await filterPanel.screenshot({path:`test-results/min-observers-${info.project.name}-dark.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 const req3=page.waitForRequest(r=>r.url().includes("/observer/observations?")&&new URL(r.url()).searchParams.get("min_observers")==="3");
 await filter.selectOption("3");await req3;
 await expect(table).toHaveCount(0);
 await expect(page.getByText("Mehrfachbeobachtungen werden serverseitig",{exact:false})).toBeVisible();
 await filter.selectOption("");
 await expect(table).toContainText("cafebabe11223344");
});

test("Geschützte Analysearbeitsplätze sind separat erreichbar",async({page})=>{
  await mockObserverAdmin(page);
  await page.goto("/#Administration");
  const workspaces=page.getByRole("group",{name:"Geschützte Analysebereiche"});
  await expect(workspaces).toHaveCount(0);
  await loginAsSyntheticAdmin(page);
  await expect(workspaces).toBeVisible();
  await workspaces.getByRole("button",{name:"CoreScope · RF & Scope",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Observer-Netzwerkanalyse"})).toBeVisible();
  await expect(page.getByRole("button",{name:"Scope-Soll-Ist-Audit schließen"})).toBeVisible();
  await expect(page.getByRole("button",{name:"RF-Auswertung schließen"})).toBeVisible();
  await expect(page.getByRole("heading",{name:"MQTT und Observer",exact:true})).toHaveCount(0);
  await workspaces.getByRole("button",{name:"liteScope · Nodes & Routing",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Node-, Repeater- und Pfadanalyse"})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Observer-Netzwerkanalyse"})).toHaveCount(0);
  await workspaces.getByRole("button",{name:"MQTT-Konfiguration",exact:true}).click();
  await expect(page.getByRole("heading",{name:"MQTT und Observer",exact:true})).toBeVisible();
  await expect(page.getByRole("heading",{name:"Node-, Repeater- und Pfadanalyse"})).toHaveCount(0);
});


test("Beacon gerichtete Pfadsuche zeigt tatsächliche Empfangsregionen und öffnet den neuesten Beleg",async({page},info)=>{
 await mockObserverAdmin(page);
 await page.route("**/api/admin/observer/route-search?*",route=>{
  const q=new URL(route.request().url()).searchParams;
  expect(q.get("from")).toBe("a1");expect(q.get("to")).toBe("b2");expect(q.get("regions")).toBe("HE,RP");expect(q.get("shared_only")).toBe("1");
  return route.fulfill({contentType:"application/json",body:JSON.stringify({spans:[{path:["a1","c3","b2"],receipts:3,regions:[{region:"HE",receipts:2},{region:"RP",receipts:1}],latest_receipt:"17",last_seen:"2026-10-28T11:30:00Z"}],examined_receipts:4,invalid_candidates:0,receipt_limit_reached:false,result_limit_reached:false})});
 });
 await loginAsSyntheticAdmin(page);
 const root=page.getByRole("region",{name:"Gerichtete beobachtete Pfadsuche"});
 await root.getByLabel("Start-Pfadhash").fill("a1");
 await root.getByLabel("Ziel-Pfadhash").fill("b2");
 await root.getByLabel("Empfangsregionen (optional, kommagetrennt)").fill("HE,RP");
 await root.getByLabel("Nur in mindestens zwei Empfangsregionen belegte Abschnitte").check();
 await root.getByRole("button",{name:"Pfadabschnitte suchen"}).click();
 const table=root.getByRole("table",{name:"Beobachtete gerichtete Pfadabschnitte"});
 await expect(table).toContainText("a1 → c3 → b2");
 await expect(table).toContainText("HE: 2 · RP: 1");
 await expect(root).toContainText("nicht die tatsächliche geografische Route");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 if(info.project.name.includes("mobile"))await expect(table.locator("tbody tr").first()).toHaveCSS("display","grid");
 await root.screenshot({path:`test-results/beacon-gerichtete-pfadsuche-${info.project.name}-light.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 await root.screenshot({path:`test-results/beacon-gerichtete-pfadsuche-${info.project.name}-dark.png`,animations:"disabled"});
 const download=page.waitForEvent("download");
 await root.getByRole("button",{name:"Pfadabschnitte als CSV exportieren"}).click();
 const file=await download,stream=await file.createReadStream();
 let csv="";for await(const part of stream)csv+=part.toString();
 expect(csv).toContain("a1>c3>b2");expect(csv).toContain("HE");
 const receipt=page.waitForRequest(r=>new URL(r.url()).pathname.endsWith("/observer/receipts")&&new URL(r.url()).searchParams.get("id")==="17");
 await root.getByRole("button",{name:"Pfadbeleg #17 öffnen"}).click();await receipt;
 await expect(page.getByRole("region",{name:"Paket-Empfangsvergleich"})).toBeVisible();
});

test("Geschützte TRACE-SNR trennt Zielroute und Observer-Signal",async({page},info)=>{
 await mockObserverAdmin(page,false,false,true);
 await loginAsSyntheticAdmin(page);
 await page.getByRole("table",{name:"TRACE-Tag-Katalog"}).getByRole("button",{name:"Tag-Details"}).click();
 const detail=page.getByRole("region",{name:"TRACE-Details 77"});
 if(info.project.name==="mobile")await expect(detail.locator("tbody tr").first()).toHaveCSS("display","grid");
 await expect(detail).toContainText("TRACE-Zielpfad");
 await expect(detail).toContainText("aa · -2 dB");
 await expect(detail).toContainText("bb · 3,75 dB");
 await expect(detail).toContainText("Nicht gespeichert");
 await expect(detail).toContainText("7.0 dB");
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 const download=page.waitForEvent("download");
 await detail.getByRole("button",{name:"Geladene Belege als CSV"}).click();
 const file=await download;
 const stream=await file.createReadStream();
 let csv="";for await(const chunk of stream)csv+=chunk.toString();
 expect(csv).toContain("forwarded_snr_db");expect(csv).toContain("[-2,3.75]");
 await detail.screenshot({path:`test-results/observer-trace-snr-${info.project.name}-light.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 await detail.screenshot({path:`test-results/observer-trace-snr-${info.project.name}-dark.png`,animations:"disabled"});
});

test("Beacon Empfangsregionsverzeichnis bietet unabhängige regionale Detailbelege",async({page},info)=>{
 await mockObserverAdmin(page);
 const node="ab"+"10".repeat(31);
 const base={receipts:2,observers:2,verified_nodes:1,first_seen:"2026-10-28T10:00:00Z",last_seen:"2026-10-28T11:30:00Z",receipt_id:"17",average_rssi:-90,average_snr:4};
 await page.route("**/api/admin/observer/region-directory?*",route=>{
  const q=new URL(route.request().url()).searchParams;
  const region=q.get("region");expect(q.get("hours")).toBe("24");
  return route.fulfill({contentType:"application/json",body:JSON.stringify({source:"admin_observer_metadata",hours:24,since:"2026-10-28T00:00:00Z",until:"2026-10-29T00:00:00Z",...(region!==null?{region}:{}),regions:[{...base,key:"HE"},...(region===null?[{...base,key:"RP"}]:[])],observers:region===null?[{...base,key:"HE-A",observers:1,receipts:2},{...base,key:"HE-B",observers:1,receipts:1},{...base,key:"RP-B",observers:1,receipts:1}]:[{...base,key:"HE-A",observers:1,receipts:1},{...base,key:"HE-B",observers:1,receipts:1}],nodes:region===null?[]:[{...base,key:node}],...(region===null?{observer_regions:[{observer_id:"HE-A",regions:[{region:"HE",receipts:1},{region:"RP",receipts:1}],truncated:false},{observer_id:"HE-B",regions:[{region:"HE",receipts:1}],truncated:false},{observer_id:"RP-B",regions:[{region:"RP",receipts:1}],truncated:false}],rssi_distribution:{samples:4,missing_or_invalid:0,minimum:-90,maximum:-90,mean:-90,buckets:[{lower:-90,upper:-80,count:4}]},snr_distribution:{samples:4,missing_or_invalid:0,minimum:4,maximum:4,mean:4,buckets:[{lower:0,upper:5,count:4}]},traffic_overview:{total:4,unique_frames:2,observers:3,region_groups:2,hourly:[{hour:"2026-10-28T11:00:00Z",receipts:4,unique_frames:2,observers:3,rssi_samples:4,snr_samples:4,average_rssi:-90,average_snr:4}],regions:[{region:"HE",hour:"2026-10-28T11:00:00Z",receipts:2},{region:"RP",hour:"2026-10-28T11:00:00Z",receipts:2}]}}:{rssi_distribution:{samples:2,missing_or_invalid:0,minimum:-90,maximum:-90,mean:-90,buckets:[{lower:-90,upper:-80,count:2}]},snr_distribution:{samples:2,missing_or_invalid:0,minimum:4,maximum:4,mean:4,buckets:[{lower:0,upper:5,count:2}]},hourly:[{hour:"2026-10-28T11:00:00Z",receipts:2,unique_frames:1,observers:2,rssi_samples:2,snr_samples:2,average_rssi:-90,average_snr:4}],path_distribution:{hashed:1,empty:0,trace:1,unclassified:0,widths:[{value:2,receipts:1}],lengths:[{value:2,receipts:1}],hourly:[{hour:"2026-10-28T11:00:00Z",hashed:1,empty:0,trace:1,unclassified:0,multi_byte:1}]}}),node_roles:[{role:2,nodes:1}],regions_truncated:false,observers_truncated:false,nodes_truncated:false})});
 });
 await loginAsSyntheticAdmin(page);
 await page.getByRole("button",{name:"Empfangsregionsverzeichnis öffnen"}).click();
 const root=page.getByRole("region",{name:"Empfangsregionsverzeichnis",exact:true});
 await expect(root.getByRole("table",{name:"Empfangsregionen",exact:true})).toContainText("RP");
 await expect(root.getByRole("region",{name:"Node-Rollenverteilung"})).toContainText("Repeater");
 const traffic=root.getByRole("region",{name:"Regionsübergreifender Verkehr",exact:true});
 const allSignal=root.getByRole("region",{name:"Gesamte Empfangssignal- und Zeitstatistik"});
 await expect(allSignal.getByRole("img",{name:/RSSI-Mittelwert nach UTC-Stunde/})).toBeVisible();
 await allSignal.screenshot({path:`test-results/beacon-region-signal-${info.project.name}-light.png`,animations:"disabled"});
 await expect(traffic.getByRole("table",{name:"Regionale Stundenvergleiche"})).toContainText("RP");
 const heatmap=traffic.getByRole("region",{name:"Stündliche Verkehrs-Heatmap"});await expect(heatmap).toBeVisible();
 await expect(heatmap.getByRole("cell",{name:"2026-10-28T11:00:00Z: 4 Empfänge"})).toBeVisible();
 if(info.project.name==="mobile")await expect(heatmap.locator("tbody tr").first()).toHaveCSS("display","grid");
 await traffic.getByRole("checkbox",{name:/RP/}).uncheck();
 await expect(traffic.getByRole("table",{name:"Regionale Stundenvergleiche"})).not.toContainText("RP");
 await traffic.getByRole("checkbox",{name:/RP/}).check();
 await traffic.screenshot({path:`test-results/beacon-region-traffic-${info.project.name}-light.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 await traffic.screenshot({path:`test-results/beacon-region-traffic-${info.project.name}-dark.png`,animations:"disabled"});
 await allSignal.screenshot({path:`test-results/beacon-region-signal-${info.project.name}-dark.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 const rank=root.getByRole("table",{name:"Observer-Rangliste über alle Empfangsregionen"});
 await expect(rank.locator("tbody tr")).toHaveCount(3);
 await rank.getByRole("button",{name:"Observer HE-A öffnen",exact:true}).click();
 const choices=root.getByRole("region",{name:"Empfangsregionen des ausgewählten Observers"});
 await expect(choices.getByRole("button",{name:"RP · 1 Empfänge öffnen"})).toBeVisible();
 await choices.getByRole("button",{name:"HE · 1 Empfänge öffnen"}).click();
 await expect(root.getByRole("region",{name:"Observer-Detail HE-A"})).toBeVisible();
 await root.getByRole("region",{name:"Observer-Detail HE-A"}).getByRole("button",{name:"Schließen",exact:true}).click();
 await root.getByRole("button",{name:"Region HE öffnen"}).click();
 await expect(root.getByRole("table",{name:"Observer dieser Empfangsregion"})).toContainText("HE-A");
 await expect(root.getByRole("table",{name:"Signaturgeprüfte Nodes dieser Empfangsregion"})).toContainText(node);
 await expect(root.getByRole("region",{name:"Regionale Empfangssignal- und Zeitstatistik"})).toContainText("2 Messwerte");
 await expect(root.getByRole("region",{name:"Regionale Pfadstatistik"})).toContainText("Mehrbyte-Anteil");
 await expect(root.getByRole("img",{name:/SNR-Verteilung/})).toBeVisible();
 await expect(root.getByRole("table",{name:"Stündlicher RSSI- und SNR-Verlauf"})).toContainText("-90,0 dBm");
 if(info.project.name==="mobile")await expect(root.getByRole("table",{name:"Ausgewählte Empfangsregion"}).locator("tbody tr").first()).toHaveCSS("display","grid");
 await root.screenshot({path:`test-results/beacon-region-directory-${info.project.name}-light.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 await root.screenshot({path:`test-results/beacon-region-directory-${info.project.name}-dark.png`,animations:"disabled"});
 const pending=page.waitForEvent("download");
 await root.getByRole("button",{name:"Regionsauswertung als CSV"}).click();
 const stream=await (await pending).createReadStream();let csv="";for await(const chunk of stream)csv+=chunk.toString();
 expect(csv).toContain(node);expect(csv).toContain('"17"');
 await root.getByRole("button",{name:"Observer HE-A öffnen"}).click();
 await expect(root.getByRole("region",{name:"Observer-Detail HE-A"})).toBeVisible();
 await root.getByRole("button",{name:"Node-Detail öffnen",exact:true}).click();
 await expect(root.getByRole("region",{name:"Knotendetail "+node})).toBeVisible();
 await root.getByRole("button",{name:"Alle Empfangsregionen"}).click();
 await expect(root.getByRole("table",{name:"Empfangsregionen",exact:true})).toContainText("RP");
});

test("Beacon ADVERT-Rangliste sortiert serverseitig getrennte Empfangsarten",async({page},info)=>{
 await mockObserverAdmin(page);
 const id="ab"+"10".repeat(31),other="ab"+"21".repeat(31);
 await page.route("**/api/admin/observer/scope-reports?*",route=>{
  const q=new URL(route.request().url()).searchParams;expect(q.get("repeater_id")).toBe(other);
  return route.fulfill({contentType:"application/json",body:JSON.stringify({source:"authorized_mqtt_self_scope_reports",enabled:true,rows:[{repeater_id:other,region:"HE",broker_source:"broker-test",reported_at:new Date().toISOString(),reported_scope_names:["HE"],name_case_preserved:true,reported_wildcard:true}]})});
 });
 await page.route("**/api/admin/observer/advertisers?*",route=>{
  const q=new URL(route.request().url()).searchParams;const sort=q.get("sort"),region=q.get("region");expect(q.get("hours")).toBe("24");
  const a={id,name:"Signierter Repeater A",role:2,flood:12,direct:1,observers:2,regions:1};
  const b={id:other,name:"Signierter Repeater B",role:2,flood:2,direct:15,observers:2,regions:2};
  return route.fulfill({contentType:"application/json",body:JSON.stringify({source:"admin_observer_metadata",hours:24,sort,...(region!==null?{region}:{}),since:"2026-10-28T00:00:00Z",until:"2026-10-29T00:00:00Z",rows:region==="HE"?[a]:sort==="flood"?[a,b]:[b,a],truncated:false})});
 });
 await loginAsSyntheticAdmin(page);
 const explorer=page.getByRole("region",{name:"Zentraler Node- und Routing-Explorer"});
 const root=explorer.getByRole("region",{name:"ADVERT-Rangliste",exact:true});
 await root.getByRole("button",{name:"ADVERT-Rangliste öffnen"}).click();
 const table=root.getByRole("table",{name:"Häufigste ADVERT-Identitäten"});
 await expect(table.locator("tbody tr").first()).toContainText("Signierter Repeater A");
 await root.getByRole("button",{name:"Direkt",exact:true}).click();
 await expect(table.locator("tbody tr").first()).toContainText("Signierter Repeater B");
 await root.getByRole("button",{name:"Gesamt",exact:true}).click();
 await expect(table.locator("tbody tr").first()).toContainText("Signierter Repeater B");
 await root.getByLabel("Empfangsregion (optional)").fill("HE");
 await root.getByRole("button",{name:"Regionsfilter anwenden"}).click();
 await expect(table.locator("tbody tr")).toHaveCount(1);
 await root.getByRole("button",{name:"Alle Regionen",exact:true}).click();
 await expect(table.locator("tbody tr")).toHaveCount(2);
 await root.getByRole("button",{name:"Direkt",exact:true}).click();
 await expect(table.locator("tbody tr").first()).toContainText("Signierter Repeater B");
 if(info.project.name==="mobile")await expect(table.locator("tbody tr").first()).toHaveCSS("display","grid");
 await root.screenshot({path:`test-results/beacon-advert-ranking-${info.project.name}-light.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 await root.screenshot({path:`test-results/beacon-advert-ranking-${info.project.name}-dark.png`,animations:"disabled"});
 const pending=page.waitForEvent("download");
 await root.getByRole("button",{name:"ADVERT-Rangliste als CSV"}).click();
 const stream=await (await pending).createReadStream();let csv="";for await(const chunk of stream)csv+=chunk.toString();
 expect(csv).toContain(other);expect(csv).toContain('"15.00"');
 await table.locator("tbody tr").first().getByRole("button",{name:"Node-Verlauf öffnen"}).click();
 const detail=explorer.getByRole("region",{name:"Knotendetail "+other});await expect(detail).toBeVisible();
 const scope=detail.getByRole("region",{name:"Scope-Deklarationen des Knotens"});
 await scope.getByRole("button",{name:"MQTT-Scope-Deklarationen laden"}).click();await expect(scope.getByRole("table",{name:"Automatische Scope-Berichte"})).toContainText("HE");
});

test("liteScope Kartenrollen und Präfixbreiten gruppieren nur belegte ADVERT-Standorte",async({page},info)=>{
 await mockObserverAdmin(page);
 const id="ab"+"10".repeat(31),other="ab"+"21".repeat(31);
 await page.route("**/api/admin/observer/network?*",route=>route.fulfill({
  contentType:"application/json",body:JSON.stringify({source:"authorized_observer_public_metadata",window_hours:24,nodes:[
   {id,prefix:"ab10",name:"Signierter Repeater A",role:2,latitude:50.6,longitude:8.7,observations:2,observers:2,last_seen:"2026-10-29T15:00:00Z"},
   {id:other,prefix:"ab",name:"Signierter Chat B",role:1,latitude:50.6,longitude:8.7,observations:1,observers:1,last_seen:"2026-10-29T15:01:00Z"},
   {id:"c".repeat(64),prefix:"cd1234",name:"Sensor C ohne Koordinate",role:4,observations:1,observers:1,last_seen:"2026-10-29T15:02:00Z"},
  ],edges:[],routes:[],collisions:[],truncated:false,status:{observations:4,observers:2,broker_sources:1,recent_observers_5m:2,recent_advert_nodes_30m:3,evidence:"Signaturgeprüfte ADVERT-Beobachtungen"}}),
 }));
 await loginAsSyntheticAdmin(page);
 const root=page.getByRole("region",{name:"Karte verifizierter öffentlicher ADVERT-Standorte"});
 await expect(root.getByRole("status")).toContainText("2 von 2");
 await expect(root.locator(".observer-map-cluster")).toHaveCount(1);
 await root.locator(".observer-map-cluster").click();
 await expect(root.locator(".observer-map-members")).toContainText("1 Repeater · 1 Chat");
 await expect(root.locator(".observer-map-members")).not.toContainText("Sensor C");
 await root.screenshot({path:`test-results/litescope-observer-map-${info.project.name}-light.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 await root.screenshot({path:`test-results/litescope-observer-map-${info.project.name}-dark.png`,animations:"disabled"});
 await root.getByRole("button",{name:"Signierter Repeater A · Repeater · AB10"}).click();
 const detail=page.getByRole("region",{name:`Knotendetail ${id}`});
 await expect(detail).toBeVisible();
 await root.getByLabel("Karten-Präfixbreite").selectOption("1");
 await expect(root.getByRole("status")).toContainText("1 von 2");
 await expect(root.locator(".observer-map-point-icon")).toHaveCount(1);
 await root.getByLabel("Kartenrolle",{exact:true}).selectOption("2");
 await expect(root.getByRole("status")).toContainText("0 von 2");
 await detail.getByRole("button",{name:"Auf Karte zeigen"}).click();
 await expect(root.getByLabel("Kartenrolle",{exact:true})).toHaveValue("");
 await expect(root.getByLabel("Karten-Präfixbreite")).toHaveValue("");
 await expect(root.getByRole("status")).toContainText("2 von 2");
 await root.getByLabel("Öffentlicher Kartenpräfix").fill("AB10");
 await expect(root.getByRole("status")).toContainText("1 von 2");
 await expect(root.locator(".observer-map-point-icon")).toHaveCount(1);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test("Geschützte historische Paketkarte zeigt ausschließlich frühere eindeutige ADVERT-Belege",async({page},info)=>{
 await mockObserverAdmin(page);
 const id="ab"+"10".repeat(31),other="ab"+"21".repeat(31);
 await page.route("**/api/admin/observer/receipts?*",route=>route.fulfill({
  contentType:"application/json",body:JSON.stringify({anchor_id:new URL(route.request().url()).searchParams.get("id"),packet_fingerprint:"cafebabe11223344",path_hashes:["ab","bc"],path_resolutions:[
   {hash:"ab",state:"unique",matches:[{id,name:"Historischer Repeater",prefix_evidence:"full_prefix_match",location:{receipt_id:"39",received_at:"2026-10-28T11:29:00Z",latitude:50.6,longitude:8.7,role:2,prefix:"ab10"}}]},
   {hash:"bc",state:"ambiguous",matches:[{id:other,name:"Nicht darstellen",prefix_evidence:"full_prefix_match",location:{receipt_id:"40",received_at:"2026-10-28T11:29:00Z",latitude:51,longitude:8,role:2,prefix:"bc"}}]}
  ],path_resolution_limited:false,packet_version:0,packet_type:5,scope_state:"unscoped",anchor_received_at:"2026-10-28T11:30:00Z",time_window_seconds:30,observer_count:1,receipt_count:1,truncated:false,evidence:"synthetischer Empfangsbeleg",receipts:[{id:"17",observer_id:"HE-A",region:"HE",received_at:"2026-10-28T11:30:00Z",offset_ms:0,raw_bytes:24}]}),
 }));
 await loginAsSyntheticAdmin(page);
 await page.getByRole("button",{name:"Observer-Empfangsvergleich für #17"}).click();
 const allCards=page.getByRole("region",{name:"Historische ADVERT-Kandidatenkarte"});
 await allCards.getByRole("button",{name:"Historische Kandidatenkarte öffnen"}).click();
 const root=allCards.filter({has:page.getByRole("table",{name:"Historische ADVERT-Standortbelege"})});
 await expect(root.getByRole("table",{name:"Historische ADVERT-Standortbelege"})).toContainText("Historischer Repeater");
 await expect(root).not.toContainText("Nicht darstellen");
 await expect(root.locator(".observer-map-point-icon")).toHaveCount(1);
 await expect(root.getByRole("button",{name:"ADVERT-Beleg #39"})).toBeVisible();
 await root.screenshot({path:`test-results/historical-packet-geo-${info.project.name}-light.png`,animations:"disabled"});
 await page.getByRole("button",{name:"Farbschema umschalten"}).click();
 await root.screenshot({path:`test-results/historical-packet-geo-${info.project.name}-dark.png`,animations:"disabled"});
 await root.getByRole("button",{name:"ADVERT-Beleg #39"}).click();
 await expect(page.getByRole("heading",{name:"Observer-Empfangsvergleich für Beobachtung #39"})).toBeVisible();
});
