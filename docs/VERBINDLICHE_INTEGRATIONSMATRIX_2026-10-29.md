# Verbindliche Vollintegrationsmatrix – Originalprojekte 4.1–4.6

**Aktuelle Codex-Übergabe:** [Integrationsfortsetzung vom 29.10.2026](INTEGRATIONSFORTSETZUNG_2026-10-29.md) – neue Health-, SDK- und HopRadar-Datenwege mit ausdrücklich offener Test-/Gesamtabnahme.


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
| MQTT-basierte Datenerfassung | **Vorhanden im geschützten Bereich:** Paho TLS, `backend/integration_runtime.go`, `observer_ingest.go`; bis zu vier getrennte TLS-Broker werden mit eigener Client-ID und pseudonymer Quellenkennung verbunden, eine explizite Observer-Allowlist verwirft fremde Topic-Identitäten; mehrfach empfangene MQTT-Zustellungen werden nicht als nachweislich verschiedene Funkereignisse behauptet | Kryptografische Observer-Geräteauthentizität jenseits der jeweiligen Broker-Anmeldung, echte Mehrbrokerabnahme und transportgenaue Deduplizierung nur bei nachweisbar stabiler Ereignisidentität |
| Paket- und Empfangsanalyse | **Vorhanden für freigegebene öffentliche Felder:** `src/protocol.ts` und `backend/observer_ingest.go` dekodieren dokumentierte Version, Typ, Route, Transportcodes, Scope-Zustand, Hashbreite und maximal 64 Byte öffentlichen Routingpfad entsprechend MeshCore MAX_PATH_SIZE (früheres Go-Limit 189 Byte korrigiert); Parser verlangen wie die Firmware mindestens ein Payload-Byte und deuten unbekannte Paketversionen nicht als v1-ADVERT oder v1-TRACE, TRACE-Tag, öffentliche Pfadfolge sowie signaturgeprüfte ADVERT-Identität; der Drilldown verbindet sie mit einzelnen Observer-Empfängen | Private/verschlüsselte Payloads und namensbezogene Scope-Auflösung ohne freigegebene Regionsschlüssel bleiben verbindlich ausgeschlossen |
| Routing-/Hashanalyse | **Vorhanden für freigegebene Daten:** lokale und serverseitige Analyse mit beobachteten Pfadfolgen, Präfix-Mehrdeutigkeit, Transportcodes, dreistufigem Scope-Zustand sowie Node-Pfad-/Hop-Aggregation; zusätzlich werden pfadunabhängige Paketinhalt-Kandidaten aus unterstützten v1-Funkframes mit eigener SHA-256-Kennung, höchstens ±30 s Empfangszeitabstand und ohne behauptete Sender-/Funkstrecke ausgewertet; bei Kollision wird keine eindeutige Zuordnung behauptet | Namensauflösung privater Scopes ohne freigegebene Regionsschlüssel bleibt ausgeschlossen |
| Repeater-/Node-Informationen | **Vorhanden im geschützten Observerbereich:** zentrale Verarbeitung prüft ADVERTs nach offiziellem MeshCore-Ed25519-Format; der Explorer verwendet nur verifizierte ADVERTs und zeigt vollständige SHA-256-Pseudonymkennung, öffentlichen Namen, Rolle, Empfangsaktivität, Observerzahl, Signalwerte, Suche, CSV und Node-Drilldown mit Zeitreihe, einzelnen Observerperspektiven, UTC-Wochentags-/Stunden-Heatmap, ADVERT-Empfangsverfügbarkeit, längster Empfangspause sowie einer nur bei eindeutiger Präfixidentität ausgegebenen Hop-Positionsverteilung | Reale Mehr-Observer-/Hardwareabnahme; alle Verfügbarkeitswerte beziehen sich nur auf empfangene ADVERTs und sind kein aktueller Online-, Zustell- oder Standortbeleg |
| Live-Aktivitäten | **Vorhanden im geschützten Observerbereich:** lokaler Monitor und Admin-WebSocket; REST-Historie besitzt gemeinsame Suche, kombinierbare Filter und sicheren Cursor-Backfill; Liveereignisse folgen denselben Filtern und können pausiert/fortgesetzt werden | reale Mehr-Observer-Laufzeitabnahme |
| Karten/Netzwerkdarstellung | **Vorhanden für belegte Daten:** lokale Karte, geschützte belegbasierte Pfadtopologie sowie Admin-Netzkarte ausschließlich für Ed25519-verifizierte öffentliche ADVERT-Koordinaten; keine erfundenen Strecken oder Positionen, externe OSM-Kacheln nur nach Klick | Reale Mehr-Observer-/Hardwareabnahme; ADVERT-Koordinaten sind kein aktueller Standortbeleg |
| Statistische Auswertungen | **Vorhanden:** RSSI/SNR, Zeitreihen, Paket-/Routingtypen, per-Observer-Profile, Route-/Scope-Profile, Node-RF-Verlauf und eine belegbasierte geografische Aktivitätsintensität ausschließlich an signierten öffentlichen ADVERT-Koordinaten; Punktgröße ist keine Reichweite. Der Observer-Drilldown verbindet eine einzelne autorisierte Empfangsstation mit eigener Zeitreihe, Paket-/Routingprofilen, pseudonymer Brokerherkunft, Meldezeitabweichung und den dort tatsächlich empfangenen signaturgeprüften ADVERT-Nodes; sein CSV-Export ist formelinjektionssicher. | Reale Mehrquellen-/Lastabnahme |
| Beobachtungs-/Verbindungsinformationen | **Vorhanden im freigegebenen Vertrauensmodell:** aktiver TLS-/MQTT-Verbindungszustand, teilweise Mehrbrokerverbindung, autorisierte Topic-/Observerkennung, pseudonyme Brokerquelle, erster/letzter tatsächlicher Empfang, Gesamtbeobachtungen, unterschiedliche Observer und Brokerquellen, Empfangsaktivität der letzten 5 Minuten, ADVERT-Empfangsaktivität der letzten 30 Minuten, konservative Staleness und Meldezeitabweichung werden getrennt geführt. Die UI bezeichnet diese Werte ausdrücklich nicht als Online-Nachweis. | Ein zusätzlicher kryptografischer Gerätenachweis ist ohne standardisiertes signiertes Observer-Envelope nicht ableitbar und wird nicht erfunden |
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
| Vollständige Paketansichten/-details | **Vorhanden für freigegebene öffentliche Felder:** `MonitorPanel.tsx`, `litescopePacketSections.ts` und geschützter zentraler Paketdrilldown mit Observer-Perspektiven, Header, Version, Typ, Route, Transportcodes, Scope-Zustand, Hashbreite, Hopfolge, Trace-Tag sowie signaturgeprüften ADVERT-Feldern. Der Drilldown zeigt zusätzlich die nach Empfangszeit sortierte Ausbreitungsfolge, relative Millisekunden, Gesamtspanne, Observer-/Empfangszahlen und stärkste Perspektive je Observer; Wiederholungen sind gezielt zuschaltbar. | Private Nachrichteninhalte und Schlüssel bleiben verbindlich ausgeschlossen |
| Live-Feed/Empfangshistorie | **Vorhanden:** lokal und zentral; geschützter WebSocket mit begrenztem Cursor-Backfill, per-Observer-/Brokerquellenansicht, gemeinsame validierte Filter sowie Pause/Wiederaufnahme | Reale Mehrquellenabnahme |
| Netzwerk-/Node-Statistik | **Vorhanden:** lokale Kontakte sowie signaturgeprüfte zentrale Node-Details mit RF-Profilen, Last-Seen, Observerperspektiven, Pfad-/Hop-Aggregaten, Suche, Rollenfilter und CSV | Reale Mehrquellenabnahme |
| Observer-Auswertung | **Vorhanden:** `observer_summary.go`, `ObserverSummary.tsx`; liteScope-`deduplicateObs` ist als stärkste Perspektive je Observer adaptiert, dazu 1–168-Stunden-Verlauf, per-Observer-Paket-/Routingtypen, RF-Mittelwerte, Staleness, Uhrenabweichung und Brokerherkunft | Zusätzlicher kryptografischer Gerätenachweis ohne standardisiertes signiertes Envelope wird nicht erfunden |
| Hashmatrix/Kollisionserkennung | **Verbunden lokal UND zentral:** Das MIT-adaptierte Modul `litescopeHashMatrix.ts` und `LiteScopeHashMatrixPanel.tsx` verarbeitet weiter lokale Companion-Kontakte. Neu wird dieselbe Hashmatrix im geschützten `ObserverNetworkExplorer.tsx` direkt aus signaturgeprüften ADVERT-Kennungen der bestehenden MariaDB-/REST-API gespeist (`verifiedAdvertStations.ts`), ohne neue Funksendungen. Es werden ausschließlich vollständige 64-Hex-Ed25519-Kennungen übernommen und duplizierte Identitäten entfernt. Repeater-Hashpräfixe bei 1/2/4 Byte werden analog zur lokalen Matrix als nur potenziell mehrdeutig markiert. Ein Klick öffnet den vorhandenen konkreten Node-Empfangsverlauf, auch wenn keine Kollisionsgruppe vorliegt. Bei serverseitig gekürzten Ergebnissen wird ausdrücklich keine Vollständigkeit behauptet; Unit-/Playwright-Regressionen ergänzt. | Mehr-Observer-/MariaDB- und Browserabnahme sowie mögliche Snapshot-/Paginierungsgrenzen noch nachzuweisen; keine Zuordnung eines realen Senders oder einer Funkstrecke allein aus dem Hashpräfix. |
| Routing-/Pfadanalyse | **Vorhanden:** lokale `officialMeshCorePath.ts`/`routeAnalysis.ts` und serverseitiger versionsbezogener Decoder für Hashbreite, Hopfolge, TRACE-Pfad und konservative Node-Zuordnung | Zukünftige undokumentierte Protokollversionen bleiben fail-closed |
| Signalverteilungen/Zeitverläufe | **Vorhanden:** lokale `litescopeStats.ts`, globale und per-Observer Adminzeitreihen, per-Node-RF-Verlauf sowie kombinierte Node-, Observer-, Pakettyp- und Brokerquellenfilter in den jeweiligen Drilldowns | Reale Mehrquellenabnahme |
| Kartenfunktionen | **Vorhanden:** lokale Leaflet-Karte und geschützte Observer-Netzkarte ausschließlich mit signierten öffentlichen ADVERT-Koordinaten; Aktivitätsintensität ohne Reichweitenbehauptung, externe OSM-Kacheln erst nach Klick | Reale Datenabnahme |
| Such-/Sortier-/Filterfunktionen | **Vorhanden:** Monitor/Routing sowie serverseitige Cursor-Pagination, Zeit-, Paket-, Route-, Scope-, Transportcode-, Observer-, Brokerquelle-, Region- und Nodefilter. Der zentrale Node-/Repeater-Explorer sortiert die gefilterte Ergebnismenge wahlweise nach letztem Empfang, Name, Rolle, Empfangszahl, Observerzahl, RSSI oder SNR in beiden Richtungen; der Export folgt derselben Sortierung. | Reale Lastabnahme |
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
| Observer-Empfang | **Code vorhanden:** Paho MQTT/TLS → autorisierte Observer-Topic-/ID-Zuordnung → datensparsame MariaDB. Jede gültige MQTT-Zustellung wird auch bei gesetztem DUP-Flag persistiert, da weder DUP noch ein gleicher Frame-Fingerprint einen bereits gespeicherten identischen Funkempfang beweisen; Quelle, Observer und Topic bleiben getrennt. | At-least-once MQTT kann Mehrfachzustellungen erzeugen. Eine belastbare transport-/ereignisgenaue Deduplizierung benötigt eine stabile, authentifizierte Ereignis-ID oder geeignete Sitzungsidentität; reale Mehrbroker-/Reconnect-Abnahme offen. Zeilenzahlen sind keine garantierten eindeutigen Funkempfänge. |
| MQTT-Integration | **Code vorhanden:** TLS-only, geschützte Admin-Step-up-Steuerung, QoS-ACK erst nach erfolgreicher DB-Persistenz oder dauerhaft ungültigem Payload, automatische Wiederverbindung, vier getrennte Broker mit Quellenkennung. Eine MHC-Messung darf nur bei bestätigtem QoS-1-SUBACK **aller** konfigurierten Broker starten; temporäre DB-Schreibfehler unterbrechen aktive MHC-Zeitfenster. | Reale Mehrbroker-/Last-/Reconnect-Abnahme und vollständiger Go-/MariaDB-Testlauf offen. |
| Paketverarbeitung | **Vorhanden für freigegebene Metadaten:** vollständiger öffentlicher Header-, Transport-, Hashbreiten-, Pfad-, TRACE- und signaturgeprüfter ADVERT-Datenweg bis MariaDB, REST, WebSocket und UI | Private/verschlüsselte Payloads bleiben ausgeschlossen |
| Observer-/Empfangszuordnung | **Vorhanden:** vollständiger SHA-256-Raw-Frame-Fingerprint für exakte Übereinstimmung und gesonderte offizielle Pakettyp-/Payload-SHA-256-Kandidatenkennung für Pfadvarianten (Migration 018, Backend-Ingest); beide mit eng begrenztem Zeitfenster, getrennten persistierten MQTT-Zustellungen (keine unbelegte DUP-Kollabierung), einzelnen Empfangszeilen, stärkste Perspektive je Observer, Brokerquelle und ausdrücklich beschrifteter Evidenzgrad | Funkabsenderidentität verschlüsselter Pakete wird ohne belegbares öffentliches Feld nicht erfunden |
| Echtzeitübertragung | **Vorhanden:** Admin-WebSocket `observer_stream.go` mit Rollen-/Session-Revalidierung, Originprüfung, sitzungsgebundenem Reconnect-Cursor, höchstens 5.000 Backfill-Zeilen, Pause, gemeinsamen Filtern und expliziten Verbindungs-/Fehlerzuständen | Reale Mehrbroker-/Lastabnahme |
| Netzwerkstatistiken | **Vorhanden:** Node-/Repeater-Topologie, Regionen, beobachtete Pfade, Aktivitätsintensität, RF- und Scope-Profile | Reale Mehrquellen-/Lastabnahme |
| Persistenz und Datenmodell | **Vorhanden:** MariaDB-Schema bis Migration 022, administrierbare Aufbewahrung von 1–365 Tagen, vollständige Fingerprintzuordnung. Migrationen 018/019/021/022 erkennen nach DDL-Commit verlorene Versionsmarker anhand exakt geprüfter vorhandener Spalten/Indizes und erlauben erst dann eine sichere Wiederaufnahme; ein Teilschema oder Lücken in der Versionshistorie stoppen den Start kontrolliert. Migration 020 prüft zusätzlich Spalten und Fremdschlüssel vor dem Versionsmarker. Nicht-destruktive Regressionstests ergänzt. | Reale Unterbrechungs-/Wiederanlauf-, MariaDB-10.x-/11.x-, Mehrprozess- und Lastabnahme. Keine Tests im Freigabeumfeld ausgeführt. |
| Mehrere unabhängige Empfangsstationen | **Vorhanden:** Empfangszeilen je Observer und Brokerquelle ohne verlustbehaftete DUP-Kollabierung, vollständiger Fingerprintvergleich, stärkste Empfangsperspektive sowie ausdrücklich begrenzte Kausalitätsaussage. Zwei frei auswählbare autorisierte Observer können für 1, 6, 24 oder 168 Stunden wahlweise anhand exakter SHA-256-Raw-Frames oder separat anhand der unterstützten v1-Pakettyp-/Payload-Identität (auch bei verändertem Routingpfad) und jeweils zwingender höchstens 30-Sekunden-Nähe als „nur A“, „beide“ und „nur B“ verglichen werden. Zeitlich getrennte gleiche Fingerprints bleiben getrennte Empfängergruppen; die Gruppen sind nicht zwingend einmalige Funkübertragungen; Backend, geschützte REST-API, UI-Diagramm und Tabelle sind durchgängig verbunden. | Reale Mehrbroker-/Hardwareabnahme |
| Datenherkunft und Datenqualität | **Vorhanden im geschützten Bereich:** serverseitiger Empfangszeitstempel, gemeldeter Zeitstempel/Uhrenversatz, Staleness, autorisierte Observerkennung und pseudonyme Broker-Quellenkennung werden getrennt geführt | Kryptografischer Observer-Gerätenachweis jenseits der Broker-Anmeldung und reale Ausfallabnahme |

