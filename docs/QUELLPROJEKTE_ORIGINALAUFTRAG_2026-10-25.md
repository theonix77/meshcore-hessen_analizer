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

## Bisherige Vorgaben und neuerer Entwicklungsbestand (bei Widerspruch gilt die obige Entscheidung)

# Quellprojekt- und Originalauftragsabgleich – MeshCore Hessen Analyzer
**Stand:** 25.10.2026 · **Status:** verbindliche Korrektur der Projektinterpretation, **keine** Freigabe für Fremdcode-Kopien, MQTT, Migration, Merge oder Deployment.

## 1. Nachweisbarer ursprünglicher Nutzerwunsch
Quelle: Vom Auftraggeber erneut bereitgestellter vollständiger Anfangsverlauf (25.10.2026, 731 Zeilen). Die folgenden Punkte sind Aussagen des ursprünglichen Dialogs, nicht rückwirkend behauptete Testabnahmen:

1. Ein **einziger selbst hostbarer Open-Source-Analyzer** soll bewährte MeshCore-Netzanalyse und lokale Hop-Tests verbinden und zusätzliche Diagnosen ermöglichen.
2. **Bereits funktionierenden Open-Source-Code vor Neuprogrammierung prüfen**: CoreScope wurde als **erste technische Referenz und Pilotbasis** vorgeschlagen; über eine endgültige Basis sollte **erst nach einem echten Vergleich mit liteScope** entschieden werden. Eine bedingungslose Komplettfusion aller Repositories wurde nicht festgelegt.
3. MeshCore Beacon und Mesh Health Check wurden im Ursprungsgespräch als **weitere existierende Referenzimplementierungen** für Ingest/Serverarchitektur bzw. beobachtergestützte Empfangstests genannt. Ihre Auslassung aus dem bisherigen Pflichtenheft war ein Dokumentationsfehler.
4. **HopRadar-Funktionen gehören als integrierter Bereich in dieselbe Webanwendung**, nicht nur als Link: eigener Node per BLE/USB, Kontakte/Repeater, Karte, frei geordnete Route, Trace, Hop-SNR, Zustände/Timeout, RX-Monitor, Streckenvisualisierung, Vergleich und Historie. Weitere dort sichtbare Funktionen sind anhand aktueller Website zu erfassen und mit vorhandenen lokalen Modulen abzugleichen. **Kein ungeprüftes Kopieren des HopRadar-Quellcodes** (keine bestätigte Open-Source-Lizenz).
5. Die **primäre persönliche Funkquelle ist der eigene Companion des Nutzers**. Kein zentraler Pi und keine Anmeldung erforderlich, um lokale Funktionen zu verwenden. Serverseitige Datenquellen sind davon getrennt; keine Daten ohne Einwilligung hochladen.
6. Die **zentral beobachtete Live-Netzwerkanalyse und Quervergleich mit Observer-Empfangsbelegen** sind langfristiges Produktziel und sollen nicht aus den Anforderungen verschwinden. Die **spätere ausdrückliche R1-Umsetzungsfreigabe** hat Observer/MQTT und Pi-Integration aber **bis R2 gesperrt**. Nicht als in R1 aktiv oder fertig ausweisen und nicht eigenmächtig einschalten.
7. Die **Netz-, Gelände-, Funkstrecken- und Reichweitenplanung ist auf meshcore-hessen.de bereits vorhanden**. Keine zweite Planung bauen; allenfalls verlinken oder reale Messdaten integrieren.
8. Nutzer-PC-Node und der bereits vom Hessen-Testbot verwendete Pi-Node sind **verschiedene Geräte**. Produktiv-Pi und Testbot bleiben unberührt.

## 2. Existierende externe Projekte – Rolle, Lizenz und Gate

