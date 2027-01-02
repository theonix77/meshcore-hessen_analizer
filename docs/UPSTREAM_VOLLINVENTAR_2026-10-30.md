# Vollinventar und verbindliche Restlücken der sechs Referenzbereiche

**Stand:** 30.10.2026  
**Arbeitsbranch:** `assist/observer-complete-integration-20261028` / Draft-PR #7  
**Zweck:** Quellbaumgestütztes Arbeitsinventar vor der weiteren Programmierung. Dieses Dokument ist kein Fertigstellungs- oder Testnachweis.

## Methode und feste Grenzen

Die Funktionsgruppen wurden direkt aus den GitHub-Bäumen der unten genannten, festgehaltenen Commits, ihren Routerdateien, Frontend-Routen und Protokollmodulen ermittelt. Eine Funktion gilt im Analyzer nur dann als abgedeckt, wenn Quelle, Parser/Adapter, Modell, lokale Verarbeitung oder REST/WebSocket, Oberfläche und erforderlicher Export/Regressionstest verbunden sind.

Nicht übernommen werden private Kanaltexte oder Schlüssel, Serverentschlüsselung, erfundene Funkstrecken/Onlinezustände, Gerätekonfiguration ohne ausdrücklichen lokalen Bedienvorgang, produktive Observer-Aktivierung sowie GPL-/AGPL-/unlizenzierter Originalcode. Diese Grenzen entfernen keine zulässige Analysefunktion; sie bestimmen nur eine unabhängige, metadatensparsame Implementierung.

## 1. CoreScope

Quelle: `Kpa-clawbot/CoreScope@660cbbf5ff22177dd37b81de227a04f1977655f1`, GPL-3.0-or-later. Kein Originalcode wird in das MIT-Projekt kopiert.

### Tatsächliche relevante Module und Oberflächen

| Gruppe | Upstream-Module/Oberflächen | Upstream-API | Analyzerstand | Verbindliches Delta |
|---|---|---|---|---|
| Ingest/MQTT | `cmd/ingestor/{decoder,ingest_buffer,mqtt_watchdog,source_status,observer_fields,client_reception}.go` | `/api/mqtt/status`, WebSocket | TLS-MQTT, Mehrbroker, Allowlist, Status und geschützter Livefeed vorhanden | reale Laufzeitabnahme extern; kein neuer Codepfad nötig |
| Pakete/Decoder | `decoder.go`, `packets.js`, `packet-filter.js`, `packet-helpers.js`, `path-inspector.js` | `GET /api/packets`, `GET /api/packets/{id}`, `POST /api/decode`, `POST /api/packets/observations`, `POST /api/paths/inspect` | öffentlicher Header, Typ/Route/Scope/Hashbreite/Pfad, Detail, Filter, Backfill, Beobachterperspektiven und Pfadkandidaten vorhanden | gemeinsame serverseitige Verteilungen für Pfadlänge/Hashbreite und Wiederholungskandidaten fehlen |
| Nodes | `nodes.js`, `node-analytics.js`, `node-hop-analytics.js`, `reported-nodes.js` | `/api/nodes[/search]`, `/{pubkey}`, `/health`, `/paths`, `/analytics`, `/hop_analytics`, `/battery`, `/clock-skew`, `/reported` | verifizierte ADVERT-Nodes, Suche, Rollen, Verlauf, Heatmap, Observerperspektiven, Pfade/Hopposition und ADVERT-Uhrdrift vorhanden | serverseitige Batterie/Reported-Nodes ausgeschlossen, weil dafür keine freigegebenen öffentlichen Daten gespeichert werden; zulässige Reach-/Coverage-Zusammenfassung fehlt |
| Nachbarn/Reach/Topologie | `neighbor_{builder,graph,api}.go`, `node-reach.go`, `node-reach*.js`, `hop-resolver.js` | `/api/nodes/{pubkey}/neighbors`, `/reach`, `/api/analytics/neighbor-graph`, `/api/resolve-hops` | belegbasierte Pfadkanten, Präfixkollisionen und Node-Pfadposition vorhanden | per Node zusammengefasste Empfangsreichweite zu Observern/Regionen sowie eindeutige/mehrdeutige Nachbarauflösung fehlen |
| RX-Abdeckung | `rx_coverage.go`, `rx_coverage_gaps.go`, `rx-coverage.js` | `/api/rx-coverage`, `/api/nodes/{pubkey}/rx-coverage`, `/api/rx-leaderboard` | signierte Standortpunkte und Observerperspektiven vorhanden | belegbasierte Abdeckungs-/Lückenansicht ohne Flächen- oder Reichweitensimulation fehlt |
| Analyse | `analytics.js`, `scope-audit.js`, `rf-params.js`, `observer-airtime.js`, `compare.js` | `/api/stats`, `/api/scope-stats`, `/api/scope-audit`, `/api/analytics/{roles,rf,topology,distance,hash-sizes,hash-collisions,subpaths,neighbor-graph,relay-airtime-share,retransmissions}`, `/api/rf-params` | Typ/Route/Scope/RSSI/SNR, Topologie, Kollisionen, Zeitreihen, Observervergleich vorhanden | Hash-/Pfadlängenmatrix, konservativer Wiederholungsdruck und zusammenhängender Scope-Audit-Export fehlen. Airtime/RF-Parameter sind ohne vertrauenswürdige Funkparameter nicht berechenbar und dürfen nicht erfunden werden |
| Observer | `observers.js`, `observer-detail.js`, `observer-airtime.js` | `/api/observers`, `/{id}`, `/{id}/analytics`, `/{id}/metrics`, `/metrics/summary`, `/clock-skew` | Liste, Suche, Detail, Typ/Route/RF/Zeitreihe, Clock-Offset, Brokerquelle und Vergleich vorhanden | Coverage-/Reach-Kennzahlen pro Observer fehlen |
| Karte | `map.js`, `route-view.js`, `map-estimated.js` | Nodes, Pfade, Reach/Coverage | reale ADVERT-Punkte, lokale Tracekarte und abstrakte Pfadtopologie vorhanden | keine geschätzten Standorte übernehmen; zulässige Empfangs-Coverage an bestätigten Punkten fehlt |
| Kanäle/Audio/Account | `channels.js`, `channel-decrypt.js`, `audio*.js`, Account-/Benutzerverwaltung | Channel-, Audio-, Account-Endpunkte | lokale bewusste Kanaltexte; eigener sicherer Adminbereich | Serverentschlüsselung/private Texte und Audio-Lab fachlich/datenschutzrechtlich ausgeschlossen; fremde Accountverwaltung wird nicht dupliziert |

