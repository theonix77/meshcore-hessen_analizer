# Verbindliche Vollintegrationsmatrix – Originalprojekte 4.1–4.6

**Stand: 29.10.2026. Geltung:** Alle folgenden Punkte sind fester Umfang des
Originalauftrags; die Matrix ist **kein Freigabe- oder Fertigstellungsbeleg**.
Ausgangsbasis `assist/mqtt-observer-policy-20261027@ed516b5277dbebba874ad2aac5505e740d805565`
sowie gesonderte Implementierung in Draft-PR #7
(`assist/observer-complete-integration-20261028`). Die acht
noch ausschließlich lokalen Codex-Dateien mit Migration 008 sind **nicht**
als GitHub-Code nachgewiesen und dürfen beim Zusammenführen nicht verlorengehen.

**Begriffe:**
- **Vorhanden:** Im bisherigen Anwendungscode existiert ein nutzbarer Datenweg
  (noch keine Aussage über Hardware-/Gesamtabnahme).
- **Teilweise:** Funktion oder Datenquelle fehlt/ist nicht vollständig gekoppelt.
- **Offen:** kein nachgewiesener nutzbarer End-to-End-Weg.
- **Bewusst ausgeschlossen:** durch verbindliche Datenschutz-/Rechtsvorgabe
  nicht Bestandteil des freigegebenen Funktionsumfangs.

Die Statusbewertungen sind bewusst konservativ. Vor einer endgültigen
Freigabe sind die **funktionsfähigen Datenwege**, nicht nur Dateien, zu prüfen.

## 4.1 CoreScope – Pilot- und Funktionsreferenz

Quelle: `Kpa-clawbot/CoreScope`; geprüfter Stand
`660cbbf5ff22177dd37b81de227a04f1977655f1`;
Repository-Lizenz **GPL-3.0-or-later**.
Das bestehende MIT-Gesamtprojekt darf nicht einfach mit GPL-Code vermischt
und als unverändertes MIT-Projekt weitergegeben werden.
**Kein CoreScope-Originalcode ist derzeit eingebunden.**
Die folgenden Funktionsziele werden unter kompatibler Implementierung erfüllt:

| Verbindliche Funktion | Nachgewiesener Stand | Nachzuarbeitendes Delta |
|---|---|---|
| MQTT-basierte Datenerfassung | **Vorhanden im geschützten Bereich:** Paho TLS, `backend/integration_runtime.go`, `observer_ingest.go`; bis zu vier getrennte TLS-Broker werden mit eigener Client-ID und pseudonymer Quellenkennung verbunden, eine explizite Observer-Allowlist verwirft fremde Topic-Identitäten | Kryptografische Observer-Geräteauthentizität jenseits der jeweiligen Broker-Anmeldung und reale Mehrbrokerabnahme |
| Paket- und Empfangsanalyse | **Teilweise:** `src/protocol.ts`, `backend/observer_ingest.go` dekodiert Version, Typ, Route, Transportcodes, Scope-Zustand, Hashbreite, TRACE-Tag, öffentliche Pfadfolge und datensparsame ADVERT-Identität; der Paketdrilldown verbindet alle öffentlichen Felder mit den zugehörigen einzelnen Observer-Empfängen | weitere versionsabhängige öffentliche Payloadfelder und namensbezogene Scope-Auflösung nur mit getrennt freigegebenen Regionsschlüsseln |
| Routing-/Hashanalyse | **Teilweise:** lokale Analyse plus Migrationen 010/011, `observer_network.go` und `ObserverNetworkExplorer.tsx` mit beobachteten Pfadfolgen, echter Präfix-Mehrdeutigkeit sowie filterbaren Transportcodes und dreistufigem Scope-Zustand; der Node-Drilldown aggregiert exakt passende Pfade und die beobachtete Hop-Position und verweigert bei Präfixkollision eine eindeutige Zuordnung | namensbezogene Scope-Auflösung nur mit getrennt freigegebenen Regionsschlüsseln; längere Mehrzeitraumvergleiche |
| Repeater-/Node-Informationen | **Vorhanden im geschützten Observerbereich:** zentrale Verarbeitung prüft ADVERTs nach offiziellem MeshCore-Ed25519-Format; der Explorer verwendet nur verifizierte ADVERTs und zeigt vollständige SHA-256-Pseudonymkennung, öffentlichen Namen, Rolle, Empfangsaktivität, Observerzahl, Signalwerte, Suche, CSV und Node-Drilldown mit Zeitreihe und einzelnen Observerperspektiven | Reale Mehr-Observer-/Hardwareabnahme; ADVERT-Angaben sind kein aktueller Online- oder Standortbeleg |
| Live-Aktivitäten | **Vorhanden im geschützten Observerbereich:** lokaler Monitor und Admin-WebSocket; REST-Historie besitzt gemeinsame Suche, kombinierbare Filter und sicheren Cursor-Backfill; Liveereignisse folgen denselben Filtern und können pausiert/fortgesetzt werden | reale Mehr-Observer-Laufzeitabnahme |
| Karten/Netzwerkdarstellung | **Vorhanden für belegte Daten:** lokale Karte, geschützte belegbasierte Pfadtopologie sowie Admin-Netzkarte ausschließlich für Ed25519-verifizierte öffentliche ADVERT-Koordinaten; keine erfundenen Strecken oder Positionen, externe OSM-Kacheln nur nach Klick | Reale Mehr-Observer-/Hardwareabnahme; ADVERT-Koordinaten sind kein aktueller Standortbeleg |
| Statistische Auswertungen | **Teilweise:** `ObserverSummary.tsx` mit RSSI/SNR, Zeitreihe, Paket-/Routingtypen und Route-/Scope-Profilen nach Transportcode und Observerzahl; Node-Drilldown besitzt eigene RF-Zeitreihe | geografische Heatmap nur bei nachweisbar freigegebenen Positionen; längere Pfadvergleiche |
| Beobachtungs-/Verbindungsinformationen | **Teilweise:** MQTT-State, Observer-Empfangsmetadaten, letzter Empfang, konservativer Aktualitätszustand und gemessene Meldezeitabweichung | kryptografisch verifizierte Observerherkunft und aktiver Verbindungszustand getrennt vom bloßen Empfang belegen |
| Diagnose-/Filtermöglichkeiten | **Vorhanden im geschützten Observerbereich:** lokale Routing-/Monitorfilter; zentral serverseitige Suche sowie Observer-, Region-, Pakettyp-, Route-, Scope-, Transportcode- und Zeitfilter mit Cursor-Pagination; belegbasierte Diagnose für Empfangsaktualität, Scope-Auflösung, Meldezeitabweichung und Hashmehrdeutigkeit | reale Mehr-Observer-/Hardwareabnahme |

## 4.2 liteScope – MIT-Quellcodebasis und Funktionsreferenz

Quelle: `RikoDEV/litescope@f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9`,
MIT (Copyright riko.dev).
Originalcode aus **HashMatrix**, `hashColor`, `bucketize` und
`parseHexSections` ist unter MIT-Hinweisen adaptiert; nicht die komplette
liteScope-Anwendung. Der als CoreScope-Port gekennzeichnete Go-Decoder bleibt
wegen ungeklärter Vorlizenz außen vor.

