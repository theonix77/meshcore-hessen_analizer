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

**VERBINDLICHE NEUE BETREIBERENTSCHEIDUNG 27.10.2026 – VORRANG VOR ÄLTEREN OBSERVER-/SSH-REGELN:** [Verbindliche Betreiberentscheidungen](VERBINDLICHE_BETREIBERVORGABEN_2026-10-27.md). MQTT-/Observer-Konfiguration und ausdrückliche Aktivierung/Deaktivierung gehören ausschließlich in die serverseitig durch Passwort + E-Mail-OTP geschützte Admin-GUI. Jede Änderung braucht zusätzliche frische, einmalige Passwort-plus-E-Mail-OTP-Step-up-Bestätigung; MariaDB-Migration, authentifizierte Verschlüsselung von Geheimnissen, TLS-Zertifikatsprüfung, RBAC, CSRF, Audit und Rate-Limits sind Pflicht. Ohne ausdrücklichen Admin-Schritt bleiben die Dienste deaktiviert und öffentlich unsichtbar. Kein produktiver Start, kein Pi-/Bot-/Portzugriff; nur nachweislich Open-Source-lizenzierter und kompatibler Fremdcode. Ältere „nur SSH“, „kein Admin-Schalter“ und pauschale R2-Sperren gelten **für diesen ausdrücklich neu freigegebenen geschützten Admin-Verwaltungsumfang nicht mehr**. Alle sonstigen Sicherheits- und Hardwaregrenzen bleiben unverändert.

# Verbindliche Entwicklungsfreigabe — Stand 19.10.2026

> **R1-DATENBANK ENTSCHEIDUNG:** MariaDB/MySQL als primäre Pflichtdatenbank. `docs/DATENBANK_MARIADB_R1.md` übersteuert alle SQLite-Hauptstack-Aussagen. Admin/2FA/Brute-Force auf dieser DB. XAMPP/KeyHelp inklusive korrektem Asset-Basispfad unterstützen.

**SICHERHEITSPRÄZISIERUNG R1 (verbindlich):** Ein voll funktionsfähiger Adminbereich ist **MUSS**. Admin-Login benötigt Passwort plus E-Mail-Einmalcode, Brute-Force-/Rate-Limit-Schutz, sichere Sessions und Sicherheitsabnahmetests. Die neuere [Sicherheitsfreigabe](docs/SICHERHEIT_ADMIN_R1.md) bzw. [`docs/SICHERHEIT_ADMIN_R1.md`](SICHERHEIT_ADMIN_R1.md) hat Vorrang vor älteren optionalen Admin-Formulierungen. Kein Account/SMTP-Zugang wird erfunden; Observer bleibt verborgen. Sicherheitsgrenzen des E-Mail-Codes gemäß NIST dokumentieren.


**Freigabe R1: Alle nicht-observerabhängigen Analyzer- und Hop-Test-Funktionen zuerst vollständig entwickeln.**

**Betreiberpräzisierung vom 27.10.2026 (übersteuert SSH-only):** MariaDB bleibt verpflichtend. MQTT und Observer sind standardmäßig deaktiviert und öffentlich unsichtbar. Ein vollständig angemeldeter Administrator darf Broker, TLS-Vertrauen, Kennungen und Aktivierung in der Admin-GUI verwalten; jede Änderung benötigt eine frische Step-up-Prüfung aus Passwort und E-Mail-Einmalcode. Zugangsdaten sind verschlüsselt zu speichern, nie zurückzugeben oder zu protokollieren.

**Betriebsumgebung ist ein bereits produktiv genutzter Apache-/KeyHelp-Server.** Die ergänzende verbindliche Hosting-Spezifikation steht in [`docs/DEPLOYMENT_KEYHELP.md`](DEPLOYMENT_KEYHELP.md). Keine Änderungen an vorhandenen Domains, Mail-, TLS- oder Apache-Einstellungen ohne Freigabe.

Diese konkrete spätere Nutzerentscheidung hat **Vorrang vor dem Pflichtenheft v1.0**, soweit dieses für die erste Version öffentliche/aktive Observer-Funktionen als Muss bezeichnet. Andere Anforderungen bleiben erhalten, soweit sie ohne echte Observer- oder Pi-Daten sinnvoll erfüllbar sind.