## 2. liteScope

Quelle: `RikoDEV/litescope@f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9`, MIT. Adaptionen behalten den Lizenzhinweis.

### Vollständige relevante Router- und Seitenliste

Backend: `/ws`; `/api/packets`, `/packets/{hash}`; `/nodes`, `/nodes/{pubkey}`, `/packets`, `/rf`, `/overview`, `/clock-health`; `/observers`, `/observers/{id}`, `/{id}/analytics`; `/iatas`; `/decode`; Analytics `overview`, `packets-by-type`, `rf`, `activity`, `nodes-top`, `observers-top`, `snr-by-type`, `hashes`, `scope`, `scope-regions`, `map-heat`, `direct-links`, `channels`, `distance`, `clock-health`.

Frontend: `Home`, `Packets`, `PacketTrace`, `Nodes`, `NodePage`, `Observers`, `Analytics`, `MapView`, `LiveMap`, `Decoder`, `Channels`, Spotlight-Suche; Detailpanels, HashMatrix, Regionsfilter und WebSocket-Stream.

| Funktionsgruppe | Analyzerstand | Delta |
|---|---|---|
| Paketliste, Detail, Trace, Decoder, Suche/Filter, Livefeed | vorhanden | gemeinsame Hash-/Pfadlängen-/Wiederholungsanalyse ergänzen |
| Nodes, RF, Übersicht, Clock-Health | vorhanden, inklusive signierter ADVERT-Uhr | Reach/Coverage-Zusammenfassung ergänzen |
| Observer und Observeranalyse | vorhanden | Coverage-/Reach-Kennzahlen ergänzen |
| Analytics Typ/RF/Aktivität/Toplisten/SNR/Hashes/Scope/Map-Heat | überwiegend vorhanden | ein zusammenhängender, exportierbarer Auditdatensatz für Hash/Pfad/Scope/Wiederholungen fehlt |
| Direct links/Distance | direkte Funkverbindung und Distanz nicht aus vorhandenen Daten beweisbar | nicht erfinden; nur beobachtete Pfadfolge bzw. signierte Punkte anzeigen |
| Channels | private Serverinhalte ausgeschlossen | kein Delta innerhalb der Freigabe |
| Spotlight/Navigation | gemeinsame React-Navigation und Suche je Fachansicht vorhanden | kein zweiter Router/keine zweite App |