## 4.4 Mesh Health Check – Funktionsziel, kein lizenzierter Quellcode

Quelle `yellowcooln/meshcore-health-check@8ac330b8206c94d2c5d5d0836939cf30207a283e`.
Im geprüften Stand fehlt eine Open-Source-Lizenz; **nichts daraus kopiert**.

| Verbindliche Funktion | Nachgewiesener Stand | Nachzuarbeitendes Delta |
|---|---|---|
| Pfadvarianten bei identischem Inhalt | **Vorhanden als begrenzter, geschützter Beobachtungskandidat:** `backend/observer_ingest.go` berechnet nach unabhängiger Referenz auf `meshcore-dev/MeshCore@81dbae592ffad40b4212bc0b37e82b38da08f4bc/src/Packet.cpp` ausschließlich für bekanntes v1-Paketformat SHA-256 aus Pakettyp und unverändertem Payload (TRACE berücksichtigt zusätzlich `path_len`). `backend/migrations/018.sql` ist in `backend/store.go` eingebettet und versioniert; kein Rohpayload wird dauerhaft gespeichert. `GET /api/admin/observer/path-candidates?id=...` und die vorhandene Paketansicht liefern bis zu 250 durch maximal ±30 s begrenzte Beobachtungskandidaten mit jeweils echten Pfadfolgen; separate Gesamtzählung unabhängig vom 250-Zeilen-Anzeigelimit und serverseitiger Changed-Frame-Filter vor der Begrenzung und Kennzeichnung exakter Frames; ein zusätzlicher datensparsamer UI-Vergleich unterscheidet gleiche, präfixverwandte und abweichende Hashfolgen nur bei gleicher Hashbreite und bietet einen formelinjektionsgeschützten CSV-Export. Der Zwei-Observer-Vergleich besitzt getrennte Modi für exakte Frames bzw. inhaltsgleiche Pfadkandidaten. | Fehlende historische Payload-Hashes werden nicht erfunden, alte Zeilen bleiben NULL; alle daraus abgeleiteten möglichen Wege sind **kein** Link-/Weiterleitungsbeweis. Migration-, Mehrbroker-, Last- und Hardwaretests offen |
| Testpaket-/Beobachtungszuordnung | **Vorhanden im geschützten Adminbereich:** Migration 010 dekodiert den offiziellen öffentlichen TRACE-Tag; lokale Traces lassen sich freiwillig mit einem höchstens 30-minütigen Health-Check-Fenster verbinden. Alternativ gilt ein vollständiger SHA-256-Paketfingerabdruck. Daneben gibt es den ausschließlich vom Admin ausdrücklich aus einem bereits gespeicherten Paketeingang wählbaren Inhaltskandidatenmodus für Pfadänderungen; freie Inhaltskennungen sind nicht akzeptiert. Falls der geschützten API *beide* Frame-/TRACE-Merkmale übergeben werden, werden Empfangs- und Pfadbeobachtungen nur bei gleichzeitigem Tag- **und** SHA-256-Treffer gezählt; ungültige Zielgruppen oder fehlerhafte Datenbankresultate werden nicht als erfolgreiche Auswertung interpretiert (`healthObservationWhere`); ein fremdes Paket mit demselben 32-Bit-Tag reicht nicht. UI wechselt bewusst zwischen den beiden Methoden. | Echte Mehr-Observer-/Hardwareabnahme; weder Tag noch Fingerabdruck sind Sendungs-/Zustellbelege, der neue, separate MHC-Testsitzungsdatenweg ist programmiert, aber real noch nicht abgenommen |
| Welche Observer empfingen dasselbe Paket? | **Vorhanden:** Zielobserver und tatsächlich gespeicherte Empfangszeilen werden je Test getrennt ausgewertet | kryptografische Quellenidentität über die konfigurierte MQTT-Identität hinaus bleibt offen |
| Empfangsqualität/Zeitvergleich | **Vorhanden:** individuelle Empfangszahlen, mittlere RSSI/SNR-Werte und gespeicherte Zeitstempel je Observer; CSV/JSON-Export. Die Mehrtestgrafik zeigt jetzt die Quote eindeutig gewählter und tatsächlich empfangender Ziel-Observer (nicht bloße MQTT-Empfangsmengen), mit fehlender Quote für noch unbestimmte/ungeplante Zielgruppen und eigenem formelgeschütztem Gesamtvergleichs-CSV (`src/healthHistory.ts`). | Reale Hardware-/Mehrobserverabnahme; die neu implementierte MHC-GroupText-Korrelation erfordert noch Live-MQTT-/Hardware- und vollständige Testabnahme |
| Fehlende Beobachtung vs. Fehler | **Vorhanden:** je Test/Ziel werden „beobachtet“, „nicht beobachtet“ und während des laufenden Fensters „nicht bestimmbar“ ausgegeben | keine |
| Weiterleitungsdiagnose | **Vorhanden mit Evidenzgrenze:** zugeordnete Empfangszeilen werden zusätzlich nach tatsächlich gemeldeter öffentlicher Pfadfolge und Observerzahl aggregiert; Mehrhopfolgen werden angezeigt, aber ausdrücklich nicht als eindeutige Kausalität oder Zustellbeleg behauptet | Reale Hardware-/Mehrobserverabnahme |
| Aus einzelnen Beobachtungen starten | **Vorhanden:** Admin kann einen tatsächlich gespeicherten Observer-Paketeingang gezielt als Health-Check-Entwurf übernehmen; vollständiger SHA-256-Fingerprint wird erst auf ausdrücklichen Klick durch einen zweiten geschützten Einzelpaketabruf (`observer/receipts?id=...`, `full_packet_fingerprint`) gegen die gekürzte Liste und Anker-ID verifiziert; anschließend werden Fingerprint und enges Empfangszeitfenster vorgeschlagen, bleiben vor dem Speichern prüf-/änderbar. Ein ausdrücklich gewählter Inhaltsmodus nutzt einen nur anhand der gespeicherten Empfangs-ID auf dem Server bestätigten Paketinhalt-Hash, prüft den vollständigen SHA-256-Anker und das Empfangszeitfenster; Migration 019 (`packet_content_hash`, `match_mode`) ist im Go-Migrationslauf eingebettet. Diese Inhaltskandidaten bleiben in Historie, CSV und anonymisiertem HTML-Bericht separat gekennzeichnet (`src/observationHealthDraft.ts`, `src/Admin.tsx`, `ObserverHealthChecks.tsx`). Kein behaupteter eigener Sendebeleg; kein automatisches Testpaket. | der neu implementierte separate MHC-Testsitzungsmodus ist noch nicht gegen einen realen, ausdrücklich autorisierten Testkanal abgenommen; Integration, Last-/DB-Migration 019 und echte Hardwareabnahme noch erforderlich |
| Manuelle Testkennung und automatische Observer-Zuordnung | **Als Code im Draft-PR #7 neu integriert:** Lokale MHC-Textkennung für ausdrücklich bestätigten Kanalversand; zusätzlich eine admin-geschützte Testsitzung nach Passwort-/Mail-OTP-Step-up, nur für einen vom Betreiber ausdrücklich autorisierten eigenen 16- oder 32-Byte-Kanalschlüssel mit firmwarekonformer HMAC-Nullerweiterung bei 16 Byte. Der Go-Decoder prüft ausschließlich v1-GroupText, korrekte AES-Blöcke, Kanalhash, gültigen HMAC und exakt passende Testkennung. Nur MAC-verifizierte, tatsächlich empfangene MQTT-Pakete werden transaktional mit der Testsitzung und den Observer-Receipts verbunden (Migrationen 020/021/022). Session-/Zielobserver, RSSI/SNR, Empfangszeiten, öffentliche Pfadfolgen und CSV sind in der bestehenden Oberfläche abrufbar. Historienseiten können mit einem uint64-verlustfreien, serverseitigen Cursor nachgeladen werden; begrenzte Pfadlisten sind als solche markiert. Vorzeitiger manueller Stopp wird per `stopped_at` getrennt gespeichert und fehlende Observer werden als *nicht bestimmbar* bewertet. Die Aktivierung ist gegen MQTT-Neustart serialisiert; `completed_at` belegt einen regulär bis zum Ende beobachteten Test, `interrupted_at` hält Verbindungsverlust/Abonnementfehler und Neustart dauerhaft fest. Abgelaufene, aber nicht vollständig ausgeführte Testfenster zählen nicht als negative Empfangsbelege. Das Geheimnis bleibt höchstens zehn Minuten im Prozessspeicher, wird beim Stop/Observer-Neustart gelöscht; weder Code noch Schlüssel noch Klartext werden in der Datenbank gespeichert. Unlizenzierter Originalcode wurde nicht übernommen. | **Noch zu verifizieren:** vollständige Go-/MariaDB-, Browser-/Build- und Mehrbroker-/Hardwaretests; reale Freigabe eines eigenen Testkanals. Kein HMAC- oder Empfangstreffer belegt Funkzustellung/Weiterleitung. |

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
| Empfangsereignisse | **Vorhanden:** lokaler Monitor und MQTT-Observer; offizielle `meshcore_py`/Companion-Codes klassifizieren Advert, Pfadänderung, ACK, wartende Nachrichten, RX-Log, Trace, Status, Telemetrie, Binärantwort, Pfadsuche, Steuerdaten sowie Kontaktänderungen und offizielle Companion-Kanal-Datagramme (0x1B) mit Kanalindex, 16-Bit-Datentyp, SNR, Datenlänge und kodierter Pfadbeschreibung getrennt nach Quelle und Browserempfangszeit; sensible Payloads werden nicht automatisch gespeichert. Wartende Kontakt-/Kanalnachrichten können ausschließlich per ausdrücklichem Einzelklick mit offiziellem SYNC_NEXT_MESSAGE (10) abgerufen werden; nur Format, Typ, Bytezahl, Routingangabe, Senderzeit und vorhandenes V3-SNR gelangen browserlokal in den Monitor. Nachrichtentext und Kontaktpräfix werden nicht dekodiert, gespeichert oder exportiert | Reale BLE-/USB-Geräteabnahme; Datagramme erscheinen nur, wenn der Companion sie tatsächlich liefert. Warteschlangeneinträge werden niemals automatisch abgerufen; der bewusste Einzelabruf kann den Geräteeintrag als gelesen behandeln. Datagramm- und Nachrichtennutzdaten werden weder dekodiert noch persistiert. |
| Companion-Gerätezeit/Differenz | **Neu vorhanden:** offizieller MIT-SDK-GET_DEVICE_TIME-Befehl 5, CURR_TIME-Antwort 9 mit uint32-LE-Zeitstempel (`localCompanionClock.ts`, `node.ts`, `main.tsx`). Nur nach ausdrücklichem Klick am eigenen BLE-/USB-Companion; Browser-Uhrabweichung und Rundreise-/Sekundenauflösungsunsicherheit werden sichtbar, keine automatische Uhrzeiteinstellung, keine Funkübertragung und keine Serverpersistenz. | Firmware-/Geräteabnahme, genaue Kalibrierung gegen unabhängige Zeitreferenz ausdrücklich nicht behauptet |
| Firmware-/Protokollversionen | **Vorhanden:** `deviceInfo.ts` trennt Geräteinfoformat, Firmware-Semver, Nachrichten-Pfadhashmodus und bestätigte Trace-Breiten; unbekannte, zukünftige oder Vorabversionen sperren aktive Trace-Sendungen und die UI zeigt die Matrix | Reale Hardwareabnahme |
| Manuelle Kontakttelemetrie | **Neu umgesetzt:** `localTelemetry.ts`, `NodeClient.requestContactTelemetry` und `LocalTelemetryPanel.tsx` verbinden `SEND_TELEMETRY_REQ=39` mit einer ausschließlich manuell bestätigten Anfrage an einen vollständigen lokalen Kontakt. Die `TELEMETRY_RESPONSE=0x8B` wird nur bei passendem Kennungspräfix angenommen; der im offiziellen MIT-`meshcore.js` unterstützte Cayenne-LPP-Teilumfang wird lokal in typisierte Werte umgesetzt. Unbekannte Typen stoppen kenntlich, Rohpayload wird nicht gespeichert. UI sowie bewusster JSON-/CSV-Export enthalten nur dekodierte Momentaufnahmen; GPS ist kein bestätigter aktueller Standort | Firmware-/Geräte-/Funkabnahme; weitere Cayenne-LPP-Typen nur nach offizieller Formatprüfung ergänzen |
| Manuelle Kontaktstatus-Diagnose | **Neu umgesetzt:** `localContactStatus.ts`, `NodeClient.requestContactStatus` und `LocalContactStatusPanel.tsx` verbinden den offiziellen SDK-Befehl `SEND_STATUS_REQ=27` vollständig mit einem exakt ausgewählten lokalen Repeater-/Room-Kontakt. Nach bewusster Bestätigung und gemeinsamer 15-s-Sendesperre wird ausschließlich eine zum 6-Byte-Kennungspräfix passende `STATUS_RESPONSE=0x87` angenommen. Batterie-, Queue-, RF-, Paket-, Laufzeit-, Airtime-, Fehler- und Duplikatzähler bleiben browserlokal, werden als Momentaufnahme angezeigt und können bewusst als JSON/CSV exportiert werden. Keine Online-, Standort-, Weiterleitungs- oder Zustellbehauptung | Firmware-/Geräte-/Funkabnahme und Gegenprüfung verschiedener Statusformatlängen; reale Antwort kann ausbleiben und beweist nur den konkreten Antwortzeitpunkt | 
| Manuelle Kanal-/Textfunktionen am eigenen Node | **Neu umgesetzt:** `src/localChannels.ts`, `src/LocalChannelPanel.tsx`, `node.ts` mit SDK-Befehl 31/Antwort 18 zum Lesen ausschließlich von Name+Index (16 Geheimnisbytes werden nicht behalten). Manueller Kanaltext über SDK-Befehl 3 sowie manueller Direkttext an genau einen vollständig geladenen lokalen Kontakt über SDK-Befehl 2 erfolgen nur nach Zielwahl und bewusster Bestätigung, mit 80-UTF-8-Byte-App-Limit, gemeinsamer 15-s-Funk-Test-Sperre und ohne Backend-/Historienpersistenz. Geräteannahme wird nicht als Zustellung bezeichnet | Firmware-, Geräte-/Funkabnahme; kein automatisch ausgelesener privater Nachrichtenverlauf |
| Companion-Geräte-, Funk- und Paketstatistik | **Neu umgesetzt:** `localDeviceStats.ts`, `LocalDeviceStatsPanel.tsx`, `node.ts` lesen ausschließlich auf Nutzerklick GET_STATS 56 / STATS 24 für Core/Radio/Packets (Typ 0/1/2). Sichtbar: Batteriemillivolt, Laufzeit, Fehler-/Warteschlangen-, RSSI/SNR-, Noise-Floor-, Sende-/Empfangsairtime- und Paketzähler | Isolierter Parserkompilierungstest mit Beispielwerten durchgeführt; vollständiger Build, Gegenprüfungen und Hardwareabnahme offen |
| Fehler/Verbindungsabbruch | **Vorhandene eigene Behandlung** | Regression/HW-Test, kein zweiter konkurrierender Portmanager |