| Verbindliche Funktion | Nachgewiesener Stand | Nachzuarbeitendes Delta |
|---|---|---|
| Vollständige Paketansichten/-details | **Vorhanden für freigegebene öffentliche Felder:** `MonitorPanel.tsx`, `litescopePacketSections.ts` und geschützter zentraler Paketdrilldown mit Observer-Perspektiven, Header, Version, Typ, Route, Transportcodes, Scope-Zustand, Hashbreite, Hopfolge, Trace-Tag sowie signaturgeprüften ADVERT-Feldern | Private Nachrichteninhalte und Schlüssel bleiben verbindlich ausgeschlossen |
| Live-Feed/Empfangshistorie | **Vorhanden:** lokal und zentral; geschützter WebSocket mit begrenztem Cursor-Backfill, per-Observer-/Brokerquellenansicht, gemeinsame validierte Filter sowie Pause/Wiederaufnahme | Reale Mehrquellenabnahme |
| Netzwerk-/Node-Statistik | **Teilweise:** lokale Kontakte und globale Adminaggregate | Verifizierbare Node-Details, RF-Profile und Last-Seen-Statistiken |
| Observer-Auswertung | **Teilweise:** `observer_summary.go`, `ObserverSummary.tsx`; die MIT-Funktion `liteScope/utils/packets.ts::deduplicateObs` ist als stärkste Empfangsperspektive je Observer im Einzelpaketvergleich adaptiert; die Statistik enthält filterbare per-Observer-Paket-/Routingtypen mit RF-Mittelwerten | Längerer Einzelobserver-Verlauf und kryptografisch verifizierter Observerstatus jenseits der Broker-Anmeldung |
| Hashmatrix/Kollisionserkennung | **Vorhanden lokal:** `LiteScopeHashMatrixPanel.tsx` und `litescopeHashMatrix.ts` | Zusätzliche sichere Zuordnung zu tatsächlich beobachteten Repeatern, ohne Kollision zu behaupten |
| Routing-/Pfadanalyse | **Teilweise:** lokale `officialMeshCorePath.ts`, `routeAnalysis.ts` | Vollständige serverseitige, versionsbezogene Pfad-/Hop-Auflösung |
| Signalverteilungen/Zeitverläufe | **Teilweise:** lokale `litescopeStats.ts`, PR-#7-Adminzeitreihen | Filtern auf einzelne Nodes, Observer, Pakettypen und Nachweisquellen |
| Kartenfunktionen | **Teilweise:** lokale Leaflet-Karte | Beobachterbasierte, nur bei freigegebenen Daten aktivierte Netz-/Livekartenansicht |
| Such-/Sortier-/Filterfunktionen | **Vorhanden:** Monitor/Routing sowie serverseitige Cursor-Pagination, Zeit-, Paket-, Route-, Scope-, Transportcode-, Observer-, Brokerquelle-, Region- und Nodefilter | Reale Lastabnahme |
| Import-/Exportfunktionen | **Vorhanden:** lokale datensparsame JSON-/CSV-Historie und verbundene Admin-CSV-Exporte; zentrale Daten folgen der administrierten Aufbewahrung und enthalten keine Rohpakete oder Brokergeheimnisse | Reale Betriebsabnahme |

**Datenschutz-Grenze:** Fremde Kanalentschlüsselung/Private-Message-Historie
sind **nicht** pauschal genehmigt. Solche Funktionen werden nicht ohne
gesonderte ausdrückliche Rechts-/Betreiberentscheidung übernommen.

## 4.3 MeshCore Beacon – zentrale Backend-/Frontend-Funktionen

Quellen `MeshCore-Beacon/beacon-server@942115117bc3a08b45f8354d7712e7a6e53ba95d`
und `beacon-web@e9b5705115059cff29922a918c21b6662ea0e51c`,
**AGPL-3.0** bzw. -or-later. Aktuell **kein Beacon-Originalcode übernommen**.
Ziel ist kompatible Funktionalität auf der bestehenden Go-/MariaDB-Plattform,
**kein** neuer PostgreSQL-/Redis-/Docker-Zwang.