| Quelle | URL | im Vorhaben vorgesehene Rolle | Lizenz-/Übernahmegrenze |
|---|---|---|---|
| **CoreScope** | https://github.com/Kpa-clawbot/CoreScope | zuerst als umfangreiche **Pilotbasis** prüfen; vorhandene MQTT/Paketdecoder, Live-Feed, Routing-/Scope-, Karten- und Statistikmodule vergleichen | GPL-3.0; aktuelle exakte Lizenz/Commit und Copyleft-Pflichten **vor** Import protokollieren |
| **liteScope** | https://github.com/RikoDEV/litescope | konkurrierende **Go/React-Referenzcodebasis** inkl. MQTT, Beobachtungen und i18n gegen CoreScope bewerten; geeignete Teile wiederverwenden statt neu schreiben | README nennt MIT; tatsächlichen Original-Lizenztext, Commit und Copyright-Hinweise vor Import prüfen |
| **MeshCore Beacon** | https://github.com/MeshCore-Beacon/beacon-server und https://github.com/MeshCore-Beacon/beacon-web | alternative modulare Observer-/MQTT-/REST-/WebSocket-Architektur, zentrale Datenanalyse; spätere R2-Prüfung | AGPL-3.0; PostgreSQL/Redis nicht als R1-Pflichtarchitektur übernehmen |
| **Mesh Health Check** | https://github.com/yellowcooln/meshcore-health-check | vorhandene Logik für Testcodes und Zuordnung zu Observer-Belegen vergleichen, sobald R2/Observer erlaubt | Lizenz-/Dateiherkunft vor Quellcodeübernahme **offen prüfen** |
| **HopRadar** | https://hopradar.net/ | **Funktionsvorbild** für lokal arbeitenden Hop-Test samt Bedienfluss, Karte/RX-Ansichten | kein belegter frei lizenzierter Quellcode; eigenständig implementieren bzw. erlaubte Bibliotheken einsetzen |
| **HessenMesh Analyzer** | https://analyzer.hessenmesh.de/ | ursprüngliches Vergleichsbeispiel | tatsächlicher Umfang/Quellcode/Lizenz nicht vollständig verifiziert |
| **Offizielles meshcore.js** | https://github.com/meshcore-dev/meshcore.js | Companion-/WebSerial-/BLE-Adapter und Protokollbibliothek, versionsgebunden | Bibliotheksstand/Kompatibilität/Lizenz nachweisbar prüfen |
| **Offizielles meshcore_py** | https://github.com/meshcore-dev/meshcore_py | offizielle TRACE_DATA-/send_trace-Protokollreferenz für Tests, keine ungefragte Python-Laufzeitpflicht | konkrete Version/Lizenz dokumentieren |

**Sicherheitsgrenze:** Vorhandene Drittanbieterkanalentschlüsselung oder Chat-Speicherung ist **keine** automatische Erlaubnis, private Schlüssel/Nachrichten zu verarbeiten. Für R1 bleiben ausschließlich die erlaubten lokalen Datentypen nutzbar.

## 3. Sofort geltende Umsetzung – zuerst Quellabgleich, dann gezielte Integration

Für **jedes** Funktionspaket muss eine konkrete Tabelle gepflegt werden: Originalquelle/Commit, dort vorhandenes Verhalten, bereits vorhandene Analyzer-Dateien, Funktionsteststatus, fehlendes Delta, kompatible Lizenz, Entscheidung **übernehmen / adaptieren / Eigenimplementierung erhalten / R2 zurückstellen**. Ohne diese Prüfung keine weitere Eigenentwicklung, die nur existierenden Code nachstellt.

**A. Derzeitiger lokaler Kern (R1):**
- Companion BLE/WebSerial, Geräte- und Kontaktinformationen, Node-Status, Hop-/Trace, RX/Paketmonitor, Karte, Routing/Scopes, Historie, Vergleiche.
- Gegen HopRadar **Feature für Feature** testen, aber **keine** parallele Gelände-/Fresnel-/Reichweitenplanung hinzufügen.
- Jede Behauptung einer fehlenden Funktion anhand der **aktuellen** Quelltexte und des Testlaufs belegen, nicht aus fehlendem CI-Runnerstart ableiten.