## 4.6 HopRadar – lokale Hop-Test-Funktionalität

Quelle: `https://hopradar.net/`; kein verifiziert frei lizenzierter
Quellcode. Die Funktionsziele werden mit eigener Implementierung oder
kompatiblen Komponenten im **selben** Analyzer abgedeckt.

| Verbindliche Funktion | Nachgewiesener Stand | Nachzuarbeitendes Delta |
|---|---|---|
| Verbindung mit eigenem Node | **Vorhanden:** `src/node.ts`, `transport.ts` | Hardwareabnahme |
| Kontakt-/Repeaterauswahl | **Vorhanden und jetzt modulübergreifend verbunden:** `node.ts`, `main.tsx`; der geschützte Observer-Netz-Explorer verwendet die MIT-liteScope-Hashmatrix und übergibt ausschließlich vollständig identische Ed25519-Public-Keys, die zusätzlich als Repeaterkontakte beim eigenen Companion bekannt sind, an die vorhandene HopRadar-Routenauswahl (`verifiedLocalRepeater.ts`). Präfixgleichheit oder Observer-ADVERT allein genügt nicht; das Auslösen eines manuellen Hop-Tests bleibt getrennt und erfordert eigene Bedienung. Unit- und Browser-Negativtests ergänzt | Durchgängiger Vergleich mit Originalbedienung |
| Manuelle Hop-Route/Reihenfolge | **Vorhanden:** `routeValidation.ts`, `main.tsx` | gleiche funktionale Grenzen und Feedback nachweisen |
| Trace über eigenen Node | **Vorhanden:** `traceCommand`, `node.ts` | echte Funkantwort-/Timeout-Abnahme |
| Echte Hop-SNR | **Vorhandene Auswertung:** `hopEvidence.ts` | nur zugehörige echte Antworten gelten; Hardwareabnahme |
| Empfangsmonitor | **Vorhanden:** `MonitorPanel.tsx`, integrierte Datagramm-Metadatenfilter, datensparsame JSON-/CSV-Spalten und validierter Metadatenimport. Der lokale RX-Pfadradar verarbeitet ausschließlich echte browserlokale RX-Logs, bietet 15-/60-Minuten- sowie 6-/24-Stunden-Zeitfenster und exportiert nur die sichtbaren aggregierten Hashgruppen formelinjektionsgeschützt als CSV | Reale BLE-/USB-/Funkabnahme; letzter Pfadhash bleibt ausdrücklich kein Sender- oder Funkstreckennachweis |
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
Der Einzelpaketvergleich und die Health-Check-Testhistorie sind durchgängig verbunden: lokale Trace-Tags werden freiwillig mit einem begrenzten Zeitfenster verknüpft, Pfadfolgen bleiben konservative Empfangsevidenz. Die Integrationsabnahme erfordert weiterhin die in diesem Dokument genannten automatisierten Prüfungen und externe Hardware-/Betriebsabnahmen.