| Verbindliche Funktion | Nachgewiesener Stand | Nachzuarbeitendes Delta |
|---|---|---|
| Observer-Empfang | **Vorhanden:** MQTT-Paho → datensparsame MariaDB; Topic-/Observer-Allowlist bindet die Empfangsquelle, und ausschließlich vom Broker als QoS-1-DUP markierte Wiederzustellungen werden anhand Observer, Topic und vollständigem Fingerprint kollabiert | Kryptografische Observeridentität jenseits der Broker-Anmeldung und reale Mehrquellenabnahme |
| MQTT-Integration | **Vorhanden:** TLS-Only, Admin-Step-up-Steuerung, QoS-ACK erst nach Persistenz, automatische Wiederverbindung sowie bis zu vier getrennte Broker mit eigener Client-ID und Quellenkennung; teilweise Verbindungszustände bleiben sichtbar | Reale Mehrbroker-/Lastabnahme |
| Paketverarbeitung | **Teilweise:** öffentlicher Header-/Fingerprint-Parser | vollständige serverseitige öffentliche Paket-/Pfad-Metadaten |
| Observer-/Empfangszuordnung | **Teilweise:** SHA-256 + Zeitfenster; neu `observer_receipts.go` mit Detailansicht | Senderidentität, Wiederholung, echte deduplizierte Observerquellen und Evidenzgrad sauber trennen |
| Echtzeitübertragung | **Teilweise:** Admin-WebSocket `observer_stream.go` mit sitzungsgebundenem Reconnect-Cursor und höchstens 5.000 Backfill-Zeilen | Filter und vollständige Fehlersignale/Health |
| Netzwerkstatistiken | **Teilweise:** `observer_summary.go` | Node-/Repeater-Topologie, Regionen, Pfad-/Heatmap-/Scope-Profile |
| Persistenz und Datenmodell | **Vorhanden:** normalisierte MariaDB-Migrationen, Korrelation über vollständige Fingerprints und administrierbare Aufbewahrung von 1 bis 365 Tagen; die Löschung verwendet ausschließlich den serverseitig validierten Wert | Reale Last-/Betriebsabnahme |
| Mehrere unabhängige Empfangsstationen | **Vorhanden:** Empfangszeile je Observer und Brokerquelle, QoS-DUP-Kollabierung, vollständiger Fingerprintvergleich, stärkste Empfangsperspektive sowie ausdrücklich begrenzte Kausalitätsaussage | Reale Mehrbroker-/Hardwareabnahme |
| Datenherkunft und Datenqualität | **Vorhanden im geschützten Bereich:** serverseitiger Empfangszeitstempel, gemeldeter Zeitstempel/Uhrenversatz, Staleness, autorisierte Observerkennung und pseudonyme Broker-Quellenkennung werden getrennt geführt | Kryptografischer Observer-Gerätenachweis jenseits der Broker-Anmeldung und reale Ausfallabnahme |

## 4.4 Mesh Health Check – Funktionsziel, kein lizenzierter Quellcode

Quelle `yellowcooln/meshcore-health-check@8ac330b8206c94d2c5d5d0836939cf30207a283e`.
Im geprüften Stand fehlt eine Open-Source-Lizenz; **nichts daraus kopiert**.

| Verbindliche Funktion | Nachgewiesener Stand | Nachzuarbeitendes Delta |
|---|---|---|
| Testpaket-/Beobachtungszuordnung | **Vorhanden im geschützten Adminbereich:** Migration 010 dekodiert den offiziellen öffentlichen TRACE-Tag; die lokale Trace-Historie kann ihn nach ausdrücklicher Auswahl mit einem höchstens 30-minütigen Health-Check-Fenster verbinden. Alternativ bleibt der vollständige SHA-256-Paketfingerabdruck möglich | reale externe Observer-/Hardwareabnahme; weder Tag noch Fingerabdruck sind Sendungs-/Zustellbelege |
| Welche Observer empfingen dasselbe Paket? | **Vorhanden:** Zielobserver und tatsächlich gespeicherte Empfangszeilen werden je Test getrennt ausgewertet | kryptografische Quellenidentität über die konfigurierte MQTT-Identität hinaus bleibt offen |
| Empfangsqualität/Zeitvergleich | **Vorhanden:** Testhistorie enthält Empfangszahl sowie mittlere RSSI/SNR-Werte je Observer, JSON/CSV-Export und eine gemeinsame Vergleichsgrafik der letzten Testläufe | Reale Hardware-/Mehrobserverabnahme |
| Fehlende Beobachtung vs. Fehler | **Vorhanden:** je Test/Ziel werden „beobachtet“, „nicht beobachtet“ und während des laufenden Fensters „nicht bestimmbar“ ausgegeben | keine |
| Weiterleitungsdiagnose | **Vorhanden mit Evidenzgrenze:** zugeordnete Empfangszeilen werden zusätzlich nach tatsächlich gemeldeter öffentlicher Pfadfolge und Observerzahl aggregiert; Mehrhopfolgen werden angezeigt, aber ausdrücklich nicht als eindeutige Kausalität oder Zustellbeleg behauptet | Reale Hardware-/Mehrobserverabnahme |