**B. Serverkern (R1):**
- Bestehendes Go-/REST-/WebSocket-/MariaDB-Backend und Admin-Sicherheit **erhalten**; gegen geeignete CoreScope-/liteScope-Architekturbausteine vergleichen, ohne SQLite als neue Pflichtdatenbank einzuschleppen.
- Backend für serverseitige Verwaltungsfunktionen erforderlich; die persönlichen Browserfunktionen müssen unabhängig davon funktionieren.
- Nur berechtigte Datenflüsse; keine Observer-Aktivierung in R1.

**C. Zentraler Live-/Observer-Kern (R2, noch gesperrt):**
- CoreScope/liteScope/Beacon-Ingest, deduplizierte Observerperspektiven und Health-Check-Abgleich separat vergleichen, **nicht** als erledigt bezeichnen, aber im Projektziel erhalten.
- Migration/Schema/Protokoll/Autorisierung erst nach ausdrücklicher R2-Freigabe implementieren/aktivieren. Kein Zugriff auf Hessen-Testbot-/Pi-Geräte.

## 4. Entscheidungspunkte und nachweisbare Grenzen

- **Originalauftrag:** Wünschte die Kombination bestehender Analyse- und Hop-Test-Funktionen und die Prüfung wiederverwendbarer Codebasen. Er autorisierte nicht automatisch beliebiges Kopieren inkompatibel lizenzierter Repositories.
- **Spätere R1-Freigaben:** MariaDB/MySQL statt SQLite, verpflichtende sichere Administration, XAMPP/KeyHelp, helles Defaultdesign; Observer/MQTT/Pi bleiben inaktiv. Diese Entscheidungen werden nicht durch den Ursprungsabgleich aufgehoben.
- **Bisheriger Fehlpfad:** Umfangreiche Eigenimplementierung ohne abschließenden CoreScope-vs-liteScope-Pilotentscheid und ohne dokumentierte Übernahme-/Nichtübernahmeentscheidung; unvollständige Quellenliste; veraltete README-Behauptungen.
- **Testwahrheit:** Fehlgeschlagene GitHub-Actions-Jobs mit null Schritten **sind keine fehlgeschlagenen Anwendungstests**. Teiltests am Quelltext sind keine Gesamtintegration. Künftige Abnahme muss jede Aussage nachweisen.
- **Noch offen:** Endgültige Drittcode-/Lizenzentscheidung (O-07), reproduzierbare umfassende Build-/Integrationstests, echte Hardware-/SMTP-/Hostingabnahme. Vor abgeschlossener Lizenzprüfung wird **kein** Drittcode in den privaten Produktbranch kopiert.

## 5. Verbindliche nächste technische Arbeit

1. Reale aktuelle Upstream-SHAs/Lizenztexte festhalten und die Originale in einer isolierten Testkopie vergleichen.
2. Nach vorhandenen Modulen im Analyzer suchen (besonders `src/protocol.ts`, `src/node.ts`, `src/hopEvidence.ts`, `src/traceComparison.ts`, Backend REST/WebSocket/Admin). Kein Neuaufbau allein wegen unvollständiger CI.
3. **CoreScope-vs-liteScope-Pilot** mit reproduzierbarer Vergleichstabelle für Pakete/Routing/Scopes/Statistik/Karte/Performance/Übernahmekosten durchführen, Beacon und Health Check als zusätzliche, teils R2-gated Kandidaten.
4. Vor einem echten Codeimport: Modullizenz, Commit, Urheberhinweis, Transitivabhängigkeiten, Sicherheit, Zielintegration (MariaDB) und dafür nötige Tests dokumentieren.
5. Erst danach nachweislich fehlende/defekte R1-Integrationsstücke gezielt implementieren; vollständigen Go-/Vite-/Browser-/MariaDB- und Installationsnachweis separat nachholen.

**Nicht im Zuge dieser Korrektur geändert:** `main`, produktive Server, Datenbanken, Pi/Testbot, Observer-Flags, Systemarchitektur oder Freigabestatus.