## Nachtrag 31.10.2026 – zusammenhängende Vollintegrationspakete

Die nach dem quellbaumgestützten Vollinventar verbliebenen zulässigen Integrationslücken sind im Draft-PR #7 nun durchgängig verbunden:

- **CoreScope/liteScope/Beacon:** gemeinsamer Paket-/Routing-Audit mit Hashbreite, Hopzahl, Paket-/Routentyp, Scope, Observerzahl und konservativen Wiederholungskandidaten; belegbasierter Routenkatalog, eindeutige beziehungsweise mehrdeutige Pfadkanten, Node-Reach nach Observerregion und Observer-RX-Punkte ausschließlich aus signierten ADVERT-Koordinaten.
- **Mesh Health Check:** Paketdrilldown und freiwillig ausgewählte eigene Empfangsbeobachtung führen in den vorhandenen Health-Check; tatsächliche Empfangszeiten, Zielobserver, Pfade, Verlauf und Berichte bleiben der Belegmaßstab.
- **Offizielle SDKs:** `SendBinaryReq/GetNeighbours` ist mit Tagkorrelation, Parser, UI, lokalem Kontaktabgleich und sicherem Export integriert. Nur ein vollständiger, eindeutiger lokaler Repeater-Public-Key darf an die Hoproute übergeben werden.
- **HopRadar-Funktionsreferenz:** lokale Node-Verbindung, Repeaterwahl, manuelle Route, Trace, SNR, RX-Pfadradar, Karte, Historie, Vergleich und Bericht bleiben im selben Analyzer verbunden; die Nachbarübergabe ergänzt diesen Datenweg ohne automatische Sendung.

