# MeshCore Hessen Analyzer

Eine deutschsprachige, selbst hostbare Webanwendung zur Analyse von MeshCore-Funknetzen, zur lokalen Companion-Diagnose und zu aktiven, bewusst ausgelösten Hop-/Trace-Tests. Der Analyzer vereint die Funktionsbereiche der vorhandenen Referenzprojekte in einer gemeinsamen React-Oberfläche mit optionalem Go-/MariaDB-Backend. Die unterschiedlichen XAMPP- und KeyHelp-Pakete sind alternative Installationsvarianten derselben Anwendung.

## Verbindlicher Originalauftrag – Integration sämtlicher Referenzfunktionen

Der ursprüngliche Auftrag verlangt einen einzigen Analyzer, dessen vorhandene Open-Source-Bausteine **vor eigener Neuprogrammierung verglichen** werden. [CoreScope](https://github.com/Kpa-clawbot/CoreScope) ist die zunächst vorgeschlagene Pilotbasis, [liteScope](https://github.com/RikoDEV/litescope) die alternative Go-/React-Basis, [MeshCore Beacon](https://github.com/MeshCore-Beacon/beacon-server) und [Mesh Health Check](https://github.com/yellowcooln/meshcore-health-check) weitere Kandidaten für zentrale Ingest-/Empfangsdiagnose. [HopRadar](https://hopradar.net/) ist das **Funktionsvorbild** für den voll integrierten lokalen Hop-/Trace-/RX-Tester, aber keine als frei kopierbar bestätigte Quellcodebasis. Die offiziellen MeshCore-Bibliotheken `meshcore.js` und `meshcore_py` bleiben Protokollreferenzen.

**Abnahmesperre:** Jede Referenzanwendung ist vollständig auf Einzelfunktionsebene gegen den aktuellen Anwendungscode einschließlich PR #7 und vorhandener Pilotzweige abzugleichen. Für jede Funktion sind Quellpfad, Revision, Lizenz, Zielmodul, Implementierungsstand und ausgeführter Funktionstest nachzuweisen. Alle fehlenden fachlich relevanten Funktionen sind in die gemeinsame Anwendung zu integrieren; keine separaten Dashboards als Ersatz, keine bloßen Links, keine Platzhalter. Lizenzkonforme Wiederverwendung hat Vorrang; bei nicht übernehmbarem Code ist die Funktion eigenständig umzusetzen. Historische MIT-Stände und deren Abhängigkeiten sind ausdrücklich zu berücksichtigen. Keine Fertigmeldung allein aufgrund von Dokumentation, Pilotcode oder vorhandenen Menüeinträgen. Die bestehenden Sicherheitsvorgaben bleiben verbindlich: zentrale deaktivierte Module bleiben standardmäßig aus und sind ausschließlich durch autorisierte Administratoren im Admin-Panel aktivierbar.

## Oberfläche

Helles Design als Standard, optionaler persistenter Dunkelmodus, Original-Logo je Farbschema, einheitliche Icon-Navigation, kompakte Verbindungs- und Statuszeilen, Karten und analytische Arbeitsbereiche sowie responsive Desktop- und Mobilansichten. Die browserlokale Schnellsuche über die Kopfleiste oder Strg+K verbindet Kontakte, öffentliche Paketmetadaten und Testhistorie mit gezielten Trefferansichten. Im geschützten Adminbereich verbindet eine zentrale Schnellsuche die serverseitig paginierten Empfangsbelege, signaturgeprüfte Node-Namen und exakte Paket-, Node- und Observer-Detailansichten.

Die öffentliche Navigation ist in elf kompakte Arbeitsbereiche gegliedert (Übersicht, Funk und Pakete, Routen und Diagnose, System). Alle öffentlichen Bereiche bleiben auch auf Mobilgeräten ohne horizontales Scrollen der Navigation erreichbar. Der Desktop-Kurzstatus ist getrennt von der scrollbaren Navigation. Karten, Tabellen, Filter und technische Messwerte stehen im Mittelpunkt.

| Dashboard – hell | Dashboard – dunkel |
| --- | --- |
| [![Dashboard – hell](docs/images/design-20270102-passkeys/design/dashboard-desktop-light.png)](docs/images/design-20270102-passkeys/design/dashboard-desktop-light.png) | [![Dashboard – dunkel](docs/images/design-20270102-passkeys/design/dashboard-desktop-dark.png)](docs/images/design-20270102-passkeys/design/dashboard-desktop-dark.png) |

| Netzkarte – dunkel | Mobile Navigation – hell |
| --- | --- |
| [![Netzkarte – dunkel](docs/images/design-20270102-passkeys/design/netzkarte-desktop-dark.png)](docs/images/design-20270102-passkeys/design/netzkarte-desktop-dark.png) | [![Mobile Navigation – hell](docs/images/design-20270102-passkeys/design/dashboard-mobile-light.png)](docs/images/design-20270102-passkeys/design/dashboard-mobile-light.png) |

| Hop-Test | RF-Analyse |
| --- | --- |
| [![Hop-Test](docs/images/design-20270102-passkeys/design/hop-test-desktop-light.png)](docs/images/design-20270102-passkeys/design/hop-test-desktop-light.png) | [![RF-Analyse](docs/images/design-20270102-passkeys/design/rf-analyse-desktop-dark.png)](docs/images/design-20270102-passkeys/design/rf-analyse-desktop-dark.png) |

| Paketmonitor (Testdaten) | Paketdecoder (Testdaten) |
| --- | --- |
| [![Paketmonitor (Testdaten)](docs/images/design-20270102-passkeys/monitor-filter-desktop.png)](docs/images/design-20270102-passkeys/monitor-filter-desktop.png) | [![Paketdecoder (Testdaten)](docs/images/design-20270102-passkeys/manual-decoder-desktop-dark.png)](docs/images/design-20270102-passkeys/manual-decoder-desktop-dark.png) |

| Hashmatrix – lokal | Regionen und Routing |
| --- | --- |
| [![Hashmatrix – lokal](docs/images/design-20270102-passkeys/design/hashmatrix-desktop-light.png)](docs/images/design-20270102-passkeys/design/hashmatrix-desktop-light.png) | [![Regionen und Routing](docs/images/design-20270102-passkeys/design/routing-desktop-light.png)](docs/images/design-20270102-passkeys/design/routing-desktop-light.png) |

| Observer-Analyse (Testdaten) | Netz-Explorer (Testdaten) |
| --- | --- |
| [![Observer-Analyse (Testdaten)](docs/images/design-20270102-passkeys/observer-summary-desktop-light.png)](docs/images/design-20270102-passkeys/observer-summary-desktop-light.png) | [![Netz-Explorer (Testdaten)](docs/images/design-20270102-passkeys/observer-network-desktop-dark.png)](docs/images/design-20270102-passkeys/observer-network-desktop-dark.png) |

| Rollierender RF-Status (Testdaten) | Regionsdeklarationen (Testdaten) |
| --- | --- |
| [![Rollierender RF-Status (Testdaten)](docs/images/design-20270102-passkeys/rf-status-desktop.png)](docs/images/design-20270102-passkeys/rf-status-desktop.png) | [![Regionsdeklarationen (Testdaten)](docs/images/design-20270102-passkeys/scope-selbstberichte-desktop-dark.png)](docs/images/design-20270102-passkeys/scope-selbstberichte-desktop-dark.png) |

| MHC-Zielauswahl (Testdaten) | Administration (Testdaten) |
| --- | --- |
| [![MHC-Zielauswahl (Testdaten)](docs/images/design-20270102-passkeys/mhc-geo-zielauswahl-desktop.png)](docs/images/design-20270102-passkeys/mhc-geo-zielauswahl-desktop.png) | [![Administration (Testdaten)](docs/images/design-20270102-passkeys/admin-synthetisch-desktop.png)](docs/images/design-20270102-passkeys/admin-synthetisch-desktop.png) |

| Live-Hop-Wiedergabe – dunkel (Testdaten) | Trace-Parallelvergleich – hell (Testdaten) |
| --- | --- |
| [![Live-Hop-Wiedergabe – dunkel](docs/images/design-20270102-passkeys/trace-replay-desktop-dark.png)](docs/images/design-20270102-passkeys/trace-replay-desktop-dark.png) | [![Trace-Parallelvergleich – hell](docs/images/design-20270102-passkeys/trace-replay-vergleich-desktop-light.png)](docs/images/design-20270102-passkeys/trace-replay-vergleich-desktop-light.png) |

| Rollenbasierte Observer-Karte (Testdaten) | Historische Paketkarte (Testdaten) |
| --- | --- |
| [![Rollenbasierte Observer-Karte](docs/images/design-20270102-passkeys/litescope-observer-map-desktop-dark.png)](docs/images/design-20270102-passkeys/litescope-observer-map-desktop-dark.png) | [![Historische Paketkarte](docs/images/design-20270102-passkeys/historical-packet-geo-desktop-light.png)](docs/images/design-20270102-passkeys/historical-packet-geo-desktop-light.png) |

| VCR-Langzeitaufzeichnung (Testdaten) | Manuelle ADVERT-Analyse (Testdaten) |
| --- | --- |
| [![VCR-Langzeitaufzeichnung](docs/images/design-20270102-passkeys/local-long-vcr-desktop-light.png)](docs/images/design-20270102-passkeys/local-long-vcr-desktop-light.png) | [![Manuelle ADVERT-Analyse](docs/images/design-20270102-passkeys/manual-advert-desktop-dark.png)](docs/images/design-20270102-passkeys/manual-advert-desktop-dark.png) |

| Regionsvergleich – Verkehr (Testdaten) | Regionsvergleich – Signal (Testdaten) |
| --- | --- |
| [![Regionsvergleich – Verkehr](docs/images/design-20270102-passkeys/beacon-region-traffic-desktop-light.png)](docs/images/design-20270102-passkeys/beacon-region-traffic-desktop-light.png) | [![Regionsvergleich – Signal](docs/images/design-20270102-passkeys/beacon-region-signal-desktop-dark.png)](docs/images/design-20270102-passkeys/beacon-region-signal-desktop-dark.png) |
| [![Passkey-Bestätigung (Desktop, dunkel)](docs/images/design-20270102-passkeys/passkey-login-desktop-dark.png)](docs/images/design-20270102-passkeys/passkey-login-desktop-dark.png) | [![Passkey-Verwaltung (Mobil, hell)](docs/images/design-20270102-passkeys/passkey-verwaltung-mobile.png)](docs/images/design-20270102-passkeys/passkey-verwaltung-mobile.png) |

**[Alle 225 aktuellen Chromium-Aufnahmen – Desktop, Tablet, Mobil, Hell und Dunkel](docs/images/design-20270102-passkeys/README.md)**. [Designworkflow 53282114943](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53282114943), UI-Quellcommit `0787fd23b0c98aa3e1578d6786b428946b31f384`, [acht erneut aufgenommene Passkey-Ansichten ohne laufende Animationen](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53282868312). Synthetische Test-Fixtures oder leere Ansichten; keine tatsächlichen Funkmessungen. Die acht neuen Passkey-Aufnahmen und die veränderte Adminübersicht wurden visuell kontrolliert; vollständige manuelle Einzelabnahme der übrigen Aufnahmen bleibt offen.

**Aktuelle technische Prüfung:** [R1-Verifikation 53282114964](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53282114964), Quellcommit `0787fd23b0c98aa3e1578d6786b428946b31f384`: 500/500 Unit-Tests (110 Dateien), 227/227 ausgeführte Playwright-Tests (3 übersprungen), 4/4 Compose-TLS- sowie 6/6 SDK-/HTTPS-Gateway-Tests erfolgreich. TypeScript/Vite, XAMPP-Build, Go-Race, Vet, govulncheck, npm-Audit und MariaDB-Backup/Restore (21 Tabellen, Schema 28) erfolgreich. [CodeQL](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53282114958): 0 Befunde. [Passkey-/WAF-Prüfnachweis](docs/PASSKEYS_WAF_PRUEFNACHWEIS_2027-01-02.md).

**Aktualisierte Observer-VCR-Ansichten:** [Vier Desktop-/Mobilaufnahmen in Hell/Dunkel](docs/images/design-20261231-vcr/README.md), einzeln visuell geprüft. [Vollständiger neuer Designlauf mit 163 gerenderten Bildern](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52957620223/artifacts/18326547071); übrige Bilder dieses Laufs nicht einzeln visuell geprüft.

## Funktionsumfang des integrierten Entwicklungsstands

Die weiterentwickelte Navigation nutzt die tatsächliche Paketversion, vorhandene lokale Zähler und bereits gelesene Companion-Werte mit Zeitstand. Die integrierte Stationskarte bietet explizite Parallelvergleiche bestätigter Trace-Antworten, visuelle Hop-Wiedergabe, anklickbare bzw. tastaturzugängliche Abschnittsdetails und den vorhandenen numerischen SNR-Vergleich. Die obige Galerie dokumentiert den neuen Programmstand mit den beiden Original-Logos und den integrierten Analyseansichten.

### Browserlokaler Analyzer – ohne Registrierung und ohne Backend nutzbar

| Bereich | Funktionen |
| --- | --- |
| Dashboard | Verbindungsstatus, lokale Empfangsaktivität, Trace-Statistik, Systemzustand, Stationskarte und Navigation in die Analysebereiche |
| Mein Node | Bewusst gestartete Verbindung per Web Bluetooth oder USB/Web Serial (nur wenn vom Browser unterstützt); Gerätedaten, Firmware-/Protokollfähigkeiten, Batterie, Funkparameter, Kontakte, Repeater, Geräteuhr und Zeitabweichung; sauberes Trennen und Verbindungsfehlerdiagnose |
| Gerätestatistik | Manuelles Lesen belegter Core-/Radio-/Paketzähler einschließlich Laufzeit, Warteschlangen, Fehler, Noise-Floor, RSSI/SNR und Sende-/Empfangsairtime |
| Repeater-/Nachbaranalyse | Manuell bestätigte Status- und Telemetrieabfragen; offiziell unterstützte Cayenne-LPP-Sensordaten einschließlich vorzeichenkorrekter Last (122) und Helligkeit (101); GetNeighbours-Seiten, Zusammenführung, Suche, Filter, Widersprüche, fehlende Positionen und Präfixkollisionen; CSV/JSON; freiwillige Übernahme ausschließlich eindeutig belegter vollständiger lokaler Repeaterkennungen in die Route |
| Lokaler Hop-Test | Geordnete manuelle Route, Routenvorprüfung, bestätigte Hashbreiten, gespeicherte Routenvorlagen, Kartenansicht, Trace-Anfrage über eigenen Companion, Tag-/Auth-/Pfadkorrelation, echte Hop-/End-SNR soweit geliefert, Laufzeit, Timeout, Abbruch und Fehlerdiagnose |
| Paketmonitor | Browserlokale RX-, Advert-, Trace-, Status-, Kontakt-, Steuer- und Kanal-Datagramm-Ereignisse; öffentliche Header-/Paketstrukturdekodierung, manueller browserlokaler Hex-Paketdecoder mit strukturellem Ergebnis und Metadatenexport; Pause/Fortsetzen, Zeit-, Typ-, Herkunfts- und Suchfilter, Details, bewusst ausgelöster Import und CSV-/JSON-Export der sichtbaren Metadaten; chronologische Paketwiedergabe mit Zeitregler, Pause, Geschwindigkeit und begrenzter Nachholung; ausdrücklich gestartete Langzeitaufzeichnung bis 20.000 Ereignisse bzw. 12 MB, JSON-Archivimport/-export und Wiedergabe |
| RF-Diagnose | RSSI-/SNR-Verteilungen mit getrennter Datenherkunft; lokaler RX-Pfadradar mit Zeitfenstern, letzten öffentlichen Pfad-Hashes, konservativer Kontaktzuordnung/Kollisionen, SNR-/RSSI-Mittelwerten, Min/Max und Stichprobengröße, Hash-/Kontakt-/Breiten-/Zuordnungsfiltern, sortierten Einzelbelegen sowie sichtbarem CSV-/JSON-Export |
| Regionen & Routing | Paket-/Routingtyp, Scope-/Transportcodes, öffentliche Hashbreiten und Pfadfolgen, Kollisionen, belegbare Herkunft; separat erfasster Soll-Ist-Vergleich berechtigt vorliegender Konfiguration mit bewusst ausgewähltem Paket, JSON-Bericht |
| Hashmatrix | MIT-adaptierte liteScope-Hashmatrix für lokale Kontakte; belegte Präfixe, Mehrdeutigkeiten und Detailverknüpfungen, keine Senderverifikation durch Hash allein |
| Karte | Lokale Stations-/Kontaktkoordinaten, bestätigte und unbekannte Datenherkunft, geplante Route und belegte Trace-Hops getrennt; keine erfundene Live-Abdeckung oder Funkstrecke |
| Testhistorie | Browserlokale Tests, Routenvorlagen und Vergleich, technische Diagnoseberichte, CSV/JSON, kontrollierter Reimport, keine automatische Übertragung |
| Lokale Kommunikation | Kanalname/-index ohne Schlüssel, ausdrücklicher Einzelabruf wartender Nachrichten ausschließlich als inhaltsfreie Metadaten; bewusst bestätigter Kanal-/Direkttext mit gemeinsamem 15-s-Sendelimit; Geräteannahme ist keine Zustellung |

### Geschützter zentraler Analyzer – Go, MariaDB, MQTT/TLS

Die geschützte RF-Flottenanalyse kombiniert auf ausdrückliche Auswahl autorisierte Messintervalle mit separat bestätigten Observerstandorten. Geografischer RF-Profilvergleich nach exakter Identität, überlappender Messzeit, Frequenzabstand und Luftlinienradius, mit Quellenangabe und lokalem JSON-Bericht ohne Koordinaten. Keine automatische Funk- oder Standortdatenerhebung und keine Funkreichweitenbehauptung.

Die folgenden zentralen Module stehen nur im dafür berechtigten Adminbereich zur Verfügung. MQTT und Observer sind im Auslieferungszustand deaktiviert; keine öffentliche Observer-Anzeige, kein automatisches Einschalten.

| Bereich | Funktionen |
| --- | --- |
| Ingest | Mehrbroker-MQTT über TLS, zugelassene Quellen, Schema-/Paketvalidierung, dedizierte Brokerkennung, serverseitige Persistenz; QoS-1-Bestätigung erst nach erfolgreicher Speicherung bzw. permanenter Validierungsablehnung; Empfangsbelege bleiben getrennt |
| Live-Pakete | Admin-geschützter WebSocket, begrenztes Nachladen, Paginierung, zentrale Schnellsuche und Filter (einschließlich Mindestzahl verschiedener Observer), Datenherkunft, Paketdetail, Empfangsperspektiven und Verknüpfungen zu Node, Observer, Pfad und Health Check ; zentrale getrennte Empfangs-, Node- und Observer-Verzeichnissuche |
| Nodes und Observer | Signaturgeprüfte ADVERT-Metadaten, pseudonyme Kennungen, Typ/Rolle, Aktivitäts-/Signalzeitreihen, ADVERT-Uhrdrift, Profile, Heatmap, Paket- und Pfadbelege, Beobachtervergleich und Empfangsregionen; rollenbasierte Punktgruppen und Präfixfilter, historische ADVERT-Kandidatenkarte im Paketvergleich mit exakten Belegverknüpfungen |
| Netz-Explorer | Empfangs-Reach an belegten Observern/Regionen, bestätigte Stationspunkte, belegbasierte Pfad-/Nachbarschaftsansichten, Kollisionen/Mehrdeutigkeiten, Hash-/Hop-Analysen, Datensatzgrenzen und sichere Rückverknüpfung zum lokalen Hop-Test |
| Statistik und Scope-Audit | Traffic, RSSI/SNR, Paket-/Routingtypen, Scope, Pfadlänge/Hashbreite, Empfangsvergleich und konservative Wiederholungskandidaten; Routenkatalog, Präfixmatrix, Clock-Diagnose, CSV-Exporte, geschützter Regionsdeklarationsvergleich, rollierende gemeldete TX-Anteile (30–60 Minuten aus aktuellen gültigen Meldungen), RF-Profilvergleich mit autorisiertem Standortbezug ; gerichtete serverseitige Pfadabschnittssuche, Empfangsregionsvergleich und CSV |
| Mesh Health Check | Freiwillig korrelierte lokale Trace-Tags und autorisierte HMAC-verifizierte Testmarker, Testsitzungen, geschützter regionaler Ziel-Observer-Katalog (auch im HMAC-Formular) mit expliziter Aktivitätsmarkierung und lokaler geografischer Auswahl über Kartenmitte oder Browserstandort, unabhängiger Ersatztest mit neuer Sicherheitsbestätigung und unverändertem bisherigen Empfangsnachweis, Regionen, Empfangsbelege, Zeit-/Signal-/Pfadvergleich, Historie, CSV/HTML-Berichte; integrierte Routingdiagnose für fehlende Zielgruppenbelege mit optional freiwillig zugeordnetem lokalem Trace, aggregiertem TXT-/JSON-Bericht und gezielten Prüfhinweisen; fehlende Beobachtung ist kein Zustell- oder Fehlerbeweis |
| Administration | Passwort und E-Mail-Einmalcode, Rollen/Prüferrolle, Session-/CSRF-/Rate-Limit-Schutz, Einladungen und Konten, Sitzungswiderruf, Recovery, Audit, Step-up für sensible Aktionen, Betriebskennzahlen, sichere Backupprüfung und -Download |
| MQTT-/Observer-Konfiguration | Ausdrücklicher Admin-Step-up für jede Änderung, bis zu vier TLS-Broker, Allowlist, Topic-Filter, Aufbewahrung, verschlüsselte Zugangsdaten (AES-256-GCM), Zertifikatsprüfung; keine Geheimnisse in Browserantwort/Logs |
| Raspberry-Pi-Gateway (isolierter Entwicklungsstand) | Separater Python-SDK-Empfangsprozess, admin- und Step-up-geschützte Freigabe/Widerruf, kurzlebige exklusive HTTPS-Sitzung, eigenständige Quellenkennung und gemeinsame Ingest-Fixture mit MariaDB. Standardmäßig deaktiviert; ausdrücklich bestätigter HTTPS-Nur-Gateway-Modus ohne MQTT-Broker, separate Gateway-Freigabe erforderlich. Reale Hardware-Inbetriebnahme nicht durchgeführt. [Gateway-Handbuch](gateway/README.md) |
| Server und Betrieb | Go REST/WebSocket, MariaDB/MySQL mit Migrationen 001–025, eigenständige Health-API, Offline-Sicherung und isolierter Test-Restore, Deployment für KeyHelp/Apache und XAMPP, statischer lokaler Modus ohne Backend |

**Wichtig:** Die Auflistung beschreibt den implementierten Entwicklungsumfang, nicht einen Nachweis, dass jede Unterfunktion jedes Upstream-Projekts bereits gleichwertig abgenommen wurde. Fehlende, teilweise umgesetzte und ausgeschlossene Anforderungen sind im verbindlichen [Pflichtenheft](docs/Pflichtenheft.md), [Vollinventar](docs/UPSTREAM_VOLLINVENTAR_2026-10-30.md), [Integrationsmatrix](docs/VERBINDLICHE_INTEGRATIONSMATRIX_2026-10-29.md) und **[konkreten Restlücken](docs/RESTLUECKEN_R1.md)** sowie [Folgeauftrag zur Funktionsparität](docs/CODEX_FUNKTIONSPARITAET_GESAMTPRUEFUNG_2026-10-31.md) nachvollziehbar zu führen.

## Originalauftrag und Wiederverwendung

| Referenz | Funktion und Entscheidung |
| --- | --- |
| [CoreScope](https://github.com/Kpa-clawbot/CoreScope) | Zuerst geprüfte Pilotbasis: Ingest, RF, Scope-Audit, Node-Reach, Nachbarn/Netzgraph und Flottenanalyse. Aktuell GPL-3.0; historischer MIT-Stand 592061ec: öffentliche Header-/Pfadfunktionen in die geschützte MQTT-Verarbeitung integriert; separat autorisierbare Statusaufnahme für RF-Profile und kumulative Sendezeitzähler; kein Import aus späteren GPL-Ständen; öffentliche Original-Testvektoren in beiden Decoderpfaden. |
| [liteScope](https://github.com/RikoDEV/litescope) | Go-/React-Alternative: Paketstruktur, Hashmatrix, RF-Verteilungen, Such-/Filter-/Detailansichten und Exporte. Dokumentierte MIT-Adaptionen mit Lizenzhinweisen, einschließlich verzweigtem Hashpfadgraphen im geschützten Paketvergleich. |
| [MeshCore Beacon](https://github.com/MeshCore-Beacon/beacon-server) / [Web](https://github.com/MeshCore-Beacon/beacon-web) | Zentrale Mehrbroker-, Traffic-, Pfad-, Scope-, Signal-, Observer- und Clock-Auswertungen; AGPL-3.0, unabhängige fachliche Umsetzung mit geschützt und getrennt autorisierter MQTT-Statusaufnahme sowie exakter Standortzuordnung aus signierten ADVERTs zu freigegebenen vollständigen Observer-Public-Keys sowie belegbasiertem geografischem Empfangsdistanzvergleich mit Filter und Export. |
| [Mesh Health Check](https://github.com/yellowcooln/meshcore-health-check) | Empfangs-/Testsitzungen, Zielobserver, Korrelation, Historie und Berichte. Historischer MIT-Stand v1.4.2: Standortverfeinerung integriert; übrige Funktionsintegration eigenständig, kein Import aus späteren GPL-Ständen. |
| [meshcore.js](https://github.com/meshcore-dev/meshcore.js) und [meshcore_py](https://github.com/meshcore-dev/meshcore_py) | Offizielle Protokollreferenzen für BLE/USB, Companion-Befehle, Trace, Header, ADVERT, Kontakt- und Empfangsdiagnose; dokumentierte MIT-Quellübernahmen, zusätzliche Paritätstests mit dem tatsächlichen Python-SDK. |
| [HopRadar](https://hopradar.net/) | Funktionsreferenz für lokalen Node-/Hop-/Trace-/RX-Test; kein zur Kopie freigegebener Quellcode. |
| HessenMesh Analyzer | Zusätzliche Funktionsreferenz gemäß Betreiberauftrag, keine bestätigte Quellcodefreigabe. Vollständige Live-Inspektion und Deltaabgleich noch offen. |

Vor eigener Entwicklung sind vorhandene Analyzer-Module, Originalquelle, Quellcommit, Lizenz und Funktionsdelta zu vergleichen. [Originalauftrag](docs/QUELLPROJEKTE_ORIGINALAUFTRAG_2026-10-25.md) · [Quellprojektvergleich](docs/QUELLPROJEKTE_VOLLABGLEICH_2026-10-28.md) · [Drittcodehinweise](THIRD_PARTY_NOTICES.md).

## Installation und Downloads

**Aktuelle geprüfte Vorabpakete (02.01.2027):** Quellcommit `4d868e792fbbf2bdb054271b45fe99de0f602b3c`. [Paketworkflow 53277592385](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53277592385): fünf ZIP-Archive (Linux-/Windows-Backend, KeyHelp-Frontend sowie XAMPP-Standard und bestehender XAMPP-Ordner) erstellt und alle fünf SHA-256-Prüfsummen erfolgreich verifiziert. [Installationspakete herunterladen](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53277592385/artifacts/18457368495) (befristet bis 16.01.2027, 10:29 Uhr MEZ). Kein Produktivdeployment.

Der zuletzt vollständig durch das Release-Gate geprüfte [dauerhafte R1-Pre-Release](https://github.com/theonix77/meshcore-hessen_analizer/releases/tag/r1-rc-20261228-routingvergleich-sicherheitsupdate) basiert auf `2354bec355bf74df09fd7c7d4244c70d37339428`. Er enthält fünf ZIP-Installationsvarianten, SHA256SUMS.txt und BITTE-LESEN.txt. Er ist **nicht** das Installationspaket der späteren Design-Commits.

- XAMPP-Frontend (Standardordner bzw. vorhandener Ordner mit Leerzeichen)
- KeyHelp-Frontend für die separate HTTPS-Subdomain
- Backend für Linux-amd64 oder Windows-amd64; separate MariaDB erforderlich
- [Installation und Paketprüfung](docs/RELEASE_RC_2026-12-28.md) · [Downloads](docs/DOWNLOADS_R1.md) · [XAMPP](deploy/xampp/README.md) · [KeyHelp](deploy/keyhelp/README.md)

Das Frontend lässt sich auch rein statisch mit lokalem Node-/Hop-Tester nutzen. Zentrale Funktionen benötigen laufendes Go-Backend und MariaDB. Docker ist keine Pflicht für den produktiven KeyHelp-Betrieb. Keine produktiven Server-, Datenbank-, Domain- oder Portänderungen sind Bestandteil dieses Entwicklungsstands.

### Entwicklung

Node 24 und die in `backend/go.mod` festgelegte Go-Toolchain verwenden. Frontend:

```sh
npm ci
npm test
npm run build
npm run dev
```

Backend in einer isolierten Testumgebung mit separater MariaDB gemäß [Konfigurationsvorlage](backend/.env.example):

```sh
cd backend
go mod verify
go test ./...
go run . -listen 127.0.0.1:8081 -origin http://localhost:5173
```

Für den XAMPP-Standardordner: `npm run build -- --mode xampp`. Nur den erzeugten Frontend-Build ins Webroot legen; Backend, Konfiguration, Datenbank, Schlüssel und Backups bleiben außerhalb aller Webroots. Das lokale BLE-/USB-API benötigt einen unterstützten Browser und einen sicheren Kontext (HTTPS bzw. geeigneter localhost).

## Prüfstand und ausdrücklich offene Abnahmen

- Erfolgreiches [vollständiges Release-Gate](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52286816578), Quellcommit `2354bec3`: vollständige Releaseprüfung inkl. Datenbank, TLS, Browser, Sicherheitsprüfungen und Paketbau.
- Erfolgreiche [R1-Verifikation](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52351838815) und [Designprüfung](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52351838797) für den damaligen geprüften Programmstand `a144806f2700c4738453034febda84ace24dc8ac`: **387/387 Unit-Tests, 168/168 Playwright-Prüfungen, 4 TLS-/Browser-Integrationstests**, Go-Race/Vet/govulncheck, MariaDB-Backup/Restore; npm- und Go-Sicherheitsprüfung ohne Befund. Der Designlauf erzeugte 61 Screenshots. [Paketbau des neuen Stands](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52351838880) läuft noch; der letzte vollständig gebaute Quellstand `13d507b7b36041134708bcbc7ead285b299eeb44` ist erfolgreich (fünf ZIP-Archive und SHA-256-Prüfsummen; [Vorabpakete](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52350830695/artifacts/18074885512)). Ein neuer dauerhafter Release wurde nicht veröffentlicht. Der korrigierte REST-02-Code, der visuelle Feinschliff und die Tastatur-Sprunglink-Regressionsprüfung sind technisch geprüft.
- Offen bleiben funktionsgenaue vollständige Soll-Ist-Parität, manuelle visuelle Gesamtabnahme, reale BLE-/USB-/Funkhardware, echte SMTP-Zustellung, produktive Mehrbroker-/Observerlast und KeyHelp-/XAMPP-Zielsystemabnahme. Der produktive Raspberry Pi mit Hessen-TestBot bleibt ausdrücklich unangetastet.
- Keine vollständige Produktivfreigabe. [Draft-PR #7](https://github.com/theonix77/meshcore-hessen_analizer/pull/7) bleibt geöffnet und ungemergt.

## Dokumentation und Sicherheit

[Pflichtenheft](docs/Pflichtenheft.md) · [Masterauftrag](docs/CODEX_MASTER_AUFTRAG.md) · [Entwicklungsfreigabe](docs/UMSETZUNGSFREIGABE.md) · [Betreiberentscheidungen](docs/VERBINDLICHE_BETREIBERVORGABEN_2026-10-27.md) · [Architektur](docs/ARCHITEKTUR.md) · [API](docs/API.md) · [Sicherheitsfreigabe](docs/SICHERHEIT_ADMIN_R1.md) · [MariaDB](docs/DATENBANK_MARIADB_R1.md) · [Tests](docs/TESTS.md) · [Abnahme](docs/ABNAHME_R1.md) · [Sicherheitshinweise](SECURITY.md) · [Lizenz](LICENSE).

Der Analyzer speichert keine privaten Nachrichten oder Schlüssel aus dem lokalen Companion zentral. Ausbleibende Antworten, Präfixe und Beobachtungen werden nicht als eindeutige Zustellung, Funkstrecke, Online-Status oder Fehlerursache ausgegeben. Die vorhandene externe Funknetzplanung wird nicht nachgebaut. MQTT/Observer müssen bewusst im geschützten und erneut bestätigten Adminbereich freigeschaltet werden.


### Geografische MHC-Zielauswahl

Im geschützten Observer-Zielkatalog kann ein berechtigter Administrator einen zuvor geprüften JSON-Standortkatalog temporär lokal einfügen. Nach Eingabe eines Bezugsorts und Umkreises zeigt die Anwendung ausschließlich exakt bekannte Observer mit bestätigter Koordinate nach Luftlinienentfernung sowie eine datensparsame Punktkarte. Die Auswahl von bis zu zehn Kandidaten erfordert einen Klick; der bestehende MHC-Teststart bleibt separat freigabepflichtig. Keine Standortübertragung, Funkreichweitenschätzung oder öffentliche Observerkarte. Siehe [Restlücken und Prüfstatus](docs/RESTLUECKEN_R1.md).


### RF- und Airtime-Flottenvergleich

Die geschützte Observer-Netzwerkanalyse vergleicht ausdrücklich autorisierte, lokal eingefügte RF-Messberichte mit realen Observer-Kennungen. Frequenz, Bandbreite, SF und CR lassen sich nach Profil filtern; nur aus einer gemeldeten tatsächlichen TX-Zeit und ihrer Messintervalllänge wird ein TX-Zeitanteil berechnet. Unbekannte Werte bleiben unbekannt. Die gefilterte Auswertung ist lokal als JSON exportierbar. Ein automatischer Radio-/TX-Zählerdatenweg setzt weiterhin eine verlässliche freigegebene Datenquelle voraus.


### Repeater-Scope-Audit

Die zentrale geschützte Netzwerkanalyse bietet einen Soll-Ist-Abgleich für ausdrücklich autorisierte Repeater-Deklarationen und ausgewählte gespeicherte Paketbelege mit eindeutiger Präfixzuordnung. Eine leere Belegliste startet jetzt eine begrenzte serverseitige Suche nach passenden Flood-Pfadkandidaten; die vorhandene historische Einzelbelegprüfung verwirft nicht eindeutige Kandidaten. Vergleichsfenster, Prüfhinweise für abweichende/fehlende Transportcodes und Wildcard, Suchfilter, Detailbelege und JSON-Export ergänzen die bisherige aggregierte Scope-Statistik. Die Analyse behauptet keine verifizierte Weiterleitung oder automatisch ausgelesene Konfiguration. Weitere Voraussetzungen und aktueller Prüfstand: [Restlücken](docs/RESTLUECKEN_R1.md).


### Gerichtete Trace-Wiedergabe

Die vorhandene Stationskarte kann eine bestätigte lokale Trace-Antwort mit einem gerichteten grünen Impuls je darstellbarem Abschnitt rekonstruieren. Pausieren, Schrittwechsel, visuelle Geschwindigkeit und automatisches Folgen neuer gültiger Antworten stehen zur Verfügung. Reduzierte Bewegung wird berücksichtigt. Keine animierte Weiterleitung ohne echte passende Antwort, keine simulierte Funklaufzeit und keine überbrückten unbekannten Standorte. Die älteren Screenshots im README dokumentieren den jeweiligen früheren Stand; die aktuellen neuen Ansichten werden über die Browserregressionen gerendert.


### Historische Paketwiedergabe

Im **Paketmonitor** können die bereits gefilterten und geladenen Empfangs- und Importmetadaten als eingefrorene Momentaufnahme übernommen werden. Start/Pause, Zeitregler, Anfang, Schrittwechsel und sechs Wiedergabetempi (0,25×, 0,5×, 1×, 2×, 4×, 8×) verwenden die tatsächlich aufgezeichneten Zeitabstände bis zur Millisekunde. Gleichzeitige Empfänge werden zusammen angezeigt. Die Herkunft und Zeitbasis bleiben kenntlich; Paketdetails werden nur geöffnet, wenn der exakte lokale Eintrag weiterhin im aktuellen Filter/Puffer vorhanden ist.

Administratoren finden dieselbe Wiedergabe in **MQTT & Observer → Interne Empfangsauswertung**; sie können aus der Wiedergabe direkt den exakten geschützten Empfangsbeleg öffnen. Während einer ausdrücklich aktivierten Anzeigepause können neu im lokalen Puffer beziehungsweise passende, bereits im geschützten WebSocket gelieferte Empfangsmetadaten getrennt übernommen und nach der Fortsetzung wiedergegeben werden. Der zentrale Pausenpuffer ist browserlokal, dedupliziert über exakte Empfangs-IDs, auf 1.000 begrenzt und wird bei Filter-/Ansichts-/Sitzungswechsel geleert. Bei Pufferüberlauf oder Verbindungslücken besteht kein Vollständigkeitsnachweis. Beide Momentaufnahmen sind auf maximal 1.000 Ereignisse begrenzt und bleiben bei späteren Liveereignissen unverändert. Im geschützten Observer-Bereich wird die Wiedergabe bei Filter- oder Ansichtswechsel geleert. Dort können Administratoren zusätzlich die gefilterte Serverhistorie direkt abrufen: bis zu fünf Seiten mit je 200 gespeicherten Empfangsbelegen, unter Beibehaltung der exakten dezimalen Empfangs-IDs. Ein laufender Abruf kann abgebrochen werden; die Abrufgrenze und ausgelassene ungültige Zeitangaben werden ausgewiesen. Dies ist kein unbegrenztes Archiv und keine Garantie dafür, dass sämtliche Funkereignisse erfasst wurden. Keine zusätzliche Datenerhebung, keine Funkübertragung, kein Rohpayload, keine simulierte Funklaufzeit. Die vorhandenen JSON-/CSV-Filterexporte und der Aufzeichnungsimport bleiben erhalten; auf Mobilgeräten werden Empfangsbelege als lesbare Karten statt zusammengedrückter Tabellenspalten dargestellt.

| Lokale Wiedergabe – hell | Geschützte Observer-Wiedergabe – dunkel |
| --- | --- |
| [![Lokale Paketwiedergabe](docs/images/design-20261230-replay/packet-history-replay-desktop-light.png)](docs/images/design-20261230-replay/packet-history-replay-desktop-light.png) | [![Observer-Wiedergabe](docs/images/design-20261231-vcr/observer-history-replay-desktop-dark.png)](docs/images/design-20261231-vcr/observer-history-replay-desktop-dark.png) |

| Mobile Paketwiedergabe – dunkel | Mobile Observer-Wiedergabe – hell |
| --- | --- |
| [![Mobile Paketwiedergabe](docs/images/design-20261230-replay/packet-history-replay-mobile-dark.png)](docs/images/design-20261230-replay/packet-history-replay-mobile-dark.png) | [![Mobile Observer-Wiedergabe](docs/images/design-20261231-vcr/observer-history-replay-mobile-light.png)](docs/images/design-20261231-vcr/observer-history-replay-mobile-light.png) |

[Alle neun neu gerenderten und visuell geprüften Aufnahmen](docs/images/design-20261230-replay/README.md) (synthetische Testdaten, keine tatsächlichen Funkmessungen). Der [Designworkflow](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52821841629) hat insgesamt 127 Chromium-Aufnahmen erzeugt.

### Zentraler freigegebener Analysedatenkatalog

Unter **MQTT & Observer → Interne Empfangsauswertung → Freigegebene Analysedaten** können Administratoren autorisierte Scope-Deklarationen, gemessene RF-/TX-Intervalle und verifizierte Observerstandorte zentral verwalten. Die Speicherung erfordert HTTPS, explizite Berechtigung, Passwort und erneuten E-Mail-Einmalcode; sie erfolgt verschlüsselt in MariaDB und zeitlich begrenzt. Die Fachansichten laden diese Kataloge auf ausdrücklichen Klick und behalten ihre lokalen Importwege. Ausschließlich konfigurierte Observer beziehungsweise signaturverifizierte Repeater sind zulässig; keine automatische Funkaktion, keine Übermittlung lokaler Node-Daten, keine automatische Standort- oder RF-Erhebung. Reale Daten sind durch den Betreiber freizugeben. [Prüfstand und verbleibende Grenzen](docs/RESTLUECKEN_R1.md).


### Technischer Prüfstand – 29.12.2026

[Gesamttest](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52465055175) für `5617b3f5`: 402/402 Unit-Tests, 176/176 Browserprüfungen und 4/4 TLS-Browserintegrationstests bestanden; Go/MariaDB, Backup/Restore und Sicherheitsprüfungen erfolgreich. [61 neu gerenderte Aufnahmen mit synthetischen Testdaten](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52465055176). Die älteren README-Aufnahmen bleiben datiert; reale Hardware, produktive Installation und vollständige manuelle Sichtprüfung sind nicht abgenommen. [Dokumentierter Prüfstand](docs/TESTS.md).

Der [Vorabpaket-Lauf 52465055167](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52465055167) für `5617b3f5` ist ebenfalls erfolgreich. Fünf ZIP-Archive für Linux-/Windows-Backend, KeyHelp-Frontend sowie XAMPP-Standard und bestehenden XAMPP-Ordner; alle fünf SHA-256-Prüfsummen erfolgreich verifiziert. [Installationspakete](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52465055167/artifacts/18121466699) (GitHub-Artefakt, befristet verfügbar). Kein Produktionsdeployment.

**Separat autorisierbare Statusdaten:** Der geschützte MQTT-Filter unterstützt optionale, per Semikolon getrennte Status- und Nachbarschaftsfilter. Funkprofile/Zähler und deklarierte Scope-Namen werden aus den passenden Quellen getrennt und verschlüsselt gespeichert; keine unbekannten Scope-Namen als Funkcodes, keine fremden Nachbaridentitäten oder Rohpayloads. Die Aufnahme bleibt ohne ausdrückliche Konfiguration deaktiviert.


### Paketabhängige Regionsnamen im autorisierten MHC-Test

Optional können vor dem geschützten MHC-Test bis zu 64 ausdrücklich freigegebene öffentliche MeshCore-Regionsnamen angegeben werden. Erst nach gültiger Testkanal-Authentifizierung und exaktem Testmarker wird der erste Transportcode anhand des vollständigen unveränderten Funkpayloads verglichen. Groß-/Kleinschreibung bleibt erhalten. Eindeutige Namenskandidaten im angegebenen Katalog, Kollisionen, unbekannte, nicht aktivierte und nicht erfasste Zustände werden getrennt angezeigt. Die nach Observer gruppierten Empfangsbelege und der CSV-Export enthalten keine Rohpakete, Regions-/Kanalschlüssel oder privaten Nachrichtentexte. Eine 16-Bit-Übereinstimmung ist keine Identitäts- oder Weiterleitungsbestätigung. Keine Änderung der einmaligen Funkfreigabe. Datenbank-Migration 025 ist im Backend enthalten.

### Interne TRACE-Belege

Die geschützte TRACE-Detailansicht trennt den vollständigen angeforderten Zielpfad, die tatsächlich im Paket übertragenen vorzeichenbehafteten Viertel-dB-Hop-SNR-Werte und das separat gemessene RSSI/SNR des empfangenden Observers. Ältere Belege ohne gespeicherte Hop-SNR werden ausdrücklich gekennzeichnet. Die allgemeine Routensuche und Netzgraphen verwenden keine TRACE-Zielpfade als Beleg bereits durchlaufener Strecken.

[Aktuelle Chromium-Aufnahmen der erweiterten Verzeichnissuche, MHC-Gebietsauswahl, gerichteten Pfadsuche, Historienzeitfenster und Gateway-Verwaltung](docs/images/design-20261231-integration/README.md) – verifizierter Vorläuferstand `092d04a9` (synthetische Daten).

**Kartenbedienung (liteScope-Funktionsvergleich):** Die geschützte Karte öffentlicher signierter ADVERT-Standorte bietet Rollenfarben, zoomabhängige Punktgruppen mit tatsächlichen Mitgliedern, Filter für Rollen und belegte Präfixbreiten, Präfixsuche und den direkten Sprung vom Knotendetail zur Karte. Standortsignaturen beweisen keine aktuelle Funkerreichbarkeit. Externe Kacheln bleiben freiwillig; Der neue Stand wurde im verlinkten Gesamtprüflauf erfolgreich verifiziert.

**Historische Paketkarte:** Im geschützten Empfangsvergleich lassen sich vor dem jeweiligen Paketempfang gespeicherte signierte ADVERT-Standorte eindeutiger Präfixkandidaten separat öffnen. Zeit, Hashposition und ADVERT-Empfangs-ID bleiben nachvollziehbar und exportierbar; keine aus Hashes abgeleitete Funkstrecke oder späterer Standort.

**Lokale VCR-Langzeitaufzeichnung:** Bewusst gestartete Aufzeichnung neuer Companion-Metadaten über bis zu 20.000 Ereignisse bzw. 12 MB, getrennt vom 1.000er-Monitorpuffer, auch beim Wechsel der Ansicht. Export/Import im separaten JSON-Langzeitformat und vollständige chronologische Wiedergabe innerhalb der ausgewiesenen Grenze. Kein unbemerkter Export, keine Rohdaten, keine automatische Funkaktion; vor erneutem Laden des Browser-Tabs sichern.

## Administration und Sicherheits-Härtung

[Vorheriger Abnahme- und Sicherheitsnachweis (vor Passkey-Erweiterung)](docs/SICHERHEIT_2027-01-02_NACHWEIS.md): 498 Unit-Tests, 225 Browserprüfungen, vier TLS-Browsertests, sechs SDK-Gateway-Tests, CodeQL ohne Befund, Gitleaks-Inventur, MariaDB-Erstanlage und Backup/Restore bestanden.

Kein öffentlich sichtbarer Admin-Menüpunkt und keine Standard-Zugangsdaten. Die Erstanlage erfolgt einmalig über das Backend, anschließend sind weitere Konten ausschließlich über die geschützte Einladung möglich. [Vollständige Einrichtung und Betriebscheckliste](docs/ADMIN_ERSTANLAGE_UND_HAERTUNG.md). Die aktuelle Galerie zeigt die Navigation ohne Admin-Link; ältere Galerien bleiben als Entwicklungsnachweis erhalten. Passkeys können nach der Erstanlage im geschützten Adminbereich registriert werden. Für registrierte Konten sind sie bei jeder weiteren Anmeldung zusätzlich zu Passwort und E-Mail-Code verbindlich. [Passkey-Einrichtung, Offline-Wiederherstellung und WAF-/Edge-Muster](docs/PASSKEYS_UND_WAF.md). Contabo stellt laut [offizieller Anbieter-Dokumentation](https://help.contabo.com/de/support/solutions/articles/103000269957-verf%C3%BCgt-mein-server-%C3%BCber-einen-ddos-schutz-) den vorgelagerten DDoS-Grundschutz für alle Server und Webspace-Pakete automatisch und kostenfrei bereit (geprüft am 02.01.2027). Das bestätigt die allgemeine Anbieterleistung, nicht die individuelle Betriebsabnahme oder eine Garantie gegen sämtliche Angriffe. Ein zusätzlicher HTTP-Edge-Dienst ist davon zu unterscheiden. Die produktive WAF-/Origin-Konfiguration auf KeyHelp und die Prüfung der konkreten Analyzer-Installation bleiben offen.