## 3. MeshCore Beacon Server und Web

Quellen: `MeshCore-Beacon/beacon-server@942115117bc3a08b45f8354d7712e7a6e53ba95d` und `beacon-web@e9b570bc...`, AGPL-3.0. Funktionalität wird unabhängig implementiert.

### Tatsächliche API-Familien

- Packets: Liste, Backfill, Detail.
- Nodes: Liste, Detail, Beobachtungen, Nachbarn.
- Brokers: Statusliste.
- Observers: Liste, Directory, Detail, ADVERTs, Telemetrie, Aktivität.
- IATA/Regions: Verzeichnis, Einzelregion, Border.
- Routes: bekannte Routen, Cross-Region-Suche, Routensuche, Route Evidence.
- Scopes: Liste und Detail.
- Stats: Series, Overview, Observations, Signal, Paths, Observer Comparison, Payload Breakdown, Top Nodes/Observers/Advertisers/Talkers, Clock Drift, Radio Presets, Scopes, Node Types.
- Traces: Tagliste und Detail.
- WebSocket und Info.
- Channels/Messages existieren upstream, bleiben für private Inhalte ausgeschlossen.

### Tatsächliche Web-Oberflächen

Packetliste/-detail/-investigation, Node-Tabelle/-detail, Observerseite/-vergleich, Kartenansicht/Packet-Flow, Route-Tabelle/-detail, Trace-Liste/-detail sowie Statistik-Tabs `Traffic`, `Paths`, `Scopes`, `Signal`, `Mesh`, `Observer`, `ClockDrift`, `CompareObservers`, `NeighbourGraph`, `Talkers`.

| Gruppe | Analyzerstand | Delta |
|---|---|---|
| Packet/Backfill/Detail/Investigation | vorhanden | kein eigener zweiter Packet-Viewer |
| Node/Observer/Compare/Broker | vorhanden | Reach/Coverage-Kennzahlen fehlen |
| Routes/Paths/Traces | Pfadfolgen, Paketdrilldown, Trace-Tags und Health-Korrelation vorhanden | katalogisierte serverseitige Pfad-/Hashbreitenverteilung fehlt |
| Stats Traffic/Signal/Scope/Mesh/Clock | Zeitreihe, RF, Typ/Route, Scope, Topologie und Clock vorhanden | konsolidierter Audit-/Exportdatensatz und konservativer Wiederholungsdruck fehlen |
| Top advertisers | ADVERT-Empfänge und Flood/Direkt-Aufteilung vorhanden | kein Delta |
| Top talkers | benötigt private/dekodierte Kanalnachrichten | ausgeschlossen |
| Radio presets | keine vertrauenswürdigen Observer-Radioparameter gespeichert | keine Werte erfinden |
| Borders/IATA | bestehende Hessen-Netzplanung nicht duplizieren | nur vorhandene Regioncodes und signierte Punkte verwenden |

## 4. Mesh Health Check

Quelle: `yellowcooln/meshcore-health-check@8ac330b8206c94d2c5d5d0836939cf30207a283e`; kein Lizenztext, daher keine Codeübernahme.

Relevante Kernfunktionen: Code-/Schlüsselnormalisierung, Kanalhashprüfung, Observernamen, Pfadhashbreite/-kodierung; Sessions erstellen/abrufen/retargeten; erwartete Observer; Empfangsbelege, Signal-/Latenzbewertung, Timeline, Verlauf, Share-Ansicht; Region-/Observerauswahl; nächste Observer aus Browserstandort; Observerkarte; WebSocket-Aktualisierung und PWA.