Neue Querverbindungen verwenden die vorhandenen Dashboards: Paket → Node/Observer/Health, Node → Paket/Pfad/Reach und Observer-Coverage → verifizierter Node. Kein zweiter Router und keine zweite Anwendung wurden erzeugt.

**Offene Freigabegates:** vollständige GitHub-Actions-/MariaDB-/Vitest-/TypeScript-/Playwright-Prüfung und reale BLE/USB-, Mehrbroker-, SMTP-, KeyHelp-/XAMPP- sowie Funkhardwareabnahme. Ohne diese Prüfungen ist dies keine Produktivfreigabe. Alle sicherheits-, lizenz- oder evidenzbedingt ausgeschlossenen Funktionen bleiben ausgeschlossen.

## Verbindliche Quellkorrektur 31.10.2026 – öffentliche Schlüsselpräfixe sind keine SHA-256-Pseudonyme

**Offizielle Primärquelle:** `meshcore-dev/MeshCore@81dbae592ffad40b4212bc0b37e82b38da08f4bc/src/Identity.h`: `Identity::copyHashTo` kopiert die ersten 1–3 Bytes aus `pub_key`; MeshCore-Routing-Hashes sind **kein SHA-256**. Im Analyzer speichert `backend/observer_ingest.go` bewusst die vollständige SHA-256-Pseudonymkennung als `advert_node_hash` und separat den authentisierten öffentlichen Präfix in `advert_prefix`.

**Die älteren Einträge zur serverseitigen MIT-liteScope-Hashmatrix und zur „vollständigen Ed25519-ID“ als Observer-Node-ID sind in dieser Hinsicht widerlegt und gelten ausdrücklich nicht mehr als aktueller Implementierungsstand.** Die frühere serverseitige Gleichsetzung von `SHA256(pubkey)` und `pubkey` war fachlich falsch.

Aktueller korrigierter Stand auf Draft-PR #7:

- `backend/observer_path_prefix.go`, `observer_receipts.go`, `observer_network.go` und `observer_node.go`: Hash- und Pfadkandidaten werden nur mit tatsächlich gespeicherten signaturgeprüften `advert_prefix` verglichen; zu kurze, mehrdeutige oder begrenzte Präfixkataloge dürfen keine Scheineindeutigkeit ergeben. Unterschiedlich lange überlappende Präfixe zählen konservativ als mögliche Kollisionen.
- `src/ObserverPrefixMatrix.tsx`: zentrale Matrix zeigt belegte 1-, 2- und 3-Byte-Präfixe. Für fehlende 4-Byte- oder längere Präfixe wird **keine** Pseudogenauigkeit erzeugt. Die lokale MIT-`LiteScopeHashMatrix` bleibt ausschließlich für vollständige lokale Companion-Schlüssel erhalten. Der alte `verifiedAdvertStations.ts`-Adapter ist aus Sicherheitsgründen fail-closed.
- `src/observedLocalRepeaterHash.ts`: Der Browser berechnet `SHA256(localPublicKey)` ausschließlich lokal und kann danach einen Observer-Node-Pseudonym exakt einem vorhandenen lokalen Repeaterkontakt zuordnen. Nur dessen tatsächlicher vollständiger lokaler Public Key darf an den Hop-Routenplaner übergeben werden. Keine Kontaktliste oder private Schlüssel gelangen an den Backend-Observer.
- Passende Go-/Frontend-Regressionen sind eingecheckt; aufgrund der Runner-Blockade **nicht als ausgeführt** freigegeben. Echte BLE-/Funk-/Mehrbroker- und MariaDB-Abnahme bleibt offen.

**Keine historische Behauptung aus früheren Matrixeinträgen als Beweis für die inzwischen korrigierte Architektur verwenden.**

## Nachtrag am 28.12.2026 – lokale RX-Signalstatistik und Empfangsdrilldown