## 4.5 Offizielle MeshCore-Bibliotheken

`meshcore-dev/meshcore.js@26193c059fcd1d0524f1ad5b19fd88287ecc5c61` MIT,
`meshcore-dev/meshcore_py@105f407b85b19709ffff8616d3bf1e83b79c0b9a` MIT.
Erhalten bleiben bestehende sichere Node-Transport-/Trace-Mechanismen.

| Verbindliche Funktion | Nachgewiesener Stand | Nachzuarbeitendes Delta |
|---|---|---|
| Web Bluetooth | **Vorhandene eigene Integration** `src/transport.ts`, offizielle UUIDs | Versions-/Lifecycle-Parität und echte Geräteabnahme |
| Web Serial | **Vorhandene eigene Integration** `src/transport.ts`, offizielles Framing | Disconnect-/Retry-/Frame-Grenzen und Hardwareabnahme |
| Companion-Protokoll | **Vorhanden für den R1-Datenweg:** `src/node.ts` nutzt zentralisierte offizielle Command-, Response- und Pushcodes; APP_START, Gerätedaten, Kontakte, Trace sowie zustandswirksame neue/gelöschte Kontakte sind eingebunden | Hardwareabnahme und zukünftige SDK-Codes |
| Kontakte/Geräteinformationen | **Vorhandene eigene Parser** `node.ts`, `deviceInfo.ts` | SDK-Datenlayout und Firmwareversionen gegentesten |
| Pakettypen/Routingheader | **Vorhanden für öffentliche Felder:** `meshcorePacketLayout.ts`, `officialMeshCorePath.ts` und der Go-Decoder verwenden denselben dokumentierten Version-/Route-/Hashbreitenaufbau; unbekannte Versionen werden nicht inhaltsbezogen interpretiert | Hardwareabnahme und zukünftige Protokollversionen |
| Trace-Anfragen/Antworten | **Vorhanden:** `traceCommand`, `traceReply`, `hopEvidence.ts` entsprechen den offiziellen SEND_TRACE_PATH-/TRACE_DATA-Feldern mit Tag, Auth, Hashbreite, Pfad und Viertel-dB-SNR; Antwort wird nur bei passendem aktivem Tag und erneut eindeutiger Route anerkannt | Hardwareabnahme |
| Empfangsereignisse | **Vorhanden:** lokaler Monitor und MQTT-Observer; offizielle `meshcore_py`/Companion-Codes klassifizieren Advert, Pfadänderung, ACK, wartende Nachrichten, RX-Log, Trace, Status, Telemetrie, Binärantwort, Pfadsuche, Steuerdaten sowie Kontaktänderungen getrennt nach Quelle und Browserempfangszeit; sensible Payloads werden nicht automatisch gespeichert | Hardwareabnahme |
| Firmware-/Protokollversionen | **Teilweise:** `deviceInfo.ts`, `node.ts` | Versionsfähigkeitsmatrix und Negativfälle vervollständigen |
| Fehler/Verbindungsabbruch | **Vorhandene eigene Behandlung** | Regression/HW-Test, kein zweiter konkurrierender Portmanager |

## 4.6 HopRadar – lokale Hop-Test-Funktionalität

Quelle: `https://hopradar.net/`; kein verifiziert frei lizenzierter
Quellcode. Die Funktionsziele werden mit eigener Implementierung oder
kompatiblen Komponenten im **selben** Analyzer abgedeckt.