| Funktion | Analyzerstand | Delta/Entscheidung |
|---|---|---|
| Testsitzung, manuelle Testkennung, HMAC-geprüfte Zuordnung | geschützt vorhanden | keine öffentliche Sitzung |
| Zielobserver, empfangen/nicht empfangen/nicht bestimmbar | vorhanden | kein Delta |
| RSSI/SNR, Zeiten/Latenz, Pfade, Historie, CSV/HTML-Bericht | vorhanden | kein Delta |
| lokale Trace-Verknüpfung und gespeicherter Paketanker | vorhanden | kein Delta |
| Region-/Observerauswahl | vorhanden | Coverage-/Reach-Kennzahlen unterstützen Auswahl noch nicht |
| Browserstandort/nächste Observer | Observerstandorte sind nicht verlässlich vorhanden; Observer öffentlich verborgen | aus Sicherheits-/Evidenzgründen ausgeschlossen, bis ausdrücklich verifizierte Observerkoordinaten existieren |
| öffentliche Share-/PWA-Sitzung | widerspricht verborgenem Observer/Adminbereich | ausgeschlossen |
| private Kanaldecodierung | nur kurzlebig in ausdrücklich autorisierter Admin-Testsitzung, kein Klartext gespeichert | vorhanden innerhalb der engeren Freigabe |

## 5. Offizielle MeshCore-SDKs und Protokolle

Quellen: `meshcore-dev/meshcore.js@26193c059fcd1d0524f1ad5b19fd88287ecc5c61`, `meshcore-dev/meshcore_py@105f407b85b19709ffff8616d3bf1e83b79c0b9a`, MIT.

| SDK-Familie | Analyzerstand | Delta/Entscheidung |
|---|---|---|
| BLE/WebSerial, Framing, Lifecycle | vorhanden | Hardwareabnahme extern |
| Geräteinfo, Batterie, Uhr, Stats | vorhanden | kein Delta |
| Kontakte, ADVERT/Änderung/Löschung | vorhanden | mutierende Kontaktverwaltung nicht Teil des Analyzers |
| Trace | vorhanden mit Tag/Auth/Hashbreite/Pfad/SNR | Hardwareabnahme extern |
| Status/Telemetrie | manuell, zielgebunden, browserlokal vorhanden | Hardwareabnahme extern |
| Nachrichten/Kanaldatagramme | Metadaten und bewusster Einzelabruf; bewusster Textversand | keine private Historien-/Schlüsselspeicherung |
| Binary Request `GetNeighbours` | Parser, Tagkorrelation und UI auf PR #7 implementiert, noch nicht abgenommen | Ergebnis mit Hashkollision/Route verbinden |
| Signieren, Private-Key-Export/Import | nicht für Analyzerdiagnose erforderlich; Geheimnisrisiko | ausgeschlossen |
| Radio-, TX-, Zeit-, Kanal-, Flood-Scope- und Firmwaremutation | automatische Änderung ausdrücklich verboten | nicht implementieren |
| TCP/Node.js/Python-Transport | Browserprodukt nutzt BLE/Serial; Serverobserver nutzt MQTT | keine zusätzliche Laufzeitpflicht |

## 6. HopRadar

Keine bestätigte GitHub-Codebasis/Lizenz. Deshalb ausschließlich Funktionsreferenz, keine Quellcodeübernahme.

| Öffentliche Funktionsgruppe | Analyzerstand | Delta |
|---|---|---|
| eigener Node BLE/USB | vorhanden | Hardwareabnahme |
| Kontakt-/Repeaterwahl und frei geordnete Route | vorhanden | SDK-Nachbarpräfixe eindeutig/mehrdeutig mit lokalen Kontakten verbinden |
| manueller Trace, Timeout, Hop-/End-SNR | vorhanden | Hardwareabnahme |
| RX-Monitor/Pfadradar | vorhanden | kein Delta |
| Karte | reale Kontakte/Tracewerte vorhanden | keine Planung/erfundene Strecke |
| Historie, Vergleich, Export, Diagnosebericht | vorhanden | kein Delta |

## Verbindliche Implementierungspakete aus diesem Inventar

Die folgenden Pakete werden in dieser Reihenfolge abgearbeitet; kleine Einzelwidgets gelten nicht als Abschluss:

1. **Gemeinsame Paket-/Routing-Auditdaten:** Hashbreiten- und Pfadlängenmatrix, Paket-/Routenverteilung, konservative Wiederholungskandidaten, Scope-Audit, Zeitfenster, REST, GUI, CSV/JSON und Tests.
2. **Reach-/Coverage-/Nachbar-Evidenz:** pro verifiziertem Node und Observer tatsächliche Empfangsregionen/-stationen, belegte Zeitfenster, Pfadnachbarschaften, Mehrdeutigkeit, Karte/Tabelle und Export; keine Reichweitensimulation.
3. **Quellenübergreifende Verknüpfung:** Paketdetail → Pfad/Node/Observer/Health; Node → Paket/Pfad/Reach; SDK-`GetNeighbours` → lokale Kontakt-/Hashkollision → freiwillige Hoproute.
4. **UI-/Filter-/Export-Parität:** einheitliche Zeit-, Typ-, Route-, Scope-, Observer-, Node- und Hashfilter sowie sichere Exporte für die neuen Datenwege.
5. **Abschließender Funktionsabgleich:** alle oben aufgeführten zulässigen Gruppen gegen Codepfade und Regressionstests; externe Hardware-, SMTP-, Hosting- und produktive MQTT-Abnahme bleiben getrennt offen.

Nicht programmierbare Punkte sind oben mit konkreter Daten-, Sicherheits- oder Lizenzursache festgelegt; sie werden nicht durch Fantasiedaten ersetzt.


## Umsetzungsstand der fünf Inventarpakete – 31.10.2026

Die im Vollinventar festgelegten zulässigen Integrationspakete sind auf dem Draft-PR-Branch jetzt auf Codepfadebene verbunden:

1. **Paket-/Routing-Audit:** `backend/observer_summary.go`, `src/ObserverSummary.tsx` und `src/observerAuditCsv.ts` liefern die gemeinsame Hashbreiten-/Hop-/Paket-/Routenmatrix, Scope-Audit und ausdrücklich nur als Kandidaten bezeichnete Mehrfachempfänge. Zeitfenster, geschützte REST-Antwort, GUI, sicherer CSV-Export und Regressionen sind verbunden.
2. **Reach/Coverage/Nachbarevidenz:** `backend/observer_network.go` löst Pfadkanten nur bei exakt einer verifizierten Identität auf und kennzeichnet Kollisionen. `backend/observer_node.go` liefert reale Empfangsregionen und begrenzte Paketbelege je verifiziertem Node. `backend/observer_detail.go` liefert je autorisiertem Observer ausschließlich tatsächlich empfangene, signaturgeprüfte ADVERT-Koordinaten. Tabellen, Punktkarte und sichere Exporte behaupten weder Flächenabdeckung noch Reichweite.
3. **Quellenübergreifende Verknüpfung:** Der gemeinsame Paketdrilldown öffnet vorhandene Node- und Observer-Dashboards und übergibt einen bewusst ausgewählten Empfang an den Health-Check. Node-Dashboards führen zu ihren gespeicherten Paketbelegen zurück. Offizielles `GetNeighbours` wird gegen die vollständige lokale Kontaktidentität aufgelöst; unbekannte oder mehrdeutige Präfixe können keine Hoproute erzeugen.
4. **Filter/Export-Parität:** Zeit-, Pakettyp-, Routentyp-, Hashbreiten-, Scope-, Observer-, Node- und Pfadfilter bleiben in den jeweiligen serverseitigen Datenwegen erhalten. Die neuen Audit-, Routen-, Node-Reach- und Observer-Coverage-Daten besitzen begrenzte, formelinjektionsgeschützte Exporte.
5. **Funktionsabgleich:** Die zulässigen Funktionsgruppen der sechs Referenzbereiche sind damit implementiert oder mit einer konkreten Sicherheits-, Lizenz- beziehungsweise fehlenden Evidenzgrenze ausgeschlossen. Noch offen sind die vollständige GitHub-CI-/MariaDB-/Browserprüfung sowie reale BLE/USB-, Mehrbroker-, SMTP-, KeyHelp- und XAMPP-Abnahmen. Diese externen Abnahmen werden nicht als erfolgreiche Tests behauptet.

Dieser Abschnitt ersetzt die oben während der Inventarerstellung formulierten Deltas nur insoweit, wie die genannten Codepfade sie tatsächlich schließen. Private Serverentschlüsselung, Audio-Lab, erfundene RF-/Airtime-/Distanzwerte, öffentliche Observer-Sitzungen und mutierende Funk-/Firmwarefunktionen bleiben ausgeschlossen.

## Quellenkorrektur 31.10.2026: echte ADVERT-Präfixe statt SHA-Pseudonyme