**Anforderungen RX-01, RX-02, RX-07, ROUTE-03, DATA-02/03/06; HopRadar-/liteScope-Funktionsabgleich.** Der vorhandene `LocalRxRadar` verfügte nur über Zeitfenster, Empfangszählung und aggregierten CSV-Export pro letztem Pfad-Hash. Die vorhandene MIT-liteScope-Verteilungsstatistik (`src/litescopeStats.ts`, [Upstream f4ac86b – stats.ts](https://github.com/RikoDEV/litescope/blob/f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9/frontend/src/utils/stats.ts), [Lizenz](https://github.com/RikoDEV/litescope/blob/f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9/LICENSE.md)) bleibt unverändert; eine globale Verteilung kann die gruppenbezogenen Empfangsbelege nicht ersetzen. Kein neuer Fremdcode übernommen. Primärquelle für RX-Werte: [MeshCore MyMesh.cpp, 81dbae59, logRxRaw](https://github.com/meshcore-dev/MeshCore/blob/81dbae592ffad40b4212bc0b37e82b38da08f4bc/examples/companion_radio/MyMesh.cpp): SNR × 4 und RSSI als signed int8. Bestehende `src/privacy.ts`-Validierung wird direkt wiederverwendet.

**Umgesetzt:** `src/localRxLastHashes.ts` (gemeinsame RX-Log-Datengrundlage, Gruppen nach Breite/Hash, eindeutige vollständige lokale Kontaktkennungen, keine Identitätsbehauptung, gültige Messwertanzahl/Min/Max/Mittelwert pro RSSI/SNR, Filter, maximal 50 sichtbare Gruppen und 100 Einzelbelege, Whitelist-JSON/CSV). `src/LocalRxRadar.tsx` stellt Zeitfenster, Hash-/Kontaktsuche, Hashbreite, Zuordnung, Sortierung, Signalstatistik und bewusst ausgewählte Empfangsdetails im schon eingebundenen Paketmonitor zur Verfügung. Die Detailbelege enthalten nur Zeit, öffentlichen Pakettyp/Version, Routing, Hashzahl und gültige RX-Messwerte. Exporte enthalten ausschließlich sichtbare Gruppen bzw. sichtbare Detailbelege; Gruppenexport kann lokale Kontaktnamen enthalten. Der Puffer bleibt auf 1.000 lokale Ereignisse begrenzt. Kein Import-, Demo- oder Trace-Ereignis wird als RX-Log gezählt, kein Upload, keine zusätzliche Funkübertragung und kein Sender-, Funkstrecken-, Online- oder Zustellbeweis.

**Prüfstatus:** Ergänzte Unit- und UI-Rendering-Regressionen in `src/localRxLastHashes.test.ts` und `src/LocalRxRadar.integration.test.tsx`; Browserprüfung für Importtrennung und leere Exporte. Ausführung wird anhand des neuen GitHub-Commits nachgewiesen, nicht aus älteren Läufen abgeleitet. Reale Funkabnahme und gesamter Funktionsparitätsnachweis bleiben offen.

**RX-Prüfnachweis:** Für Quellcommit `145c4b3c96a288f4497d387cac52f782203d8033` ist die [R1-Verifikation](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52345210326) erfolgreich (Frontend-Builds, Vitest, Playwright, Go-Race/Vet/Sicherheit, MariaDB-Backup/Restore, Compose-TLS-Integration). Auch der [Designlauf](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52345210443) ist erfolgreich. Das ersetzt keine reale Funkabnahme.

## Nachtrag am 28.12.2026 – integrierte lokale Schnellsuche

**Bestands-/Originalvergleich:** [liteScope SpotlightSearch.tsx am Commit f4ac86b](https://github.com/RikoDEV/litescope/blob/f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9/frontend/src/components/SpotlightSearch.tsx), [MIT-Lizenz](https://github.com/RikoDEV/litescope/blob/f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9/LICENSE.md). Die Originalansicht bietet Suche mit Kategorien, Tastaturnavigation und direkten Rücksprüngen zu Paketen, Nodes und Kanälen. Die bisherige einheitliche Analyzer-Navigation und getrennte Fachfilter ersetzten die modulübergreifende Suche nicht. Kein MUI-Router und keine zweite App eingeführt; eigener nativer Dialog mit der vorhandenen Layout- und Filterarchitektur. Die Original-Server-/Kanaltextsuche ist ausdrücklich nicht übernommen, weil private Inhalte und zentrale Observerdaten nicht ohne geschützte Berechtigung öffentlich abgefragt werden dürfen.

**Neu:** `src/localSearch.ts` durchsucht vorhandene lokale Kontakte, validierte öffentliche Paketmetadaten und lokale/importierte Testhistorie (keine Freitexte, Rohpakete oder Zugangsdaten). `src/LocalSearch.tsx` bietet eine gemeinsame Suchoberfläche in der Kopfleiste, Strg+K, Kategorien, begrenzte Treffer und Tastaturnavigation. `src/main.tsx` und `src/MonitorPanel.tsx` verknüpfen die Auswahl mit den bestehenden Kontakt-, Paket- und Historienansichten; exakte Trefferkennung bleibt im Arbeitsspeicher, niemals in URL oder Serveranfrage. Die zentrale Admin-Suche bleibt geschützt und fachbezogen. Unit- und Browserregressionen sowie zusätzliche Designaufnahmen hinzugefügt. Ausführung separat am neuen HEAD nachweisen.

**Schnellsuche – Prüfnachweis:** [R1-Verifikation](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52345910858) und [Designlauf](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52345910889) für `2fb1bbbda82bad15a6707c49517ca5e6037139f2` erfolgreich. Die Browserprüfung verbindet importierte Paketmetadaten und lokale Historie mit exakten Trefferansichten und prüft, dass keine Suchdaten an den Server gesendet werden. Externe Abnahmen bleiben offen.

## Nachtrag am 28.12.2026 – ROUTE-07: gezielter Diagnosebericht für die empfangende Zielgruppe

**Upstream-Gegencheck:** [CoreScope Scope-Audit, 660cbbf5](https://github.com/Kpa-clawbot/CoreScope/blob/660cbbf5ff22177dd37b81de227a04f1977655f1/public/scope-audit.js) trennt explizit erklärte Region-/Wildcard-Konfiguration von tatsächlich beobachteten Scope-Funkrahmen; seine eigene Oberfläche erläutert, dass eine echte deklarierte Liste aus einer separaten Repeaterabfrage kommen muss. [Mesh Health Check, 8ac330b8, public/app.js](https://github.com/yellowcooln/meshcore-health-check/blob/8ac330b8206c94d2c5d5d0836939cf30207a283e/public/app.js) nutzt Zielgruppen, einzelne Empfangsbelege, Signal-/Zeitbewertung und Historie. Diese Quellen werden wegen GPL bzw. fehlendem bestätigten Lizenztext nicht kopiert. Der bestehende Analyzer besitzt bereits `backend/observer_health.go` (geschützte Health-Abfrage, Trace-Tag, Fenster, Zielgruppenstatus, Pfadbelege), `src/ObserverHealthChecks.tsx`, lokale Tracevalidierung und anonymisierten Empfangsbericht. Der eigenständige aggregierte gemeinsame Routingdiagnosebericht für ROUTE-07 fehlte bisher.

**Implementiert:** `src/routingHealthDiagnosis.ts` und `src/RoutingHealthDiagnosisPanel.tsx`, eingebunden in die vorhandene geschützte Health-Check-Historie. Ausdrückliche Auswahl eines lokalen Trace-Kandidaten ausschließlich bei passendem Tag, Browser-Sendezeit im Testfenster und lokal nachgewiesener Herkunft. Importierte Tests, falsche/fehlende Identität, unbestätigte Antwort, widersprüchliche oder fehlende Zielstatus und andere Observer erhöhen keine Bestätigung. Der Bericht hält zentrale Beobachtungen und die lokal validierte Trace-Antwort getrennt. Er zeigt Zielbefund, begrenzte Pfadgruppen, mögliche nächste Prüfungen und bei gültigem Trace ausgewählte aggregierte Werte. TXT/JSON enthält keine Observer-ID, Testbezeichnung, Tag, vollständigen Kontaktkey, Hashpfade, private Nutzlast oder Schlüssel. Kein neuer Backend-Endpunkt, keine Schemaänderung; bestehende RBAC-/Observer-Verwaltungsgrenzen unverändert. Ohne tatsächlich freigegebene regionale Standort- oder Repeater-Konfigurationsdaten werden weder geografische Reichweite noch eine deklarierte Fremdkonfiguration behauptet. Die bestehende geschützte Scope-Statistik und ROUTE-05 bleiben erhalten; ein automatisches netzweites Soll-Konfigurationsaudit ist mangels autorisierter deklarierter Listen nicht als vollständig abgedeckt freigegeben.

**Prüfstatus:** gezielte Unit- und Playwright-Regressionen ergänzt. Die technische Ausführung wird anhand des exakten neuen HEAD nachgewiesen. Keine vollständige Referenzparität oder Hardwareabnahme behauptet.

**ROUTE-07 – Prüfnachweis:** Der erste Lauf für `0ad0bceb` scheiterte an der abweichenden TXT-Beschriftung des Empfangs-SNR-Werts. Der korrigierte Quellcommit `6db7026914df8252f9106ce1866a1a0da26fff00` hat die [R1-Verifikation](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52347065644) mit 384 Unit-Tests, 164 Playwright-Prüfungen, Go-Race-/Vet-/Sicherheitsprüfung, MariaDB-Backup/Restore und vier TLS-/Live-Backend-Browserprüfungen erfolgreich abgeschlossen. [Designlauf](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52347065505): 49 echte Test-Screenshots einschließlich gefüllter Schnellsuche und ROUTE-07-Diagnose. Die aktuelle [Restlückenliste](RESTLUECKEN_R1.md) führt insbesondere den zentralen Suchverbund, HMAC-MHC-Zielauswahl und autorisierte netzweite Scope-Deklarationsdaten als noch nicht vollständig integriert. Keine vollständige Produktiv- oder Referenzparitäts-Freigabe.


### REST-03 – MHC-Zielauswahl und unabhängiger Ersatztest (28.12.2026)

Wiederverwendung des bestehenden geschützten `ObserverHealthTargets.tsx`-Katalogs im HMAC-MHC-Formular: Region und Zeitfenster, bis zu zehn ausdrücklich ausgewählte Ziele. Die Auswahl löst ausschließlich eine lokale Formularänderung aus, keinen Teststart oder Funkversand. Für eine laut letztem validierten Bericht laufende Sitzung ohne Empfang kann eine neue unabhängige Testsitzung vorbereitet werden. Die bisherige Sitzung und ihre Belege werden weder überschrieben noch automatisch gestoppt; sie kann weiterhin Empfänge erhalten. Erneute Passwort-/E-Mail-OTP-Bestätigung, Kanalgeheimnis und ausdrückliche Zustimmung sind für die neue Sitzung erforderlich. Der Originalvergleich mit Mesh Health Check (Commit `8ac330b8`, `scheduleSessionRetarget()` → `createSession()`) ist in REST-03 dokumentiert. Kein unlizenzierter Fremdcode, keine neue öffentliche Schnittstelle. Neue Playwright-Prüfung umfasst Auswahl, zwei getrennte Starts mit frischer Bestätigung, unterschiedliche Marker und unveränderte vorherige Sitzung; Ausführung steht aus.


### REST-02 – Geschützte zentrale Schnellsuche (28.12.2026)

Der vorhandene serverseitige Empfangsfilter (MariaDB, gebundene Parameter, Zeitfenster) wird funktional erweitert und für eine kompakte, nur innerhalb des authentifizierten Adminbereichs aufrufbare Schnellsuche wiederverwendet. Paketfingerabdruck, Observer/Region, Node-Pseudonym und signaturgeprüfte ADVERT-Namen sind suchbar; 25 Empfangsbelege pro Seite, exakte Dezimal-IDs und Cursor auch oberhalb der JavaScript-Präzisionsgrenze. Vorhandene Paket-, Node- und Observer-Detailmodule öffnen über eindeutige serverseitige IDs. Unverifizierte ADVERT-Namen, falsche/verwechselbare Kurz-IDs, private Nachrichten und Rohdaten sind ausgeschlossen. Die Suche nutzt die bestehende REST-Schnittstelle mit Admin-Rollenprüfung; eine explizite Anfrage benötigt keine zusätzlichen Zeitreihenaggregate. Bei aktiver Textsuche sind die REST-Treffer maßgeblich; unvollständige Live-Event-Metadaten werden nicht als zusätzliche Treffer eingefügt. Neue MariaDB-, Unit- und Browser-Regressionen hinzugefügt; Ausführung des neuen Stands ausstehend.

REST-03 – **Prüfnachweis**: Commit `a016d30bb6020d29c0a49f08c3022474d1a2ac56`, [R1-Verifikation](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52348842511) mit 384 Unit-, 164 Playwright- und vier TLS-Live-Backend-Tests erfolgreich, [Designlauf](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52348842510) mit 51 PNGs erfolgreich, [Paketbau](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52348842518) mit fünf verifizierten Installationspaketen erfolgreich. Keine vollständige manuelle oder reale Funkabnahme.


### Nachprüfung der zentralen Suche und visueller Feinschliff

Der erste Prüfstand `5e9352600c7bb95daf96044e414426d32642a3c1` ([CI 52350124950](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52350124950)) bestand die Go-/MariaDB-Prüfung sowie 387/387 Unit-Tests; in zwei Browserprüfungen war der neue Paket-Link-Selektor nicht eindeutig (Paket-, Node- und Observer-Aktion enthalten dieselbe Empfangs-ID). Der gesonderte Compose-TLS-Job brach beim ersten Host-Health-GET mit einem Verbindungsreset ab. Korrektur: exakte Testauswahl, streng begrenzte Wiederholungen ausschließlich des idempotenten Health-GET; kein Überspringen der TLS-/Datenbank-/Browserprüfung. Die visuelle Stichprobe der tatsächlich gerenderten MHC-Zielauswahl und des Ersatztests zeigte zu große Formularabstände und ungünstige Wortumbrüche in der Nachweistabelle. Kompakte responsive Formulare, lesbare Tabellenüberschriften, horizontaler Überlauf nur im Tabellencontainer, korrekt ausgerichtete Einwilligungsfelder und eindeutige kompakte Aktionen sind nachgebessert. Die drei neuen Analyseansichten werden jetzt in beiden Bildschirmgrößen sowie hell/dunkel gerendert. Neue technische und visuelle Prüfung ausstehend.


**Visuelle Nachkontrolle:** Eine mobile Dunkelaufnahme zeigte den außerhalb des Viewports positionierten Sprunglink innerhalb der langformatigen Elementaufnahme; zudem brachen Katalogüberschriften Buchstaben um. Der Sprunglink ist ohne Fokus nun explizit transparent und nicht anklickbar, bleibt bei Tastaturfokus sichtbar und aktiviert weiterhin den Hauptinhalt. Der Observer-Zielkatalog erhält eine lesbare Mindesttabellenbreite und scrollt im eigenen Container. Neue Tastatur-/Fokusregression ergänzt. Erneute Design- und Gesamtprüfung erforderlich.


## Aktueller technischer Prüfstand – 28.12.2026

Quellcommit `a144806f2700c4738453034febda84ace24dc8ac`. [R1-Verifikation 52351838815](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52351838815): **387 von 387 Unit-Tests (86 Dateien), 168 von 168 Playwright-Desktop-/Mobiltests, 4 von 4 echte Compose-TLS-Backend-Browserprüfungen**. Go-Race, Vet und govulncheck ohne Befund; npm audit meldet 0 Schwachstellen. Die Compose-Prüfung bestätigte MariaDB-TLS, Migrationen, Grants, Negativfälle und echten REST-/WebSocket-Datenweg. [Designprüfung 52351838797](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52351838797) erfolgreich; 61 reale Chromium-Testaufnahmen in der [Galerie](images/design-20261228/README.md), einschließlich aller vier Desktop-/Mobil-/Hell-/Dunkel-Varianten für MHC-Zielkatalog, MHC-Ersatztest und zentrale Suche. [Paketbau 52351838880](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52351838880): läuft noch; der letzte vollständig gebaute Quellstand `13d507b7b36041134708bcbc7ead285b299eeb44` ist erfolgreich (fünf ZIP-Archive und SHA-256-Prüfsummen; [Vorabpakete](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52350830695/artifacts/18074885512)).

REST-02 und REST-03 sind im beschriebenen freigegebenen Umfang tatsächlich implementiert und technisch geprüft. Der MHC-Ersatztest bleibt eine neue Sitzung mit neuer Bestätigung; der frühere Test und dessen Empfangsbelege werden nicht automatisch gestoppt oder verändert. Die zentrale Suche verknüpft tatsächlich gespeicherte Empfangsbelege, nicht eine frei erfundene Node-/Observer-Liste. Offene Anforderungen, Daten-/Protokollvoraussetzungen und Abnahmegrenzen sind in [RESTLUECKEN_R1.md](RESTLUECKEN_R1.md) einzeln beschrieben. Keine vollständige manuelle visuelle Abnahme, reale Funkhardware-, SMTP-/Produktivlast- oder Zielserverabnahme behauptet; PR #7 bleibt Draft.


## Entwicklungsfortsetzung 29.12.2026 – konkrete Codeintegration

Auf dem bestehenden Draft-PR #7 implementiert und eingecheckt:

| Referenz / Restlücke | Verbundene Implementierung | Verbleibende Voraussetzung |
| --- | --- | --- |
| CoreScope – REST-01 | `ObserverScopeAudit.tsx`, `observerScopeAudit.ts`, geschützter `observer_scope_candidates.go` und vorhandene Einzelbeleg-API; explizite Deklaration, zentrale Kandidatensuche, Zeit-/Suchfilter, eindeutige historische Präfixauflösung und JSON-Bericht | Keine automatisch verifizierte Regions-/Wildcard-Deklarationsquelle, keine vollständige netzweite Erfassung/Weiterleitungsbestätigung |
| CoreScope / Beacon – REST-04 | `ObserverRfFleet.tsx`, `observerRfFleet.ts`; exakt zugeordnete, bestätigte RF-Parameter und tatsächlich gemessene TX-Zeiten, Profilfilter, Detailverknüpfung und JSON | Keine freigegebene automatisierte zentrale RF-/TX-Zählerquelle; keine erfundene Airtime/Messung |
| MHC – REST-05 | `ObserverGeoTargets.tsx`, `observerGeoTargets.ts`, bestehender geschützter Zielkatalog und MHC-Formular; bestätigte temporäre Standortdaten, Luftlinie, Punktkarte und ausdrückliche Zielauswahl | Reale freigegebene Koordinaten und automatisch befüllter zentraler Standortkatalog |
| HopRadar – Karte | `traceReplay.ts`, bestehende `Map.tsx`; gerichteter grüner Impuls, Wiedergabe/Schrittwechsel/Follow-Modus nach neuer tatsächlich korrelierter Antwort, reduzierte Bewegung | Rekonstruiertes Zeitmaß, keine echte Hop-Laufzeit; Hardware- und vollständige Sichtabnahme offen |
| SDK / HOP-15 | Polyline bleibt sicher unsupported (offizielle Firmware/SDK ohne vollständigen Decoder); automatische Funkwiederholung bleibt aufgrund der bindenden Einzeltestregel nicht umgesetzt | Dokumentierte Protokollkodierung bzw. separate Betreiberfreigabe |

Die Codeänderungen sind durch gezielte neue Unit-/Go-/Browser-Regressionen ergänzt. Die bisherigen Vorläufe mit Build, 400 Unit-Tests, Go/MariaDB und Compose-TLS sowie die dokumentierten Browserkorrekturen sind im [Fortsetzungsprotokoll](RESTLUECKEN_R1.md) nachvollziehbar. Vollständige aktuelle Gesamtprüfung und tatsächliche Sichtabnahme werden erst nach erfolgreicher Ausführung als bestanden dokumentiert. Keine Änderung der MIT-Projektlizenz, keine ungenehmigte Fremdcodekopie, keine Aktivierung produktiver Observer oder Funkgeräte.


### 29.12.2026 – gemeinsamer zentraler Analysedatenkatalog

MariaDB-Migration 024 (`observer_evidence_catalog`) ergänzt die drei ausdrücklich vom Betreiber freigegebenen Referenzdatensätze Scope-Deklarationen, RF-/TX-Messintervalle und Observerstandorte. Geschützte HTTPS-API und React-Adminverwaltung mit aktueller Rolle, CSRF, einmaliger Passwort-/E-Mail-Code-Step-up, Rate-Limits, Revisionskontrolle, AES-GCM mit separatem Kontext, atomarem Audit und expliziter zeitlicher Freigabe; Ablauf und Entfernung von Daten berücksichtigt. Die Fachmodule nutzen denselben optionalen Katalog, lokale Eingaben bleiben möglich. Keine automatische Funkaktion, automatische MQTT-Statussammlung, unbestätigte Standorte oder Fremdcodekopie. Der Originalfunktionsvergleich und die tatsächlich noch fehlenden Datenquellen stehen in [RESTLUECKEN_R1.md](RESTLUECKEN_R1.md). Tests im Quellcode ergänzt; die Ergebnisse des neuen Quellstands sind gesondert nachzuweisen. Die zuvor vollständige technische Prüfung auf `56a7bdd8` ([52463078665](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52463078665)) war erfolgreich: 400/400 Units, 174/174 Browser und 4/4 Compose-TLS; Sicherheitsprüfungen erfolgreich.


## 30.12.2026 – CoreScope / liteScope VCR-Unterfunktion

| Anforderung | Tatsächliche Integration | Abnahmegrenze |
| --- | --- | --- |
| Chronologische Paketwiedergabe, Pause-Nachholung, Zeitregler, Geschwindigkeiten | `PacketHistoryReplay.tsx` in `MonitorPanel.tsx` und dem geschützten `Admin.tsx`; bereits geladene lokale bzw. zentrale Empfangsmetadaten, `ObserverLiveStream.tsx` für begrenzte Pause-Nachholung, exakte Beleg-Detailwege; responsive mobile Karten und Desktop-Tabelle | Keine zusätzliche Erfassung, keine Rohpayload-Speicherung, keine unbelegte geografische Animation oder ungekürzte Historie. Kein Fremdcode aus GPL-/AGPL-Originalen. |

[Quellvergleich und Restgrenzen](RESTLUECKEN_R1.md), [Tests](TESTS.md), [Aufnahmen](images/design-20261230-replay/README.md). Die übrigen ursprünglichen Integrations- und Abnahmegrenzen bleiben erhalten.


## 30.12.2026 – weitere Originalabläufe

| Referenz | Tatsächliche Integration | Grenzen |
| --- | --- | --- |
| CoreScope und liteScope – manueller Decoder | `ManualPacketDecoder.tsx` direkt im Paketmonitor; vorhandener MIT-Paketparser und Byteabschnittsadapter; Metadatenexport | Keine Rohdatenübertragung, private Dekodierung oder erfundener Empfang |
| liteScope – Mindestzahl verschiedener Observer | `observer_ingest.go` und `Admin.tsx`: serverseitige vollständige Fingerabdruckzählung vor Cursor, synchroner Serienfilter | ±30 Sekunden, kein ungeprüfter WebSocket-Gesamtwert |
| MHC – Aktivitäts-/geografische Ziele | `ObserverHealthTargets.tsx`, `ObserverGeoTargets.tsx`: ausdrücklich markierte aktive Zielgruppe und Kartenmitte ohne Standortfreigabe | Maximal zehn geladene Ziele, keine automatische Sendung, nur autorisierte Standorte |
| MHC – öffentlicher Scope-Kandidatenabgleich | `observer_mhc_scopes.go`, Migration 025, Authentifizierungs-/Empfangspipeline, geschützte Historie, CSV, case-sensitive Selbstberichte | Nur ausdrücklich freigegebene öffentliche Kandidaten beim authentifizierten eigenen Testpaket; 16-Bit-Kollisionen und historische Lücken getrennt, kein Nachweis globaler Repeaterkonfiguration |

Die vier Abläufe sind im [Gesamttest 52857068046](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52857068046) auf `48adecc2` technisch geprüft; die mobilen MHC-Belegkarten werden anschließend gesondert gerendert. [Restlücken](RESTLUECKEN_R1.md), [Prüfprotokoll](TESTS.md). Die nicht freigegebenen Funktionen und tatsächlichen externen Abnahmen bleiben davon getrennt.


### 30.12.2026 – aktueller gemeinsamer technischer Prüfstand

Die vier vorangegangenen Ergänzungen wurden gemeinsam im Quellcommit `d8adf13009b4c22315d2a3464755fb69c06d7a6b` über den [R1-Gesamttest](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52860274719) geprüft: 431/431 Unit-Tests, 190/190 Playwright-Tests, 4/4 Compose-TLS-Browsertests, Go-Race/Vet/govulncheck, Build, npm-Audit und Backup/Restore von 19 Tabellen (Schema 25) erfolgreich. [Designlauf](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52860274619) mit 139 gerenderten Bildern, darunter [16 gezielt visuell geprüfte Bilder](images/design-20261230-final/README.md) nach Layoutkorrekturen. [Aktuelle Restgrenzen](RESTLUECKEN_R1.md) und [Testprotokoll](TESTS.md) gelten ergänzend; keine vollständige Originalablaufparität, reale Hardwareabnahme oder Betreiberfreigabe behauptet.

[Paketworkflow](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52860274615) und [fünf geprüfte Installationsarchive](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52860274615/artifacts/18286912282) für denselben Quellstand erfolgreich, keine Produktivinstallation.
