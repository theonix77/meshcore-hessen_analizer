## Verbindlicher Originalauftrag – Integration sämtlicher Referenzfunktionen

Der ursprüngliche Auftrag verlangt einen einzigen Analyzer, dessen vorhandene Open-Source-Bausteine **vor eigener Neuprogrammierung verglichen** werden. [CoreScope](https://github.com/Kpa-clawbot/CoreScope) ist die zunächst vorgeschlagene Pilotbasis, [liteScope](https://github.com/RikoDEV/litescope) die alternative Go-/React-Basis, [MeshCore Beacon](https://github.com/MeshCore-Beacon/beacon-server) und [Mesh Health Check](https://github.com/yellowcooln/meshcore-health-check) weitere Kandidaten für zentrale Ingest-/Empfangsdiagnose. [HopRadar](https://hopradar.net/) ist das **Funktionsvorbild** für den voll integrierten lokalen Hop-/Trace-/RX-Tester, aber keine als frei kopierbar bestätigte Quellcodebasis. Die offiziellen MeshCore-Bibliotheken `meshcore.js` und `meshcore_py` bleiben Protokollreferenzen.

**Abnahmesperre:** Jede Referenzanwendung ist vollständig auf Einzelfunktionsebene gegen den aktuellen Anwendungscode einschließlich PR #7 und vorhandener Pilotzweige abzugleichen. Für jede Funktion sind Quellpfad, Revision, Lizenz, Zielmodul, Implementierungsstand und ausgeführter Funktionstest nachzuweisen. Alle fehlenden fachlich relevanten Funktionen sind in die gemeinsame Anwendung zu integrieren; keine separaten Dashboards als Ersatz, keine bloßen Links, keine Platzhalter. Lizenzkonforme Wiederverwendung hat Vorrang; bei nicht übernehmbarem Code ist die Funktion eigenständig umzusetzen. Historische MIT-Stände und deren Abhängigkeiten sind ausdrücklich zu berücksichtigen. Keine Fertigmeldung allein aufgrund von Dokumentation, Pilotcode oder vorhandenen Menüeinträgen. Die bestehenden Sicherheitsvorgaben bleiben verbindlich: zentrale deaktivierte Module bleiben standardmäßig aus und sind ausschließlich durch autorisierte Administratoren im Admin-Panel aktivierbar.

# Verbindliche Betreiberentscheidung vom 28.12.2026 – vollständige Implementierung, Aktivierung ausschließlich im Admin-Panel

Diese aktuelle Entscheidung hat Vorrang vor allen widersprechenden älteren R1/R2-Regeln, insbesondere Platzhalterpflicht, Implementierungsverbot, Verschiebung auf R2 und SSH-exklusiver Aktivierung. Alle übrigen Anforderungen und Sicherheitsgrenzen bleiben erhalten.

- Alle Funktionen des Pflichtenhefts und der Quellprojekt-Referenzen vollständig integrieren, einschließlich Observer, MQTT, zentralem RX/Ingest, Health Check, zentraler Netz-/Routinganalyse und Pi-Gateway. Keine Platzhalter als Fertigstellung.
- Bisher deaktivierte Module bleiben standardmäßig und bei diesem Entwicklungsauftrag deaktiviert. Ausschließlich ein vollständig authentifizierter, berechtigter Administrator darf sie im Admin-Panel ausdrücklich aktivieren oder deaktivieren. Keine Aktivierung durch Installation, Migration, Neustart, Umgebungsvariable, SSH-Schalter oder öffentliche API. Persistente serverseitige Zustände in MariaDB, bei Fehlern sicher deaktiviert; bestehende deaktivierte Installationen nicht umschalten.
- Admin-Panel: Konfiguration, Status, Voraussetzungen, Verbindungsprüfung, explizite Aktivierung/Deaktivierung, verständliche Fehler und Auditprotokoll. Geheimnisse geschützt speichern und niemals öffentlich ausgeben. Serverseitige Autorisierung, CSRF-Schutz, bestehende Passwort/E-Mail-Code-Sicherheit und Rate-Limits erhalten. Abhängigkeiten prüfen; keine implizite Aktivierung anderer Module.
- Im deaktivierten Zustand keine Listener, Subscriber, Gateway-Verbindungen, Ingest, Datensammlung oder öffentlichen Modulhinweise/-menüs; geschützte Ingest-Endpunkte müssen Zugriffe ablehnen. Beim Abschalten laufende Verarbeitung kontrolliert stoppen. Lokale Companion-Funktionen bleiben unabhängig und ohne Anmeldung nutzbar. Keine automatische Übertragung privater Daten.
- Produktiv-Pi, Testbot, seriellen Anschluss und KeyHelp-Server nicht verändern. Gateway vollständig in isolierter Testumgebung implementieren; reale Anbindung erst nach gesonderter Betriebsfreigabe und Prüfung des Bot-Zugriffsmodells. Keine öffentliche Funkfernsteuerung.
- Vor neuer Programmierung vorhandenen Analyzer und echte Upstream-Quellen vergleichen: CoreScope als erster Pilot, liteScope als Alternative, MeshCore Beacon und Mesh Health Check für zentrale Funktionen, HopRadar als vollständiges funktionales Vorbild, meshcore.js und meshcore_py als Protokollreferenzen. Für jedes Feature Commit, Lizenztext, Abhängigkeiten, vorhandenen Code, Delta, Übernahmeentscheidung und Tests dokumentieren. Lizenzkonformen vorhandenen Code bevorzugen; GPL/AGPL-Pflichten prüfen, keine eigenmächtige Relizenzierung, kein unlizenzierter HopRadar-Code. Lizenzkonflikte nur für betroffene Übernahme als Blocker behandeln, unabhängige Arbeit fortsetzen.
- Alle Anforderungs-IDs einschließlich bisher verschobener RX-, NET-, HOP-, ROUTE-, PI-, DATA- und Abnahmeanforderungen einzeln abgleichen; keine stillschweigende Auslassung. Technisch nicht belegbare Funktionen oder gesondert freigabepflichtige Eingriffe ausdrücklich ausweisen. Keine zweite Reichweitenplanung.
- Bestehenden Stack React/TypeScript/Vite, Go, MariaDB/MySQL, REST/WebSocket, KeyHelp/XAMPP und statischen lokalen Modus erhalten. Modernes eigenständiges deutsches responsives Design, heller Standard und Dunkelmodus. README, Installations-/Adminhandbuch, Lizenzhinweise, Änderungsprotokoll und aktuelle echte Screenshots aktualisieren.
- Tests für Default-OFF, unberechtigte Aktivierung, Admin-Aktivierung in isolierter Umgebung, Persistenz, Neustart, Abschaltung, Abhängigkeiten, Datenschutz, lokale Unabhängigkeit sowie vollständige Funktions-, Build-, DB-, API-, Browser- und Sicherheitstests ausführen. Keine Produktivaktivierung für Tests. Hardware-/SMTP-/Hosting-Abnahme ohne Zugang ausdrücklich offen lassen. Keine Fertigmeldung bei fehlenden Funktionen; kein Abschluss allein durch Dokumentation, Mockups oder CI ohne ausgeführte Tests.


---

## Offene Funktionen und verbindliche Restarbeiten (28.12.2026)

Maßgeblicher zusätzlicher Entwicklungsbestand: [Draft-PR #7](https://github.com/theonix77/meshcore-hessen_analizer/pull/7), [Integrationsmatrix im Entwicklungszweig](https://github.com/theonix77/meshcore-hessen_analizer/blob/fe7a761924f6c172074bf7d8486e5c8374a43afd/docs/VERBINDLICHE_INTEGRATIONSMATRIX_2026-10-29.md). Der veröffentlichte R1-Stand ist nicht der gesamte PR-#7-Code. Vorhandene Funktionen dürfen nicht erneut entwickelt werden.

| Restarbeit | Konkret fehlender Nachweis bzw. Umfang |
| --- | --- |
| Zusammenführung | PR #7 einschließlich aller lokalen, zentralen und Admin-Komponenten mit main und neuen Betreiber-/Lizenzvorgaben abgleichen; keine vorhandenen Funktionen verlieren |
| CoreScope / liteScope | Historischen MIT-Decoder mit Originaltests und aktuellen offiziellen Protokollfixtures praktisch vergleichen; geeignete bestehende Bausteine wiederverwenden; Decoder-Herkunft klären; VCR-Aufzeichnung/Wiedergabe und vollständige Paketdetails gegen Referenzen prüfen und fehlende Teile ergänzen |
| Beacon / Observer / MQTT | Vorhandene Mehrbroker-, Live-, Netzwerk- und Empfangswege erhalten; reale Mehrbroker-, Reconnect-, Last- und Ausfalltests; stabile Ereignisidentität/Deduplizierung und Geräteauthentizität nur bei belegbarer Protokollgrundlage |
| Mesh Health Check | Vorhandene MHC-Sitzungen, autorisierten Testkanal, Zielobserver, Empfangsvergleich und Pfadkorrelation mit historischem MIT-Code vergleichen; fehlende Teile ergänzen; reale Testkanal-/Hardwareabnahme |
| HopRadar | Lokalen RX-Radar, USB/BLE, Hop-/Trace, RSSI/SNR, Routenvergleich, Historie, Karte, Geräte-/Nachbar-/Telemetrieansichten vollständig gegen tatsächlichen Referenzumfang prüfen; fehlende Funktionen ergänzen |
| HessenMesh Analyzer | Live-Inspektion aller tatsächlichen Ansichten, Filter, Karten-, Paket-, Observer-, Routing- und Statistikfunktionen; Funktionsdelta dokumentieren und implementieren; keine Quellcodefreigabe unterstellen |
| Raspberry Pi | Eigenständigen Gateway-Datenweg vollständig nachweisen bzw. ergänzen; isolierte Tests mit offiziellen SDKs; keine Änderung des produktiven Pi/Testbots ohne gesonderte Freigabe |
| Admin | Vorhandene geschützte MQTT-/Observer-Steuerung prüfen und auf sämtliche zentralen Module ausweiten: standardmäßig aus, explizite Admin-Aktivierung, Persistenz, Status, Fehler, Audit, Abhängigkeiten, kontrolliertes Abschalten; keine öffentliche Aktivierung |
| Design | Begonnene Modernisierung des neueren Zweigs erhalten, sämtliche Ansichten konsistent gestalten; responsive Darstellung, Hell-/Dunkelmodus; keine erfundenen Daten |
| Screenshots | Neue echte Aufnahmen jeder relevanten Ansicht: Dashboard, Live-Karte, Paketmonitor/-details, Hop/Trace, RX-Radar, Hashmatrix, Signalstatistik, Geräte/Telemetrie/Nachbarn/Kontakte/Kanäle, Observer-Übersicht/-Detail/-Vergleich/-Live, Netzwerkexplorer/-karte, Node-Details, Pfadkandidaten, Routing-Baseline, Health-Check-Sitzungen/-Ziele/-Abdeckung, Admin-Konfiguration/-Status; zusätzlich Mobil und Dunkelmodus. Alte Bilder nicht als neuen Stand ausgeben |
| Abnahme | Vollständige aktuelle Unit-, Browser-, Go-, MariaDB-, Sicherheits-, Hardware-, SMTP- und Hostingtests; Installationspakete, Handbücher, Lizenznachweise und README aktualisieren |

PR #7 enthält bereits zahlreiche der genannten Ansichten und Datenwege. Ein offener Referenzabgleich ist kein Beweis, dass eine Funktion fehlt. Private fremde Nachrichten und Schlüssel bleiben gemäß bestehender Datenschutzgrenzen ausgeschlossen. Keine Fertigmeldung vor tatsächlicher Abnahme.


**Verbindliche Arbeitsbasis:** PR #7 (`assist/observer-complete-integration-20261028`, Stand `fe7a761924f6c172074bf7d8486e5c8374a43afd`) vor jeder weiteren Implementierung vollständig berücksichtigen. Auch noch nicht veröffentlichte lokale Änderungen des früheren Entwicklungsauftrags sind, soweit verfügbar, zu sichern und abzugleichen. Die neue Restarbeitsliste ergänzt sämtliche bestehenden Anforderungs-IDs und ersetzt keine Sicherheitsgrenzen. Jede Zeile ist bis zum belegten Abschluss nachzuverfolgen. Historische R1-Verbote dürfen nicht als Begründung für fehlende Implementierung verwendet werden.

---

## Bisherige Vorgaben (bei Widerspruch durch die obige Entscheidung ersetzt)

**VERBINDLICHE DATENBANK-UMSTELLUNG R1:** MariaDB/MySQL (KeyHelp und XAMPP) ist die Standard- und Pflichtdatenbank. Die neuere `docs/DATENBANK_MARIADB_R1.md` hat Vorrang vor älteren SQLite-Festlegungen. Bestehenden Codex-PR #2 gezielt portieren, nicht verwerfen; Admin-2FA und Sicherheit auf MariaDB/MySQL implementieren. XAMPP-Unterordner-Basispfad ` /meshcore-analyzer/ ` korrekt bauen.

**SICHERHEITSPRÄZISIERUNG R1 (verbindlich):** Ein voll funktionsfähiger Adminbereich ist **MUSS**. Admin-Login benötigt Passwort plus E-Mail-Einmalcode, Brute-Force-/Rate-Limit-Schutz, sichere Sessions und Sicherheitsabnahmetests. Die neuere [Sicherheitsfreigabe](docs/SICHERHEIT_ADMIN_R1.md) bzw. [`docs/SICHERHEIT_ADMIN_R1.md`](SICHERHEIT_ADMIN_R1.md) hat Vorrang vor älteren optionalen Admin-Formulierungen. Kein Account/SMTP-Zugang wird erfunden; Observer bleibt verborgen. Sicherheitsgrenzen des E-Mail-Codes gemäß NIST dokumentieren.

# AGENTS.md — Verbindliche Codex-Projektregeln

## Verbindliche Hosting-Ergänzung (Release R1)
Der Hosting-Server ist **Apache mit KeyHelp und vorhandenen produktiven Webseiten**. Die Vorschriften in `docs/DEPLOYMENT_KEYHELP.md` sind verbindlich: separate KeyHelp-Subdomain, keine Änderung bestehender Seiten/Zertifikate/Ports, Go+MariaDB/MySQL+REST/WebSocket, Docker Compose nur als Entwicklungs-/Testoption. Observer ist intern deaktiviert.

## Auftrag und Reihenfolge
Lies **vor jeder Implementierung** `docs/CODEX_MASTER_AUFTRAG.md`, `docs/UMSETZUNGSFREIGABE.md`, `docs/Pflichtenheft.md` und `docs/Observer.md`. Prüfe den tatsächlichen Repository-Stand. Verwirkliche alle für die aktuelle Freigabe vorgesehenen Funktionen, nicht nur ein Mockup, Proof-of-Concept oder einen Umsetzungsplan. Dokumentiere nachvollziehbare Ergebnisse und begrenzte Blocker.

**Bei Konflikten gilt:** (1) diese Arbeitsregeln und `docs/UMSETZUNGSFREIGABE.md`, (2) `docs/CODEX_MASTER_AUFTRAG.md`, (3) Pflichtenheft v1.2 einschließlich Originalauftrag/Quellprojektvergleich als vollständiger Funktionskatalog, (4) README.

## Fixe Produktentscheidungen
- MeshCore Hessen: deutschsprachig, responsiv, quelloffen, selbst hostbar, eigenständige Web-App neben WordPress.
- Persönlicher Hop-/Trace-Test erfolgt **über den Companion-Node des Besuchers**, durch den Browser via unterstütztem BLE oder USB/Web Serial. Keine Pflicht-Registrierung.
- **Observer: vorerst nur interne, deaktivierte Schnittstellen-Platzhalter.** Keine Observer-Verbindung, MQTT-Broker-Abhängigkeit, öffentlichen Observer-Endpunkte, Onboarding-Option, öffentliche Observer-Menüpunkte/-hinweise oder simulierte Echtzeitdaten. Die vollständig authentifizierte Admin-GUI darf ausschließlich den nicht-sensiblen Vorbereitungsstatus zeigen; Konfiguration erfolgt serverseitig per SSH, ohne Browser-Schalter. Feature-Flags bleiben aus und dürfen ohne neue ausdrückliche Projektfreigabe nicht aktiviert werden. Verwaltungsinterne Modell-/Adapter-Interfaces dürfen testbar vorbereitet sein.
- Der vorhandene Raspberry Pi 4 B (1 GB RAM) mit Hessen-Testbot und USB-Companion, Uptime Kuma und Docker bleibt unangetastet. Weder Agent noch Setup ändern das System, den Bot, die Firmware oder den seriellen Gerätezugriff. Pi-Integration nur als unabhängiger, deaktivierter Adapterentwurf.
- Apache ist HTTPS-Einstiegspunkt/Reverse Proxy. Kein SSH-Zugang, kein VPS-OS, kein Domain-Setup oder Administrationsrecht voraussetzen. Reproduzierbare Entwicklungs-/Deploymentbeispiele liefern, produktive Installation erst bei echten Zugangsdaten.
- Bereits vorhandene Netzplanung der MeshCore-Hessen-Webseite **nicht** nachbauen. Karten für tatsächlich bekannte/bestätigte Node- und Trace-Daten dürfen entstehen; keine neue Gelände-/Fresnel-/Reichweitensimulation.
- **Keine Fantasiedaten als Echtwerte**: Demo separat opt-in, deutlich markiert; leere reale Datenansichten sind ehrlich leer, ohne Observer keine observerbasierte Live-Netzkarte.
- Kein automatischer Upload lokaler Daten, Kontakte, Schlüssel oder Nachrichten. Keine lokale Node-Verbindung ohne Nutzeraktion.
- Keine irreführenden Aussagen zu Repeater-Online-Status, Paketweiterleitung und Nachrichten-Zustellung. Messwerte/Traces versions- und quellenbezogen behandeln.
- Keine automatische Firmware-/Funkparameteränderung. Aktive Sendetests nur manuell, limitiert und mit bestätigender UI.

## Technische Umsetzung und Qualität
- Zunächst verfügbare, aktuell dokumentierte MeshCore-JavaScript-Bibliothek, Firmware-Kompatibilitäten und Trace-Unterstützung inklusive multibyte path hashes prüfen. Offizielle Primärquellen verwenden: docs.meshcore.io, github.com/meshcore-dev/meshcore.js, github.com/meshcore-dev/meshcore_py und tatsächliche Paket-Spezifikation. **Fehlende SDK-Funktionalität nicht erfinden**; stattdessen getesteten isolierten Adapter implementieren und begründen.
- **Vor Eigenimplementierung** den konkret vorhandenen Code und die bereits funktionierenden externen Lösungen abgleichen: CoreScope zuerst als Pilotbasis, liteScope als Alternative; MeshCore Beacon/Mesh Health Check als zusätzliche, für R1 teils gesperrte Quellen. [Originalauftrag/Integration](docs/QUELLPROJEKTE_ORIGINALAUFTRAG_2026-10-25.md) ist verbindlich. Reale Upstream-Commits, Funktionsmatrix, Lizenz/Urheberhinweise und Entscheidung dokumentieren. Weder fremden Code ungeprüft importieren noch bereits vorhandene Funktionen neu schreiben. HopRadar ist Funktionsvorbild ohne bestätigte Quellcode-Freigabe.
- Bibliotheken nach Lizenz, Aktualität und Wartbarkeit auswählen; keine unlizenzierte Übernahme fremder Analyzer-/HopRadar-Codes.
- UI und Backend modular trennen; Typen und validierte Schemas; keine Hardcoded Secrets; Dependencies pinnen; keine ungeprüften Shellskripte.
- Erstelle tatsächlich funktionierende Browser-Feature-Erkennung (BLE/Serial/HTTPS), Disconnect/Reconnect, begrenzte Requests und Fehlermeldungen.
- Implementiere Unit-/Parser-/API-/Integrationstests, Simulations- und Replay-Fixtures ohne echte personenbezogene Daten, Browser-E2E-Tests und CI; führe die verfügbaren Tests selbst aus und behebe Fehler.
- Teste Navigation, mobile Ansicht und Darstellungsfehler möglichst visuell mit echten Render-/Screenshot-Tools, falls Laufzeitumgebung vorhanden. Keine nicht durchgeführte Prüfung behaupten.
- Alles Benutzerseitige in gut verständlichem Deutsch; Dokumentation, Anleitung, Apache-Konfigurationsbeispiel, Umgebungsvariablen, Backup und Betriebskonzept auf Deutsch.
- Arbeite in einer Arbeits-Branch, committe stimmige Ergebnisse, öffne wenn möglich einen PR. Keine ungetesteten Behauptungen als „fertig“ ausgeben.
- Nur bei zwingender externer Entscheidung oder erforderlichem Hardware-/Serverzugriff pausieren; restliche unabhängige Teile trotzdem abschließen. Keine Dialogschleife für selbständig lösbare Fragen.

## Definition „fertig“
1. Reales startbares Frontend **und** Backend inklusive dokumentierter Konfiguration.
2. Funktionsfähige lokale Node-Anbindung auf mindestens nachweislich unterstütztem Browser (Hardware-E2E nur mit Gerät prüfbar), einschließlich Trace-Verarbeitung und Testhistorie.
3. Paketanzeige, Routing-/Scope-Analyse und netzbezogene Auswertungen funktionieren nachweisbar mit den tatsächlich zugänglichen lokalen Daten und mit gekennzeichneten Test-Fixtures.
4. Observer hinter Feature-Flag komplett aus öffentlichem UI verschwunden und nicht aktiv.
5. Automatisierte Tests grün; CI und deutscher Installationsleitfaden vorhanden; offene reale Hardware-Abnahmen explizit benannt.