| Verbindliche Funktion | Nachgewiesener Stand | Nachzuarbeitendes Delta |
|---|---|---|
| Verbindung mit eigenem Node | **Vorhanden:** `src/node.ts`, `transport.ts` | Hardwareabnahme |
| Kontakt-/Repeaterauswahl | **Vorhanden:** `node.ts`, `main.tsx` | Durchgängiger Vergleich mit Originalbedienung |
| Manuelle Hop-Route/Reihenfolge | **Vorhanden:** `routeValidation.ts`, `main.tsx` | gleiche funktionale Grenzen und Feedback nachweisen |
| Trace über eigenen Node | **Vorhanden:** `traceCommand`, `node.ts` | echte Funkantwort-/Timeout-Abnahme |
| Echte Hop-SNR | **Vorhandene Auswertung:** `hopEvidence.ts` | nur zugehörige echte Antworten gelten; Hardwareabnahme |
| Empfangsmonitor | **Vorhanden:** `MonitorPanel.tsx` | Parität bei Filter und Zeitbezug |
| Kartenvisualisierung | **Vorhanden:** `Map.tsx`, `traceMapLabels.ts` | reales Signal vs. geplante Route eindeutig unterscheiden |
| Timeout-Diagnose | **Vorhanden:** `traceDiagnosis.ts` | Verbindungs- und Funkursachen nicht unbewiesen behaupten |
| Testhistorie | **Vorhanden:** `storage.ts`, `main.tsx` | Persistenz-/Importregression |
| Testvergleich | **Vorhanden:** `traceComparison.ts`, `TraceComparisonPanel.tsx` | reale Hop-/SNR-Messdaten prüfen |
| Export/Berichte | **Vorhanden:** datensparsame JSON-/CSV-Historie, technischer Diagnosebericht mit Route, Hashbreite, Firmware, Companion-Protokoll, Antwortzeit, Hop-/End-SNR, Herkunft und Messgrenze sowie eigener CSV-Export des Zwei-Test-Vergleichs | Hardwareabnahme |

## Verbindliche Endabnahme-Gates

**Keine Gesamtabnahme vor Integrationsabschluss.** Jeder einzelne
„Teilweise“-/„Offen“-Eintrag wird auf Code- und Datenflussniveau abgearbeitet,
getestet und dokumentiert. Eine bewusste Nichtübernahme braucht **eine
konkrete rechtliche, sicherheitstechnische oder ausdrückliche Betreiberentscheidung**,
nicht nur „später“ oder „zu aufwendig“.

1. Originalquelle, exakter Stand, Lizenz, Copyright und Entscheidung dokumentieren.
2. Bei vorhandener Funktion tatsächlichen **Input → Parser → Datenmodell →
   REST/WS → UI → Export** beziehungsweise bei lokalen Features **Companion →
   UI → Trace/Historie** belegen.
3. Bei unmöglicher Quellcodeübernahme die benötigte Funktion auf rechtmäßig
   zulässiger Grundlage realisieren; keine fremden geschützten Texte übernehmen.
4. Keinen zweiten Analyzer, keine duplizierte Reichweiten-/Geländeplanung,
   keinen Zugriff auf Pi/Hessen-TestBot und keine versteckten Dienste einschalten.
5. Einmalige Health-/Trace-Testpakete dürfen **nicht** allein per
   Fingerprint als bestätigte Sendung/Zustellung/Weiterleitung gelten.
6. Integrationsbranch und Codex' Migration 008 **konfliktfrei** zusammenführen;
   Main bleibt bis zur Freigabe unverändert.
7. Erst danach gesamtes Pflichtenheft, Tests, Sicherheit, XAMPP/KeyHelp und
   echte Betreiberabnahmen abschließen.

**Aktuelle Umsetzung im PR-#7-Branch:** Der Einzelpaket-Empfangsvergleich
`backend/observer_receipts.go`, `src/ObserverReceiptPanel.tsx` und zugehörige
Tests ergänzt den bisherigen globalen Mehrbeobachtervergleich.
Der Einzelpaketvergleich und die Health-Check-Testhistorie sind weitere integrierte Teilbausteine; die direkte datenschutzkonforme Verknüpfung mit einem lokalen Trace und eine belegbare Weiterleitungsdiagnose bleiben offen. Der Gesamtauftrag ist deshalb weiterhin nicht abgeschlossen.