Die ursprüngliche Aussage, der Server könne vollständige Ed25519-Public-Keys aus `advert_node_hash` ableiten, war falsch: `advert_node_hash` ist `SHA256(pubkey)`, nicht `pubkey`. MeshCore `Identity::copyHashTo` bildet Routinghashes aus den ersten Bytes des **unverhashten** öffentlichen Schlüssels. Der Server verwendet nun ausschließlich die separat signaturgeprüft gespeicherten `advert_prefix`-Bytes; 1–3 Byte sind darstellbar, längere ohne konkrete Quelle nicht. `ObserverPrefixMatrix.tsx` ersetzt die ungeeignete zentrale Raw-Key-liteScope-Matrix. Eindeutige Verknüpfungen zu lokalen Repeatern basieren nur auf browserlokalem SHA-256 des tatsächlich bekannten vollen Repeater-Schlüssels. Geprüfte Implementierungsdateien: `backend/observer_path_prefix.go`, `backend/observer_receipts.go`, `backend/observer_network.go`, `backend/observer_node.go`, `src/observedLocalRepeaterHash.ts`. Neue Regressionen eingecheckt, aber nicht ausgeführt.


## Fortgeschriebener Referenzabgleich – 28.12.2026

Die pauschale Funktionsgruppen-Zusammenfassung vom 31.10.2026 ist kein Nachweis vollständiger Unterfunktionsparität. Die erneute Quellprüfung führte zur verbindlichen [Restlückenliste](RESTLUECKEN_R1.md). Lokale RX-Hash-/Signalstatistik mit Einzelbelegen, lokale Schnellsuche, geschützte Routingdiagnose, direkte MHC-Zielauswahl und unabhängiger Ersatztest sowie zentrale Suche über tatsächliche MariaDB-Empfangsbelege wurden ergänzt. REST-02 und REST-03 sind im beschriebenen Freigabeumfang technisch geprüft. Die noch fehlenden autorisierten Scope-Deklarationsdaten, Radio-/Airtime-Parameter, verifizierten Observerstandorte, ungeklärte SDK-Polyline-Kodierung und explizite Freigabe für automatische Funkwiederholungen werden nicht als implementiert ausgegeben. Der vollständige Originalablaufvergleich und externe Abnahmen bleiben offen. [Aktueller Testnachweis](TESTS.md) und [61 gerenderte Aufnahmen](images/design-20261228/README.md).


## Fortgeschriebener Referenzabgleich – 29.12.2026

REST-01 (CoreScope) besitzt einen deklarationsbezogenen, begrenzten zentralen Scope-Audit mit belegbasierter Kandidatensuche. REST-04 (CoreScope/Beacon) besitzt den RF-/TX-Airtime-Flottenvergleich mit tatsächlichen, ausdrücklich autorisierten Intervallen. REST-05 (MHC und Kartenreferenzen) besitzt geografischen Zielkatalog, Entfernung, Radius und Karte mit verifizierten Observerstandorten sowie ausdrücklich ausgelöste browserlokale Standortwahl. Alle drei Fachmodule teilen jetzt einen geschützten zentralen verschlüsselten Betreiberkatalog. HopRadar-Referenz: gerichtete Wiedergabe einer tatsächlich korrelierten lokalen Trace-Antwort, keine erfundene Funklaufzeit oder Strecke. Die genannten Codepfade wurden im [Gesamttest](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52465055175) an `5617b3f5` technisch geprüft; die Originalprogramme sind nicht als ungeprüfter Fremdcode eingebunden. Automatische verifizierte Datenerhebung, nicht belegte Polyline-Kodierung, optionale automatische Sendewiederholung und vollständiger Originalablauf-/Hardware-/Produktionsnachweis bleiben getrennt offen. [Restlücken](RESTLUECKEN_R1.md).


## 30.12.2026 – CoreScope / liteScope VCR-Unterfunktion

| Anforderung | Tatsächliche Integration | Abnahmegrenze |
| --- | --- | --- |
| Chronologische Paketwiedergabe, Pause-Nachholung, Zeitregler, Geschwindigkeiten | `PacketHistoryReplay.tsx` in `MonitorPanel.tsx` und dem geschützten `Admin.tsx`; bereits geladene lokale bzw. zentrale Empfangsmetadaten, `ObserverLiveStream.tsx` für begrenzte Pause-Nachholung, exakte Beleg-Detailwege; responsive mobile Karten und Desktop-Tabelle | Keine zusätzliche Erfassung, keine Rohpayload-Speicherung, keine unbelegte geografische Animation oder ungekürzte Historie. Kein Fremdcode aus GPL-/AGPL-Originalen. |