## Observer (nur vorbereiten, nicht veröffentlichen)
- Ausschließlich minimale interne Typen/Adapter-Schnittstellen plus Feature-Flag, standardmäßig strikt **deaktiviert**.
- Kein Observer-Datenimport, kein MQTT-Broker oder MQTT-Subscriber, keine Registrierung/Verwaltung, kein Stream, kein echter Ingest-Endpunkt, keine öffentliche Observer-Statistik, keine Observer-Onboarding-Strecke.
- **Nutzeroberfläche:** Kein Wort „Observer“, kein Menüpunkt, keine Karte/Legende, kein Hinweis „kommt bald“, keine Umschaltoption. Selbst in leeren Zuständen keine Observer-Abhängigkeit als Fehler melden.
- Auch nicht in öffentlich generierter Hilfe/API-Referenz als verwendbare Funktion darstellen. Ein technisches Entwicklerdokument darf die vorbereiteten Schnittstellen nennen.
- Interne Struktur so halten, dass reale Observer später ergänzt werden können, ohne die anderen Funktionen umbauen zu müssen. Zusätzliche Aktivierung erfordert eine neue ausdrückliche Freigabe.

## Übersteuerte Anforderungen und Tests
- **RX-03–RX-09:** Für Release R1 nicht implementieren, nicht öffentlich; nur passende schlanke interne Datentypen anlegen. RX-01–RX-02 bleiben aktiv, soweit lokaler Companion echte Daten bereitstellt. RX-06 (Privatsphäre) bleibt als Sicherheitsvorgabe allgemein aktiv.
- **NET-01–NET-07:** Netzansicht ausschließlich aus lokalen/ausdrücklich freigegebenen realen oder als Demo markierten Importdaten; keine angeblich vollständige öffentliche Live-Netzkarte ohne Datenquelle.
- **HOP-12:** Abgleich mit fremden Observern zurückgestellt; andere Hop-Funktionen umsetzen, soweit technisch/versionsbedingt möglich.
- **ROUTE-04 bis ROUTE-07:** Nur aus eigener Node-/Testdatenquelle erreichbare Auswertungen, kein behaupteter Fremd-Observer-Vergleich.
- **PI-01 bis PI-10:** Schutz des laufenden Bots gilt ab sofort. Keine Pi-Integration in R1 – nur deaktiviertes Gateway-Interface, keine Beeinträchtigung/Änderung des Pi oder seines seriellen Anschlusses.
- **AT-06, AT-08, AT-09 und observerbasierte Teile weiterer Abnahmetests:** Auf späteres Release R2 verschoben, ohne sie als bestanden zu kennzeichnen; reale Hardware-Abnahmen bleiben explizit offen, wenn keine Hardware in Testumgebung.
- **Rollen:** R1 nur öffentlicher Benutzer (mit/ohne eigenen Node) und lokale Funktionen; Observerbetreiber-/Observer-Admin-Oberflächen entfallen vollständig. Admin-Rechte nur, falls das konkrete Backend tatsächlich Verwaltungsaktionen benötigt.

## Technische Randbedingungen
- **Produktiver Apache unter KeyHelp:** Der Betreiber hostet dort bereits bestehende Webseiten. Neues Frontend nur unter eigenständiger KeyHelp-Domain/Subdomain; API/WebSocket ausschließlich KeyHelp-kompatibel proxien. Keine globalen Änderungen. Ein Apache-VHost ist **kein automatisch verfügbares Backend**; Rechte und Hintergrunddienste sind vor Live-Installation zu prüfen.
- **R1-Technikstack:** React/TypeScript/Vite, Leaflet/MapLibre, **Go**, **SQLite**, **REST und WebSocket**; Docker Compose lokal für Tests, auf KeyHelp nur optional. PostgreSQL später, MQTT/Mosquitto in R1 aus. Details: `docs/DEPLOYMENT_KEYHELP.md`.
- Für den produktiven Pi bekannt: Raspberry Pi 4 B Rev 1.5, 1 GB RAM, ARM64, Hessen-Testbot unter `/opt/meshcore-hessen/hessen-testbot.py`, Uptime Kuma in Docker. **Keine Änderungen oder Portkonkurrenz**.
- Für lokale Nutzer wird nur die Browser-API verwendet, die tatsächlich unterstützt wird; keine ungeprüfte iOS-/Safari-Zusage.
- Bereits vorhandene Reichweiten-/Standortplanung der Projektseite bleibt unverändert.
- Software soll von Anfang an ohne Observer-MQTT und ohne Pi erreichbar und benutzbar sein.

## Fertigstellungsziel
Ein Ende-zu-Ende startbarer Analyzer mit wirklicher UI, Backend, lokalem Companion/Hop-Trace, Diagnose, lokaler Historie, Test-Fixtures, Tests, Apache-Deploymentbeispiel und deutscher Dokumentation, nicht nur ein optischer Prototyp.