[Quellvergleich und Restgrenzen](RESTLUECKEN_R1.md), [Tests](TESTS.md), [Aufnahmen](images/design-20261230-replay/README.md). Die übrigen ursprünglichen Integrations- und Abnahmegrenzen bleiben erhalten.


## 01.01.2027 – fortgeschriebener funktionsbezogener Abgleich

| Originalgruppe | Durchgängig ergänzter Analyzer-Code | Nachweis bzw. Grenze |
| --- | --- | --- |
| CoreScope – historischer MIT-Decoder, Scope-Konfigurationszustand, VCR | gemeinsame öffentliche Header-/TRACE-/ADVERT-Struktur, exakte Originalvektoren, aktuelle Repeater-Selbstdeklarationen, unabhängiger UTC-Historienabruf | `fixtures/corescope-public-original.json`, `backend/observer_ingest.go`, `src/ObserverScopeReports.tsx`, `src/ObserverNodeDetail.tsx`, `src/observerReplayHistory.ts`; keine Entschlüsselung privater Nutzdaten, keine nicht signaturgeprüfte Node-Identität |
| liteScope – Byteinspektor, Paketsuche, Signale, Pfadgraph | gemeinsame Wire-Abschnittsstruktur, manuelle lokale Auswertung, unabhängige zentrale Verzeichnistypen, tatsächliche Empfangs-/Signalpfade und sichere Exporte | `src/litescopePacketSections.ts`, `src/ManualPacketDecoder.tsx`, `backend/observer_directory_search.go`, `src/ObserverPathTrie.tsx`; Namen/Signaturen/Rohbytes nicht aus dem lokalen Inspector ausgegeben |
| Beacon – Traffic, Paths, Signals, Node Types, Top Advertisers/Observers, Routes/Traces | MariaDB-Snapshot für Empfangsregionsverzeichnis, exakte Pfadtypen und Hashbreiten, globale/regionale Signale und Stundenmittel, Verkehr/Heatmap, eindeutige Node-Rollen, ADVERT-Ranking und exakte Observer-Rangfolge mit Regionsdrilldown, gerichtete tatsächliche Pfadabschnitte, offizielle Trace-Ziel-/SNR-Trennung | `backend/observer_region_directory.go`, `src/ObserverRegionDirectory.tsx`, `backend/observer_advertisers.go`, `src/ObserverAdvertiserRanking.tsx`, `backend/observer_route_search.go`, `backend/observer_traces.go`; kein AGPL-Code, keine private Top-Talker-Auswertung |
| MHC – Ziel-/Gebiets-/Ersatztest | geografische Auswahl, exakte Ziele und unabhängiger neuer autorisierter Test; bestehende Sessions/Exporte erhalten | `src/ObserverGeoTargets.tsx`, `src/MHCSessionPanel.tsx`, `backend/observer_mhc_sessions.go`; echte Quellen/Hardware offen |
| Offizielle SDKs – Companion, TRACE, LPP, Gateway | MeshCore-JS-/Python-Empfangsvertrag, offizieller SDK-Dispatcher im isolierten Gateway, HTTPS unabhängig von MQTT; lokale BLE/USB erhalten | dokumentierte feste LPP-Typen, keine ungeklärte Polyline oder mutierende Gerätebefehle; reale Pi-/USB-/Funkabnahme offen |
| HopRadar/HessenMesh | vorhandene lokale Hops/TRACE/SNR, reale RX- und Pfadanalysen, Karten, Replay, History, Vergleich, CSV/JSON; keine zusätzliche Anwendung | GitHub-Repository-Suche ohne Treffer; keine bestätigte Quelllizenz und kein zulässiger Live-Ansichten-Abgleich unter GitHub-only |

Die oben benannten Codepfade werden nach jeder Ergänzung über [TESTS.md](TESTS.md) und die [Restlückenliste](RESTLUECKEN_R1.md) mit dem tatsächlich geprüften Quellstand verbunden. Dies ist kein vollständiger Quellcode-/Live-Paritäts- oder Hardwareabschluss.

### 01.01.2027 – liteScope Kartenbedienung

Originalvergleich: [MIT MapView](https://github.com/RikoDEV/litescope/blob/f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9/frontend/src/pages/MapView.tsx), Rollenfarben, Clustering, Hashbreite, Hashlabel und Node-Detail-Zugriff. Die vorhandene geschützte Leaflet-Karte wird erweitert, nicht durch eine zweite Anwendung ersetzt. Bestehende Leaflet-Abhängigkeit, eigene Darstellung ohne zusätzlichen Markercluster-Fremdcode; Gruppen sind reine Bildschirmaggregation, keine erfundenen Standorte. Ausschließlich signaturgeprüfte Koordinaten und tatsächlich gespeicherte öffentliche Präfixbreiten, keine angenommene Routingbreite. Rollenlegende, Filter, Cluster-Mitglieder und Detail → Karte; ausschließlich opt-in externe Kacheln. Unit- und Chromium-Regressionen hinzugefügt; Prüflauf nach Commit erforderlich.

**Sicherheitskorrektur aus echtem Originalvektor:** Der Backend-Testlauf [53205142645](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53205142645) hat den Nullschlüssel in TestBuildBreakdown_AdvertWithLocation akzeptiert. Der unveränderte Originalvektor bleibt ein negativer Backend-Test. Vor Go-Ed25519-Verifikation wird nun die kanonische Nichtidentitäts-Punktkodierung in der primordentlichen Untergruppe geprüft (bestehende Bibliothek [edwards25519 v1.2.0](https://github.com/FiloSottile/edwards25519/tree/v1.2.0), BSD-3-Clause). Tests für Nullpunkt, Identität, gemischte Ordnung und gültigen Schlüssel hinzugefügt. Kein Datenbankzugriff auf bestehende produktive Daten; historische, früher gespeicherte Identitäten werden durch diese Änderung nicht rückwirkend erneut verifiziert.

**Historische Paketkarte:** [liteScope LiveMap](https://github.com/RikoDEV/litescope/blob/f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9/frontend/src/pages/LiveMap.tsx) verknüpft Pakete, Pfad und geografische Darstellung; in R1 sind vermeintliche RF-Flusslinien unzulässig. Vorhandener geschützter Paketvergleich erweitert: gebundene SQL-Abfrage der zuletzt vor dem Anker gespeicherten gültigen Koordinate desselben eindeutigen, vollständigen Präfixkandidaten (maximal 30 Tage; keine mehrdeutigen oder TRACE-Zielpfade). Karte mit einzelnen belegten Punkten, Hashposition, ADVERT-Zeit, Beleg-ID, Detail/CSV, keine Linien oder nachträgliche Standortzuordnung. Unit-, DB- und Chromium-Regressionen ergänzt. Der ADVERT-Schlüssel-Fix hat Go-Race bereits im [Lauf 53205885932](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53205885932) bestanden; Designprüfung des Kartenfilters meldete einen doppeldeutigen Testselektor, nun explizit behoben, vollständiger Wiederholungslauf erforderlich.

**CoreScope / liteScope VCR-Langzeitaufzeichnung:** Vorhandene chronologische Paketwiedergabe wird mit einem ausdrücklich gestarteten und beendeten browserlokalen, ansichtsübergreifenden Recorder verbunden. 20.000 neu empfangene Companion-Metadaten oder 12 MB, Stopp an der Grenze statt stiller Verdrängung, exportierbares separates versioniertes Archiv und vollständige Wiedergabe/Import innerhalb dieser Grenze. Bestehende 1.000er-Monitorhistorie, zentrale Aufbewahrung und private Nutzdaten unverändert. Kein automatischer Abruf weiterer Gerätemeldungen, keine Funkaktion, keine Persistenz ohne bewussten Dateiexport. Original-VCR-Funktionsvergleich: [liteScope LiveMap](https://github.com/RikoDEV/litescope/blob/f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9/frontend/src/pages/LiveMap.tsx) Replay-/Pause-/Geschwindigkeitssteuerung sowie CoreScope MeshVCR. Unit- und Chromium-Regressionen für tatsächliche synthetische Companion-Ereignisse und historisches Archiv >1.000 hinzugefügt, Ausführung ausstehend.
