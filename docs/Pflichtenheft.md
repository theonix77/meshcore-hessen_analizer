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

# Pflichtenheft

> **Verbindliche DB-Änderung R1:** **MariaDB/MySQL** ist primäre Datenbank auf KeyHelp sowie XAMPP. Dokument [`docs/DATENBANK_MARIADB_R1.md`](DATENBANK_MARIADB_R1.md) übersteuert sämtliche SQLite-als-Standard-Aussagen dieser älteren Spezifikation. Verbindliche Admin-GUI mit E-Mail-Code gemäß [`docs/SICHERHEIT_ADMIN_R1.md`](SICHERHEIT_ADMIN_R1.md).

> **ACHTUNG – AKTUELLE UMSETZUNGSFREIGABE R1:** [docs/UMSETZUNGSFREIGABE.md](UMSETZUNGSFREIGABE.md) gilt vorrangig. **Observer werden nur als deaktivierte interne Schnittstellen vorbereitet und sind für Benutzer vollständig unsichtbar.** Observer-basierte Anforderungen dieses ursprünglichen Katalogs und die produktive Pi-Integration sind auf R2 verschoben. Die übrigen Funktionen sind nach Möglichkeit vollständig für R1 zu implementieren. Der [Einmalauftrag an Codex](CODEX_MASTER_AUFTRAG.md) und [AGENTS.md](../AGENTS.md) bestimmen die operative Umsetzung.

## MeshCore Hessen – Analyzer & Hop-Tester

**Version:** 1.2 (Originalauftrag/Quellprojektabgleich ergänzt; ursprünglicher Anforderungskatalog erhalten) · **Stand:** 25. Oktober 2026  
**Status:** Umsetzungsgrundlage / fachliche Arbeitsfassung  
**Projektart:** Öffentlich zugängliche, selbst hostbare Open-Source-Webanwendung

**Verbindlicher Hosting-Nachtrag R1:** Bereits produktiv genutzter **Apache-Server unter KeyHelp**. Die KeyHelp-spezifischen Vorgaben (separate Subdomain, Schutz bestehender Websites/SSL/ACME, Reverse-Proxy nur nach Bestandsaufnahme, kein Dockerzwang) und die festgelegte Architektur React/TypeScript/Vite + Go + **MariaDB/MySQL** + REST/WebSocket stehen in [`docs/DEPLOYMENT_KEYHELP.md`](DEPLOYMENT_KEYHELP.md) und gehen früheren offenen Technologie-Vorschlägen vor.  
**Auftraggeber / Projekt:** MeshCore Hessen

> **Projektziel:** Ein gemeinsames Werkzeug für die Analyse beobachtbarer MeshCore-Funkverbindungen und für aktive Hop-Tests über den eigenen Node des Benutzers – ohne die vorhandene Netz- und Reichweitenplanung von MeshCore Hessen erneut zu entwickeln.

---

# Inhalt

1. Verbindliche Ausgangslage und Abgrenzung
2. Zielgruppen, Rollen und Anwendungsszenarien
3. Fachliches Gesamtkonzept
4. Funktionale Anforderungen
5. Technische Architektur und Schnittstellen
6. Datenschutz, IT-Sicherheit und Funkregeln
7. Qualität, Betrieb und Bedienbarkeit
8. Konkrete Abnahmetests
9. Umsetzungsetappen und Liefergegenstände
10. Open Source, Quellcode und Lieferumfang
11. Noch verbindlich zu klärende Punkte
12. Quellen- und Prüfgrundlage

---

# 1. Verbindliche Ausgangslage und Abgrenzung

## 1.1 Bereits vorhanden

- **Webhosting:** Der Projektbetreiber betreibt **einen produktiven Apache-Webserver mit KeyHelp, auf dem bereits seine Webseiten liegen**. Für den Analyzer ist eine eigene, über KeyHelp verwaltete Subdomain vorgesehen; bestehende Seiten und Konfiguration bleiben unangetastet. Betriebssystem, Versionen, Administrationsrechte und Unterstützung dauerhaft laufender Hintergrunddienste sind noch zu klären. Details: [`KeyHelp-Deployment`](DEPLOYMENT_KEYHELP.md).
- **Raspberry Pi:** Ein vorhandener Pi betreibt bereits den **Hessen-Testbot** und verfügt über einen angeschlossenen MeshCore-Node. Die laufende Bot-Funktion muss erhalten bleiben.
- **MeshCore-Hessen-Webseite:** Funktionen zur Netz- und Reichweitenplanung sind bereits vorhanden. Sie werden **nicht** als eigenes neues Analyzer-Modul nachprogrammiert.
- **MeshCore-Funknetz:** Die überregional ausbleibende Weiterleitung von Testnachrichten ist ein bereits bestehendes praktisches Diagnoseproblem; das Pflichtenheft behauptet keine bekannte Ursache.
- **Quellprojektstrategie:** **CoreScope** als erste technische Pilotbasis und **liteScope** als Vergleichsbasis; **MeshCore Beacon** für zentrale Server-/Observerarchitektur und **Mesh Health Check** für beobachtergestützte Empfangsdiagnose als weitere Kandidaten. **HopRadar** liefert das Funktionsvorbild für den integrierten lokalen Hop-Tester, jedoch keinen bestätigten offenen Quellcode. Details und Quell-/Lizenzgrenzen: [Originalauftrag und Integration](QUELLPROJEKTE_ORIGINALAUFTRAG_2026-10-25.md).
- **Weiteres Referenzprodukt:** `analyzer.hessenmesh.de` war bei der ursprünglichen Recherche nicht vollständig abrufbar; ein vollständiger Funktions- oder Codevergleich ist nicht belegt.

## 1.2 Verbindliche Entscheidungen

1. Der Analyzer ist ein **eigenständiges Open-Source-Projekt** und wird über die bestehende Webseite erreichbar gemacht, ohne WordPress als Laufzeitvoraussetzung.
2. Der **eigene Companion-Node des Benutzers ist die primäre Quelle** für persönliche Hop-Tests und lokale Live-Daten.
3. Der **Raspberry Pi ist eine optionale zentrale Daten- und Diagnoseschnittstelle**, kein Ersatz für den jeweiligen Benutzer-Node.
4. **Apache** dient als HTTPS-Einstiegspunkt und – soweit benötigt – als Reverse Proxy für API und WebSocket.
5. Die Funktionen der **bereits vorhandenen Netzplanung** werden nicht dupliziert. Bei Bedarf entstehen nur Links, Schnittstellen oder Messdaten-Overlays.
6. Ein aktiver Funk-Test darf niemals als bestätigt angezeigt werden, wenn lediglich ein Befehl an den Node übergeben wurde.
7. Die Anwendung muss auch bei unvollständigen Daten, fehlenden externen Observern und erfolglosen Traces verständliche, technisch ehrliche Ergebnisse liefern.

## 1.3 Nicht Bestandteil des Projekts

- Neuimplementierung der vorhandenen Standort-, Reichweiten-, Gelände- und Funkplanungswerkzeuge.
- Aufbau oder zentraler Betrieb des gesamten hessischen MeshCore-Funknetzes.
- Garantie einer vollständigen Netzkarte oder einer beweisbaren lückenlosen Paketverfolgung.
- Unkontrollierte öffentliche Fernsteuerung des am Pi angeschlossenen Nodes.
- Übernahme fremder geschlossener Software oder fremder Observer-Daten ohne Rechteklärung.
- Automatische Änderungen von Funkparametern, Repeater-Einstellungen oder Firmware ohne ausdrückliche Autorisierung.

## 1.4 Verbindlicher Umgang mit vorhandenen Open-Source-Projekten (Korrektur 25.10.2026)

- **Keine Eigenentwicklung auf Verdacht:** Vor Entwicklung einer bereits bekannten Analyzer-, Decoder-, RX-, Karten-, Hop- oder Diagnosefunktion sind bestehende geprüfte Quellen und vorhandener Analyzer-Code auf Wiederverwendung zu vergleichen.
- **CoreScope ist Pilotkandidat, liteScope Vergleichskandidat**, nicht automatisch eine verbindliche vollständige Codefusion. MeshCore Beacon und Mesh Health Check sind weitere relevante Quellprojekt-Kandidaten. Die eigentliche Entscheidung nach O-07 inklusive Lizenzen und Architektur fehlt noch.
- **HopRadar soll als integrierter Funktionsbereich nachgebildet werden, nicht bloß verlinkt**; mangels belegter Open-Source-Lizenz keine ungeprüfte Quellcodeübernahme.
- **Langfristige zentrale Live-Netzanalyse/Observer-Vergleiche bleiben Bestandteil des Projektziels.** In der aktuellen **R1-Phase** bleiben aktive Observer/MQTT-/Pi-Funktionen gemäß späterer ausdrücklicher Freigabe deaktiviert und unsichtbar; dies ist keine Streichung der R2-Ziele.
- Die bestehende **Reichweiten-/Funkstrecken-/Geländeplanung** auf der MeshCore-Hessen-Website wird nicht neu programmiert.
- Verbindliche Herkunfts-, Feature- und Lizenzvergleichsmatrix: [Originalauftrag und Quellprojekte](QUELLPROJEKTE_ORIGINALAUFTRAG_2026-10-25.md).
- Die GitHub-CI-Blockade vor dem ersten Arbeitsschritt ist kein Beweis für nicht implementierte Funktionen; Test- und Implementierungsstand getrennt dokumentieren.

# 2. Zielgruppen, Rollen und Anwendungsszenarien

| Rolle | Rechte / Aufgabe |
|---|---|
| Gast | Öffentliche, freigegebene Netzkarte und aggregierte Statistiken ansehen; Dokumentation nutzen. |
| Benutzer mit eigenem Node | Node lokal verbinden, Kontakte ansehen, Hop-Tests durchführen, Ergebnisse lokal speichern/exportieren. Keine Registrierung als Pflicht. |
| Freiwilliger Observer-Betreiber | Eigene Empfangsdaten nach ausdrücklicher Freigabe übermitteln, Umfang selbst steuern. |
| Administrator | Datenquellen, Freigaben, Aufbewahrung, Systemstatus und optional den Pi-Gateway verwalten. |
| Technischer Mitwirkender | Quellcode, Tests, Dokumentation und Übersetzungen im öffentlichen Repository bearbeiten. |

**Hauptszenarien:** (A) Ein Benutzer prüft direkt am eigenen Standort eine manuell gewählte Repeaterroute. (B) Ein Benutzer empfängt Nachrichten, aber seine Nachrichten erreichen offenbar kein weiter entferntes Gebiet. (C) Ein Administrator vergleicht denselben Test mit unabhängigen Observer-Beobachtungen. (D) Besucher informieren sich über aktuell beobachtete Aktivität, ohne daraus eine flächendeckende Verfügbarkeit abzuleiten. (E) Der bestehende Testbot läuft unverändert weiter, obwohl zusätzliche Diagnosedaten verfügbar werden.

# 3. Fachliches Gesamtkonzept

## 3.1 Drei getrennte Datenwege

**Datenweg A – lokal und privat:** Browser – Bluetooth/USB – eigener MeshCore-Companion – Funknetz. Testausführung und persönliche Daten bleiben grundsätzlich im Browser. Ohne Einwilligung findet **kein Upload** statt.

**Datenweg B – zentral und passiv:** Freigegebene Observer / geeignete Gateways → abgesicherte Datenerfassung (z. B. MQTT) → Analyzer-Backend → öffentliche bzw. administrative Ansichten. Ein Observer sieht ausschließlich Pakete, die seine Empfangsstation tatsächlich erfasst.

**Datenweg C – bestehender Raspberry Pi:** Hessen-Testbot – **gemeinsamer Gerätezugriffs-Dienst** – seriell angeschlossener Companion. Nur freigegebene Ereignisse gehen über eine gesicherte ausgehende Verbindung zum Server. Öffentliche Besucher erhalten **keine** direkte Sendefunktion über den Pi.

Ein Companion mit Bot-Firmware ist nicht automatisch ein vollwertiger Rohpaket-Observer. Welche Informationen das vorhandene Gerät tatsächlich bereitstellen kann, wird vor der Anbindung anhand von Firmware und Schnittstelle geprüft.

## 3.2 Erkenntnisstufen für alle Anzeigen

Jeder Auswertung werden Datenquelle, Zeitstempel und Erkenntnisgrad zugeordnet:

1. **Gemessen/beobachtet:** konkretes Ereignis an einem definierten Node oder Observer.
2. **Protokolliert/bestätigt:** passende Trace-Antwort oder tatsächlich eingegangene Empfangsbestätigung.
3. **Abgeleitet:** Rekonstruktion anhand mehrerer Messungen; Unsicherheit und Zuordnung dokumentiert.
4. **Unbekannt/nicht nachweisbar:** keine ausreichenden Daten.

Besonders wichtig: „Befehl angenommen“, „Paket gesendet“, „von Observer gehört“ und „beim Empfänger bestätigt“ sind **vier unterschiedliche Zustände**. Ein ausbleibender Trace belegt nicht die konkrete Ursache.

# 4. Funktionale Anforderungen

**Prioritäten:** **M** = Muss (erste produktive Version), **S** = Soll (geplante Ausbaustufe), **K** = Kann (optionale Erweiterung). Jede Anforderung besitzt eine feste Kennung für Entwicklung und Abnahme.

## 4.1 Einstieg, Dashboard und Navigation

| ID | Prio | Anforderung |
|---|---|---|
| UI-01 | M | Einheitliche, deutschsprachige und mobil bedienbare Oberfläche; auf technischem Niveau auch für Einsteiger verständlich. |
| UI-02 | M | Startansicht mit den Bereichen **Live-Netz**, **Mein Node**, **Hop-Test**, **Paketmonitor**, **Regionen/Routing**, **Testhistorie**, **Hilfe**. |
| UI-03 | M | Immer sichtbare Kennzeichnung: **Lokale Node-Daten** oder **zentrale Observer-Daten**; keine Vermischung ohne Herkunftsangabe. |
| UI-04 | M | Verbindungsstatus, letzte Datenaktualisierung, Status der aktiven Datenquelle und Fehlermeldungen anzeigen. |
| UI-05 | M | Leerer Zustand und Demodatenmodus ohne verbundenen Node; Demodaten klar als solche markieren. |
| UI-06 | S | Helle und dunkle Darstellung; barrierearme Farben, Tastaturbedienbarkeit und erklärende Hilfetexte. |

## 4.2 Lokale Verbindung mit dem eigenen Node

| ID | Prio | Anforderung |
|---|---|---|
| NODE-01 | M | Direkte Verbindung zu kompatiblen Companion-Geräten über **Web Bluetooth** oder **Web Serial/USB**, soweit der Browser dies bereitstellt. |
| NODE-02 | M | Verbindung ausschließlich nach bewusster Nutzeraktion; keine automatische Verbindung mit unbekannten Geräten. |
| NODE-03 | M | Geräteinformationen, kompatible Firmware-/Protokollmerkmale, eigene Kennung sowie verfügbare Kontakte und Funkparameter lesend erfassen. |
| NODE-04 | M | Verbindung trennen, Verbindungsverlust erkennen und einen kontrollierten Wiederverbindungsversuch anbieten. |
| NODE-05 | M | Unterstützte Funktionen zur Laufzeit anhand von Gerät/Protokoll ermitteln; nicht unterstützte Aktionen deaktivieren. |
| NODE-06 | M | Keine Übertragung von Kontakten, Nachrichten, geheimen Kanalschlüsseln oder Rohlogs an den Server ohne gesonderte Einwilligung. |
| NODE-07 | S | Browserseitige Favoriten für Repeater, Kontakte und häufige Routen. |
| NODE-08 | S | Lokaler Import/Export von Einstellungen und Testberichten; vertrauliche Schlüssel standardmäßig ausschließen. |
| NODE-09 | S | Optionaler lokaler Kanal-/Nachrichtenmonitor für unterstützte Ereignisse; kein stillschweigendes serverseitiges Chat-Archiv. |

**Browsergrenze:** Web Bluetooth und Web Serial sind nicht in allen Browsern verfügbar. Auf iOS ist eine funktionierende direkte Browseranbindung nicht vorauszusetzen; die Anwendung zeigt kompatible Alternativen und einen Hinweis auf den tatsächlich getesteten Unterstützungsstand.

## 4.3 Hop-Tester nach dem Funktionsprinzip von HopRadar

| ID | Prio | Anforderung |
|---|---|---|
| HOP-01 | M | Interaktive Auswahl eines Ziel-Repeaters auf der Karte oder aus einer durchsuchbaren Liste. |
| HOP-02 | M | Manuell definierbare geordnete Hop-Route; Reihenfolge sichtbar und vor dem Senden veränderbar. |
| HOP-03 | M | Zulässigkeit und technisch unterstützte Pfadlänge vor jedem Trace prüfen; keine unzulässigen Routen stillschweigend senden. |
| HOP-04 | M | Trace über **den eigenen verbundenen Node** auslösen, nicht über den zentralen Pi. |
| HOP-05 | M | Trace-Status differenzieren: vorbereitet, an Gerät übergeben, Antwort empfangen, Zeitüberschreitung, Protokollfehler, abgebrochen. |
| HOP-06 | M | Vorhandene Antwortdaten je Hop darstellen, insbesondere Reihenfolge und SNR, soweit das Protokoll diese liefert. |
| HOP-07 | M | Route und bestätigte Antworten auf der Live-Karte darstellen; unsichere Abschnitte deutlich kennzeichnen. |
| HOP-08 | M | Fehleranalyse mit technischen Hinweisen, ohne einen nicht nachgewiesenen defekten Repeater zu behaupten. |
| HOP-09 | M | Nutzerinitiierte Einzeltests; sichere Sperre gegen versehentliches mehrfaches Senden. |
| HOP-10 | M | Eigene Hop-Testhistorie im Browser: Zeitpunkt, gewählte Route, verfügbare Messwerte und Ergebnisstatus. |
| HOP-11 | S | Zwei oder mehr Tests für dieselbe Route gegenüberstellen, Änderungen zeitlich anzeigen. |
| HOP-12 | S | Empfangsergebnisse mehrerer ausdrücklich freigegebener Observer zu einem Test zuordnen. |
| HOP-13 | S | Ergebnisbericht als JSON/CSV und lesbarer Bericht zum Teilen, mit datensparsamer Voreinstellung. |
| HOP-14 | S | Getrennte Anzeige von Hin- und Rückweg, **nur** soweit technisch nachweisbare Daten vorliegen. |
| HOP-15 | K | Optionaler wiederholter Test mit einstellbarem Abstand, begrenzter Anzahl und Schutz vor übermäßiger Funkbelastung. |

**Abgrenzung zur bestehenden Planung:** Kartenlinien für tatsächlich gemessene Traces sind neu. Ein eigenständiger Geländeprofil-, Fresnel- und Reichweitenplaner wird **nicht** neu entwickelt; bei Bedarf wird zur vorhandenen Planung verlinkt.

## 4.4 Live-Pakete, Empfangsmonitor und Observer

| ID | Prio | Anforderung |
|---|---|---|
| RX-01 | M | Lokalen Ereignismonitor für vom Companion bereitgestellte Meldungen, Adverts, Trace-Antworten und Empfangslogs anbieten, sofern unterstützt. |
| RX-02 | M | Ereignisse nach Typ, Zeit, Quelle und Kennung filtern; Empfangsqualität nur anzeigen, wenn Messwerte tatsächlich vorhanden sind. |
| RX-03 | M | Öffentliche, freigegebene Observer-Daten über eine dokumentierte Server-Schnittstelle aufnehmen. |
| RX-04 | M | Je Beobachtung Observer-Kennung, Empfangszeit, Pakettyp, verfügbare Signalwerte, Herkunft und Verarbeitungsstatus speichern. |
| RX-05 | M | Mehrfach beobachtete Pakete zusammenführen, ohne die einzelnen Observer-Perspektiven zu verlieren. |
| RX-06 | M | Kein automatisches Entschlüsseln, Speichern oder Veröffentlichen privater Nachrichteninhalte oder privater Schlüssel. |
| RX-07 | S | Pausieren, Zeitraumauswahl, aggregierte Statistiken und nachvollziehbarer Paket-Detaildialog. |
| RX-08 | S | Import zuvor aufgezeichneter, zulässiger Testdaten für Reproduktion und Fehlerdiagnose. |
| RX-09 | S | Observer-Qualität, letzte Meldung, Verfügbarkeit der Datenverbindung und Datenlücken anzeigen. |

## 4.5 Repeater, Karten und Netzwerkanalyse

| ID | Prio | Anforderung |
|---|---|---|
| NET-01 | M | Eine **beobachtete** Netzkarte mit bekannten Repeatern, Room Servern, Companions und Observern darstellen. |
| NET-02 | M | Stationstypen, Zeitfenster und Datenquellen filtern; unbestätigte Positionen nicht als präzise Standorte ausgeben. |
| NET-03 | M | Pro Station eine Detailansicht mit letzter Beobachtung, Quellen, verfügbaren Empfangswerten und eindeutiger Datenherkunft. |
| NET-04 | M | „Zuletzt gesehen“ von „online“ unterscheiden; nicht gemeldete Stationen nicht pauschal als ausgefallen deklarieren. |
| NET-05 | S | Zeitlicher Verlauf der beobachteten Aktivität, RSSI/SNR und Observer-Vergleich. |
| NET-06 | S | Sichtbare Kennzeichnung, ob ein Streckenabschnitt durch Trace bestätigt oder lediglich aus Beobachtungen abgeleitet ist. |
| NET-07 | S | Öffentliche Karte ohne persönliche Inhalte; Funktionen der bestehenden Planung lediglich verlinken bzw. über definierte Schnittstellen anbinden. |

## 4.6 Regionen, Scopes und Routing

| ID | Prio | Anforderung |
|---|---|---|
| ROUTE-01 | M | Unterstützte MeshCore-Pakettypen und Routing-/Transportmerkmale gemäß der jeweiligen Protokollversion dekodieren. |
| ROUTE-02 | M | Beobachtbare Scopes/Transportcodes erfassen und mit Herkunftsangabe auswerten. |
| ROUTE-03 | M | Bekannte Repeater und dokumentierte Hash-Zuordnungen anzeigen; Mehrdeutigkeit und Kollisionen kenntlich machen. |
| ROUTE-04 | M | Paketbeobachtungen nach Scope, Repeater und Observer filtern. |
| ROUTE-05 | S | Beobachtete Weiterleitung mit **separat und berechtigt erfasster** Soll-Konfiguration vergleichen. |
| ROUTE-06 | S | Warnungen über mögliche Fehlkonfigurationen als **Hinweis**, nicht als unbelegte Tatsache, formulieren. |
| ROUTE-07 | S | Diagnosebericht „Warum wird das Paket außerhalb meines Bereichs nicht beobachtet?“ aus Trace- und Observer-Belegen generieren. |

Ein empfangenes Funkpaket offenbart nicht zuverlässig die vollständige Regions- und Repeaterkonfiguration fremder Stationen. Der Analyzer darf das nicht suggerieren.

## 4.7 Raspberry Pi, Hessen-Testbot und optionaler Gateway

| ID | Prio | Anforderung |
|---|---|---|
| PI-01 | M | Der bereits laufende Hessen-Testbot muss beim Rollout weiterarbeiten; **keine ungeplante Umstellung oder Neuinstallation**. |
| PI-02 | M | Nur **ein kontrollierter Besitzer** verwaltet die serielle Verbindung zum Pi-Node. Zwei unabhängig konkurrierende Prozesse auf demselben seriellen Port sind ausgeschlossen. |
| PI-03 | M | Vor einer Integration werden vorhandener Bot-Code, Zugriffsmodell, Geräteschnittstelle und Firmwareversion geprüft. |
| PI-04 | M | Die Integration erfolgt über eine gemeinsame Zugriffsschicht, ein Bot-internes Ereignisinterface oder einen einzeln gestarteten Broker mit geordneter Befehlswarteschlange. Die konkrete Variante wird nach Ist-Aufnahme festgelegt. |
| PI-05 | M | Der Gateway liefert zunächst nur autorisierte, datensparsame Status- und Ereignisinformationen; standardmäßig **keine öffentliche Sendemöglichkeit**. |
| PI-06 | M | Bei Ausfall von Apache, API oder Internet arbeitet der Hessen-Testbot lokal unverändert weiter. |
| PI-07 | M | Jede Erweiterung besitzt Rückbauoption, Protokollierung und einen erfolgreichen Test auf Ping-/Help-/Bot-Funktionen. |
| PI-08 | S | Sichere, vom Pi nach außen initiierte TLS-Verbindung zur Server-API; keine pauschale eingehende Portfreigabe am Pi erforderlich. |
| PI-09 | S | Administratoren können freigegebene Pi-Messdaten separat von Benutzer-Messungen sehen. |
| PI-10 | K | Administrative aktive Testanforderungen am Pi nur mit gesonderter Freigabe, Berechtigung, Warteschlange, Rate-Limit und sichtbarem Messstandort. |

**Betriebsgrundsatz:** Der Pi wird **nicht** zur verpflichtenden Vermittlungsstation aller Benutzer. Ein Trace vom Pi aus misst die Funkbedingungen am Pi und kann einen lokalen Trace am Standort des Besuchers nicht ersetzen.

## 4.8 Nachrichtentests, Chat und Geräteeinstellungen

| ID | Prio | Anforderung |
|---|---|---|
| TEST-01 | M | Lokale Anzeige vorhandener Kontakte und empfangener Ereignisse, soweit die jeweilige Companion-Firmware sie liefert. |
| TEST-02 | S | Optional ein bewusst ausgelöster, eindeutig markierter Testversand über den eigenen Node an einen vorgesehenen Testkontakt/Kanal. |
| TEST-03 | S | Test-ID, lokaler Versandstatus, gegebenenfalls bestätigter Empfang und externe Observer-Beobachtungen getrennt darstellen. |
| TEST-04 | S | Lokale Kanalansicht und manuelles Senden nach ausdrücklicher Freigabe; keine Veröffentlichung vertraulicher Nachrichten in der zentralen Netzkarte. |
| TEST-05 | S | Node-Funkparameter **lesend** anzeigen, einschließlich Frequenz/Bandbreite/Spreading Factor/Coding Rate, soweit verfügbar. |
| TEST-06 | K | Änderungen an Node-Parametern nur in einem gesonderten Expertenmodus mit Bestätigung, zulässiger Werteprüfung, Backup und klarer Warnung. Keine automatischen „Reparatur“-Einstellungen. |

## 4.9 Historie, Diagnoseberichte und Datenaustausch

| ID | Prio | Anforderung |
|---|---|---|
| DATA-01 | M | Verlauf lokaler Tests vom zentralen Observer-Archiv logisch und technisch trennen. |
| DATA-02 | M | Zeitangaben eindeutig einschließlich Zeitzone speichern und korrekt in der Oberfläche darstellen. |
| DATA-03 | M | Bei jedem Ergebnis Quelle, Messzeit, Unsicherheit und verwendete Firmware-/Protokollversion hinterlegen, soweit bekannt. |
| DATA-04 | S | Testhistorie nach Route, Zeitraum, Node/Observer und Erfolgskriterium durchsuchen. |
| DATA-05 | S | Freigegebene Daten und aggregierte Statistiken per dokumentierter REST-API und CSV/JSON bereitstellen. |
| DATA-06 | S | Exportierte Diagnoseberichte enthalten keine geheimen Schlüssel und standardmäßig keine persönlichen Nachrichteninhalte. |
| DATA-07 | S | Aufbewahrungs- und Löschfristen für zentrale Daten administrierbar machen. Konkrete Werte vor Produktivbetrieb festlegen. |

# 5. Technische Architektur und Schnittstellen

## 5.1 Systemkomponenten

| Baustein | Umsetzung / Aufgabe |
|---|---|
| Browser-Frontend | React + TypeScript + Vite als **festgelegter R1-Stack**; lokale Node-Verbindung, Karten, Trace-Steuerung, Diagnose. |
| Lokaler MeshCore-Adapter | Offizielle `meshcore.js`-Bibliothek, soweit mit der eingesetzten Firmware kompatibel; BLE und Web Serial. |
| Web-Einstieg | **Produktiver Apache unter KeyHelp**; statisches Frontend auf eigener KeyHelp-Subdomain, HTTPS, domainspezifischer Reverse Proxy nur nach Serverprüfung. |
| Analyzer-Backend | **Go** als verbindliche R1-Umsetzung, eigenständiger abgesicherter REST-/WebSocket-Dienst, getrennt von KeyHelp/Apache; dauerhaft laufender Dienst nur bei geklärter Berechtigung. |
| Datenbank | **MariaDB/MySQL** als verbindliche R1-Datenbank (Migrationen/Backup außerhalb des Webroots); frühere SQLite-Aussage überholt. |
| Observer-Eingang | MQTT und/oder abgesicherte HTTPS-Ingest-API; konkretes Nachrichtenschema dokumentieren und versionieren. |
| Pi-Integration | Separater, lokal laufender Adapter am bestehenden Bot-Prozess oder kontrollierter gemeinsamer Gerätezugriff. |
| Netzkarte | Kartenbibliothek wie Leaflet/MapLibre; geeignet lizenzierter Karten-/Tile-Dienst. |
| Betrieb | Native Go-Service-Anleitung bei geeigneten Serverrechten; Docker Compose verbindlich nur für **Entwicklung/Tests**, auf KeyHelp optional; automatisiertes Backup und Updateverfahren. |

**Wichtig:** Apache allein stellt keinen dauerhaft laufenden Analyzer-Prozess, MQTT-Subscriber, WebSocket-Backend oder eine Datenbank bereit. Für die vollständige zentrale Analyse müssen entsprechende Ausführungs- und Speicherressourcen vorhanden sein. Eine statische Apache-Installation reicht lediglich für die browserlokalen Funktionen aus.

## 5.2 Vorgesehene Kommunikationswege

| Weg | Ursprung und Ablauf | Servernutzung |
|---|---|---|
| **A: Persönlicher Hop-Test** | Browser → BLE/USB → eigener Companion-Node → MeshCore-Funknetz | Keine notwendig; Übermittlung eines Testberichts nur nach freiwilliger Freigabe. |
| **B: Öffentliche Netzanalyse** | Freigegebener Observer → MQTT/TLS oder HTTPS → Analyzer-Backend → Datenbank | Apache stellt HTTPS bereit und leitet bei Bedarf API-/WebSocket-Anfragen an den Backend-Dienst weiter. |
| **C: Vorhandener Hessen-Testbot** | Angeschlossener Node → gemeinsam koordinierter Gerätezugriff → Pi-Adapter → ausgehende TLS-Verbindung | Nur explizit freigegebene Mess-/Statusdaten; keine öffentliche Fernsteuerung. |

Der Browser kann persönliche Funkdaten auch dann lokal auswerten, wenn keine zentralen Beobachter erreichbar sind. Umgekehrt erlaubt eine öffentliche Karte keinen Zugriff auf den Node des Besuchers.

## 5.3 Schnittstellenverträge

- **Lokale Geräteschnittstelle:** Verbindung, Capabilities, Kontakte, Adverts, eingehende Ereignisse, Trace-Anfrage und Trace-Antwort; Protokoll- und Firmwareversion prüfen.
- **Observer-Ingest:** signierter/authentifizierter Sender, Quellenkennung, Zeitstempel, Originalbeobachtung, optionale Funkwerte, eindeutiges Schema, Duplikat-Erkennung und Rückweisung fehlerhafter Daten.
- **Pi-Gateway:** explizite Ereignisfreigabe, keine Schlüsselübertragung, Zustandsmeldung des Gateways, Wiederhol-/Pufferverhalten bei Serverausfall und einheitliche Gerätewarteschlange.
- **Öffentliche API:** ausschließlich freigegebene Netzmetadaten und Aggregate; Filter nach Zeitraum, Region und Observer; Rate-Limit und Datenherkunft.
- **Administrator-API:** Authentifizierung, Rollenprüfung, Protokollierung, Quellenfreigabe, Löschvorgänge und Konfigurationsverwaltung.

## 5.4 Datenmodell – Mindestobjekte

| Objekt | Wesentliche Inhalte |
|---|---|
| Station | Typ, öffentliche Kennung bzw. datensparsame Referenz, veröffentlichte Position optional, Metadatenherkunft. |
| Observer | Eindeutige Quelle, Einwilligung/Freigabe, Empfangsstatus, zuletzt eingegangenes Ereignis. |
| Paketbeobachtung | Beobachter, Empfangszeit, Paketmerkmal, Messwerte, Rohdatenreferenz nur falls zulässig. |
| Logisches Paket | Zusammengeführte Beobachtungen mit nachvollziehbarer, nicht als sicher behaupteter Zuordnung. |
| Trace-Test | Test-ID, Startpunkt/Node, Sollroute, Zeit, Rückmeldung, Timeout-/Fehlerstatus. |
| Trace-Hop | Reihenfolge, identifizierte Station soweit möglich, vorhandene SNR-Werte, Qualität der Zuordnung. |
| Regions-/Scope-Beobachtung | Scope/Transportcode, Version, Zeitpunkt, Beobachter und Interpretationsstand. |
| Audit-Ereignis | Administrative Aktion, Zeitpunkt, Ergebnis; keine Geheimnisse im Log. |

# 6. Datenschutz, IT-Sicherheit und Funkregeln

1. **Datenminimierung:** Zentral nur erheben, was für öffentliche Netzanalyse erforderlich und freigegeben ist. Persönliche Kontakte, Nachrichten, Positionsdaten und Schlüssel bleiben grundsätzlich lokal.
2. **Privacy by Default:** Kein automatischer Upload lokaler Node-Daten. Freigaben sind widerrufbar. Private Kanal- und Administratorschlüssel werden nicht an den Server übertragen.
3. **Klare Trennung:** Öffentliche Karte, persönliche lokale Diagnose und administrative Ansicht sind getrennte Berechtigungs- und Datenbereiche.
4. **Transportschutz:** HTTPS/TLS, gesicherter MQTT-Zugang, keine ungeschützten Management-Endpunkte. Secrets außerhalb des Quellcodes verwalten.
5. **Missbrauchsschutz:** Rate-Limits, Warteschlangen, Protokollprüfung und Freigabeverfahren für jede aktive Funkaktion – insbesondere für den Pi.
6. **Schutz fremder Daten:** Nur legitim bereitgestellte Quellen nutzen; keine stillschweigende Übernahme fremder Rohdaten und keine Veröffentlichung vertraulicher Kommunikationsinhalte.
7. **Standortschutz:** Koordinaten dürfen nicht allein aus indirekten Beobachtungen als exakt oder vom Betreiber freigegeben dargestellt werden.
8. **Löschen/Export:** Transparente Lösch- und Exportfunktionen nach rechtlich geprüfter Datenkategorie; Protokollierung notwendiger administrativer Eingriffe.
9. **Funkrecht:** Aktive Tests sparsam gestalten; Konfiguration und Nutzung müssen den für Standort/Frequenz geltenden gesetzlichen Vorgaben entsprechen. Keine pauschalen Leistungs- oder Duty-Cycle-Zusagen ohne konkrete Prüfung.
10. **Rechtsprüfung vor Veröffentlichung:** Datenschutzhinweise, Impressum, Aufbewahrung, Verantwortlichkeit und ggf. Einwilligungstexte für den tatsächlichen Produktivbetrieb gesondert prüfen.

# 7. Qualität, Betrieb und Bedienbarkeit

| ID | Kategorie | Muss-Anforderung / Prüfprinzip |
|---|---|---|
| Q-01 | Stabilität | Verbindungsabbruch eines Nodes führt nicht zum Absturz des Dashboards. |
| Q-02 | Bot-Betrieb | Hessen-Testbot funktioniert nach Einbindung weiterhin; keine dauerhafte serielle Port-Sperre durch den Analyzer. |
| Q-03 | Diagnoserichtigkeit | Keine Zustellbestätigung ohne passenden Protokollbeleg. Keine erfundene Offline-Markierung. |
| Q-04 | Sicherheit | Ohne Administratorrecht sind Pi-Sendefunktion, Quellenverwaltung und Konfigurationsänderung nicht zugänglich. |
| Q-05 | Datenintegrität | Observer-Beobachtungen behalten Herkunft und Zeit; Duplikate bleiben nachvollziehbar. |
| Q-06 | Wiederherstellung | Dokumentiertes Backup-/Restore-Verfahren für zentrale Konfiguration und Datenbank. |
| Q-07 | Updatefähigkeit | Festgelegte Abhängigkeiten, reproduzierbare Builds, dokumentierte Migrationen und Rollback-Plan. |
| Q-08 | Plattformen | Desktop und Smartphone responsiv; Verbindungsarten nur dort als verfügbar anzeigen, wo der Browser sie technisch anbietet. |
| Q-09 | Performance | Messbare Zielwerte für gleichzeitige Nutzer, Observer-Ereignisrate, Aktualisierung und Aufbewahrung **nach Kenntnis der Serverressourcen** im Lasttest festlegen. |
| Q-10 | Nachvollziehbarkeit | Jede Statistik zeigt Zeitfenster, Filter, Datenquelle und ggf. Abdeckungsgrenze. |
| Q-11 | Testbarkeit | Automatisierte Protokoll-/Parser-, API-, Rechte-, UI- und Integrationstests; Simulation ohne Funkhardware möglich. |
| Q-12 | Dokumentation | Installations-, Betriebs-, API-, Datenmodell-, Entwickler- und Anwenderdokumentation vollständig auf Deutsch; technische Quellen verlinken. |

# 8. Konkrete Abnahmetests

| Test-ID | Prüfung | Bestanden, wenn … |
|---|---|---|
| AT-01 | Aufruf über Apache | Startseite per HTTPS erreichbar ist und Frontend, API und WebSocket korrekt zusammenarbeiten. |
| AT-02 | Ohne Node | Öffentliche Ansicht / Demo verständlich funktioniert und keine reale Funkverbindung vorgetäuscht wird. |
| AT-03 | Lokaler Node | Unterstützter Node nach Benutzerfreigabe verbunden, Informationen ausgelesen und sauber getrennt werden kann. |
| AT-04 | Reale Hop-Route | Route manuell gewählt, technisch zulässige Trace-Anfrage ausgelöst und echte Antworten strukturiert dargestellt werden. |
| AT-05 | Keine Antwort | Timeout als nicht bestätigter Test statt „Repeater defekt“ oder „Zustellung erfolgreich“ erscheint. |
| AT-06 | Mehrere Observer | Dasselbe Ereignis mit getrennten Empfangswerten pro Observer erhalten bleibt und als mögliches Duplikat zugeordnet wird. |
| AT-07 | Fremde Daten | Privater Kanalinhalt, Schlüssel und persönliche Kontaktliste ohne Opt-in nicht am Backend ankommen. |
| AT-08 | Pi mit Bot | Vorher/nachher dieselben vorhandenen Bot-Testbefehle erfolgreich funktionieren und die Zugriffskoordination nachweisbar ist. |
| AT-09 | Pi offline | Bot ohne Analyzer-Verbindung lokal weiterläuft; Dashboard zeigt nur einen Gateway-/Datenquellenausfall. |
| AT-10 | Routingdiagnose | Scope-/Hash-Analyse Unsicherheiten anzeigt und keine unbekannten Repeater-Konfigurationen erfindet. |
| AT-11 | Fehlende Browser-API | Benutzer eine verständliche Meldung mit unterstützten Alternativen statt eines Absturzes erhält. |
| AT-12 | Rollenrechte | Öffentliche Besucher keinerlei serverseitige Funk-Sendebefehle oder Administrationsfunktionen auslösen können. |
| AT-13 | Historie/Export | Lokale Tests nur lokal vorhanden sind; Export nur bewusst erfolgt und keine geheimen Schlüssel enthält. |
| AT-14 | Backup/Restore | Gesicherte Konfiguration und Datenbank auf einer frischen Testumgebung korrekt wiederhergestellt werden können. |
| AT-15 | Unabhängigkeit | Die bestehenden Netzplanungswerkzeuge unverändert funktionieren und der neue Analyzer sie nicht ersetzt. |

**Freigaberegel:** Produktivabnahme erst nach dokumentiertem Bestehen aller Tests mit Muss-Priorität. Soll-/Kann-Funktionen werden je Entwicklungsphase gesondert abgenommen. Messergebnisse mit fehlender Datenbasis dürfen nicht durch geschätzte Erfolgswerte ersetzt werden.

# 9. Umsetzungsetappen und Liefergegenstände

## Etappe 0 – Ist-Aufnahme und technischer Nachweis

- Apache-Umgebung und Rechte dokumentieren; klären, ob API/WebSocket-Dienste dauerhaft betrieben werden können.
- Pi-Betrieb, Hessen-Testbot, genutzte Bibliotheken, seriellen Gerätepfad und Companion-Firmware **lesen, nicht verändern**.
- Kompatibilität der offiziellen MeshCore-Bibliotheken und Browser prüfen.
- **CoreScope als zuerst zu prüfende Pilotbasis** mit **liteScope** anhand tatsächlicher Funktionsabläufe, konkreter Upstream-Commits, Architektur, Import-/Anpassungsaufwand, Datenschutz und Lizenzen vergleichen; vorhandenen Code vor eigener Neuentwicklung berücksichtigen.
- **MeshCore Beacon** und **Mesh Health Check** als zusätzliche vorhandene Referenzen für zentrale Datenverarbeitung/Observer-Empfangsdiagnose inventarisieren. Aktive Observer/MQTT-/Pi-Integration bleibt nach R1-Freigabe für R2 gesperrt.
- **HopRadar-Funktionsabgleich** für lokalen Node, Kontakte, RX-Monitor, Karten-Trace, Hop-/SNR-Darstellung, Timeout, Historie und Vergleiche dokumentieren; nichts ohne belegte Quelllizenz kopieren. Bereits vorhandene MeshCore-Hessen-Funkplanung nicht duplizieren.
- Jedes vorgeschlagene neue Modul zuerst mit den vorhandenen Originalprojekten und den bereits implementierten Analyzer-Dateien vergleichen (Quelle/Commit, Feature, Lizenz, Wiederverwendungsentscheid und reproduzierbarer Test).
- Repräsentative echte Testdaten, Mock-Frames und Abnahmeszenarien bestimmen.

**Liefergegenstand:** Architekturentscheidung, verbindliche Kompatibilitätsmatrix und abgesicherter Integrationsplan.

## Etappe 1 – Eigenständiger lokaler Hop-Tester (MVP)

- Apache-Frontend, responsives Dashboard und deutschsprachige Nutzerführung.
- Node-Anbindung über unterstütztes BLE/USB, Kontaktübersicht, manuelle Routen, Trace, SNR-Ergebnis, lokaler Ereignismonitor.
- Lokale Historie und klarer Umgang mit Timeouts, Browserproblemen und nicht verfügbaren Daten.

**Liefergegenstand:** Nutzbarer Hop-Tester ohne Pi, Registrierung oder zentrale Observer.

## Etappe 2 – Zentraler Netz-Analyzer

- Separates Backend, Datenbank und freigegebene Observer-Aufnahme.
- Live-Pakete, Datenquellenverwaltung, beobachtete Netzkarte, Repeater-Detailseiten, Statistiken, Scope-/Routinganalyse.
- WebSocket-Livedaten, Basisschutz, Diagnosequalität und Datenherkunft.

**Liefergegenstand:** Zentral nutzbarer Analyzer, auch wenn ein einzelner Nutzer keinen Node verbunden hat.

## Etappe 3 – Sichere Pi-Integration

- Vorherigen Bot-Betrieb dokumentieren und sichern.
- Exklusiven seriellen Zugriff durch gemeinsam genutzten Dienst oder Bot-internen Adapter herstellen.
- Ausschließlich freigegebene Diagnosedaten übertragen, keine allgemeine öffentliche Node-Fernsteuerung.
- Ausfall- und Regressionstests für den Hessen-Testbot bestehen.

**Liefergegenstand:** Optionale weitere Messquelle mit unverändert funktionsfähigem Testbot.

## Etappe 4 – Erweiterungen und Veröffentlichung

- Zusammenführen lokaler Tests mit nachweislich passenden Observer-Messungen.
- Erweiterte Hop-Historie, Vergleich, Berichte, optionale Tests und API.
- Vollständige Open-Source-Veröffentlichung mit nachvollziehbaren Lizenzen, Build-Prozess und Dokumentation.

**Liefergegenstand:** Stabil veröffentlichte Version mit dokumentierter Wartung und Community-Beitragsverfahren.

# 10. Open Source, Quellcode und Lieferumfang

**Quellcode- und Lizenzentscheidung O-07 (noch nicht abgeschlossen):** CoreScope ist GPL-3.0-lizenziert (geltende Lizenz-/Copyrightdateien vor Import prüfen), liteScope nennt MIT, **MeshCore Beacon** ist AGPL-3.0; für **Mesh Health Check** ist die Übernahmeberechtigung anhand konkreter Lizenzdateien noch festzustellen. Die offiziellen Bibliotheken **meshcore.js** und **meshcore_py** sind vor Übernahme nach Version und Lizenz zu prüfen. **HopRadar** ist ausschließlich eine Funktionsreferenz, solange kein nutzbarer Quellcode mit geeigneter Lizenz nachgewiesen ist. Ein Fork, eine Codeübernahme und eine Kombination benötigen jeweils einen dokumentierten Quell-/Lizenz-/Kompatibilitätsentscheid; die Idee allein erlaubt keine unkontrollierte Quellcodefusion.

Das öffentliche Projekt muss liefern:

- vollständigen editierbaren Quellcode einschließlich Frontend, Backend, Pi-Adapter und Schemas;
- `README`, Lizenztexte, Herkunftshinweise, Installations- und Updateanleitungen;
- reproduzierbare Build-/Deploymentdateien für Apache-Reverse-Proxy und Hintergrunddienste;
- `example`-Konfigurationen ohne reale Schlüssel, keine eingecheckten Kennwörter;
- API-Spezifikation, Migrationsskripte, Demo-/Testdatensätze ohne persönliche Daten;
- automatisierte Tests, Sicherheitsmeldestelle, Changelog und Mitwirkungsrichtlinien;
- Dokumentation von Plattformgrenzen, Firmwareabhängigkeiten und bewusst nicht gelösten Fällen.

# 11. Noch verbindlich zu klärende Punkte

Die folgenden Punkte **dürfen nicht durch Annahmen ersetzt** werden und werden in Etappe 0 geprüft bzw. festgelegt:

| Nr. | Entscheidung / fehlende Information | Auswirkung |
|---|---|---|
| O-01 | Apache-Host: Betriebssystem, Root-/Shell-Zugriff, Reverse Proxy, HTTPS und dauerhafte Prozesse? | Auswahl der Backend- und Deploymentlösung. |
| O-02 | Pi: Modell/OS, bestehender Bot-Code, Geräteanbindung, Dienste und Firmwareversion des Nodes? | Sichere Integration ohne Unterbrechung des Testbots. |
| O-03 | Sollen weitere Community-Observer eigene Daten freiwillig einspeisen dürfen? Unter welcher Lizenz/Berechtigung? | Umfang und Qualität der zentralen Netzkarte. |
| O-04 | Welche zentralen Daten dürfen öffentlich sein, wie lange bleiben sie gespeichert? | Datenschutzkonzept, Datenbank und Löschroutine. |
| O-05 | Soll es Benutzerkonten geben oder ausschließlich lokale Tests plus Adminzugang? | Authentifizierung und Rechteverwaltung. |
| O-06 | Welche iOS-Browser/Geräte sollen als verbindliche Zielplattform getestet werden? | Native Unterstützung, Fallback oder spätere Companion-App. |
| O-07 | Welcher Originalcode wird übernommen und unter welcher endgültigen Projektlizenz veröffentlicht? | Rechtmäßige Open-Source-Veröffentlichung. |
| O-08 | Welche konkrete Datenlast und erwartete öffentliche Nutzung liegt vor? | Dimensionierung, Lasttest und Aufbewahrung. |
| O-09 | Wie sind die bereits vorhandenen Planungsseiten technisch integrierbar (Links, API, Datenstruktur)? | Vermeidung von Doppelentwicklung. |

# 12. Quellen- und Prüfgrundlage

**Projektvorgaben:** Aktuelles MeshCore-Hessen-Projektgespräch einschließlich Apache-Server, Raspberry Pi, bestehendem Hessen-Testbot, gewünschter Node-Verbindung, Hop-Test-Funktionen und bereits vorhandener Netzplanung; ergänzend der bereitgestellte Projektplan *MeshCore Hessen – Projektplan für die Informationsplattform*.

**Extern geprüfte technische Referenzen (Stand der Recherche: Oktober 2026):**

1. MeshCore – offizielle Dokumentation und Companion Protocol: https://docs.meshcore.io/companion_protocol/
2. MeshCore – Packet Format: https://docs.meshcore.io/packet_format/
3. Offizielle JavaScript-Bibliothek für BLE/Web Serial: https://github.com/meshcore-dev/meshcore.js
4. Offizielle Python-Bibliothek mit `send_trace()`: https://github.com/meshcore-dev/meshcore_py
5. HopRadar – öffentlich dokumentierter Funktionsumfang: https://hopradar.net/
6. CoreScope – zuerst zu prüfende Open-Source-Pilotbasis: https://github.com/Kpa-clawbot/CoreScope
7. liteScope – alternative Open-Source-Codebasis: https://github.com/RikoDEV/litescope
8. MeshCore Beacon – alternative Observer-/Serverarchitektur: https://github.com/MeshCore-Beacon/beacon-server und https://github.com/MeshCore-Beacon/beacon-web
9. Mesh Health Check – bestehende Empfangstestlogik: https://github.com/yellowcooln/meshcore-health-check
10. Apache HTTP Server 2.4 – WebSocket-Proxy: https://httpd.apache.org/docs/2.4/mod/mod_proxy_wstunnel.html
11. MDN – Web Bluetooth / Web Serial: https://developer.mozilla.org/en-US/docs/Web/API/Web_Bluetooth_API und https://developer.mozilla.org/en-US/docs/Web/API/Web_Serial_API
12. Bundesnetzagentur: https://www.bundesnetzagentur.de/

**Prüfhinweis:** Dieses Pflichtenheft legt Anforderungen und Prüfbedingungen fest. Es bestätigt weder die unbekannte aktuelle Firmware des Pi-Nodes noch das tatsächliche Verhalten des vorhandenen Bot-Codes oder des nicht direkt abrufbaren HessenMesh-Analyzers. Diese Nachweise sind ausdrücklich Gegenstand von Etappe 0.

### Konkretisierung RX-02/RX-07 (28.12.2026)

Der lokale RX-Pfadradar muss pro beobachtetem letztem Pfad-Hash und Hashbreite die Anzahl echter lokaler Empfangsbeobachtungen sowie vorhandene RSSI-/SNR-Messwerte (Anzahl, Minimum, Maximum, Mittelwert) anzeigen. Kombinierte Filter, sortierte Einzelbelege, sichtbare CSV-/JSON-Exporte und klare Puffer-/Zeitgrenzen sind Bestandteil des Datenwegs. Importierte, abgeleitete oder Demo-Ereignisse zählen nicht als echter RX-Empfang. Der letzte Hash ist kein Sender- oder Weiterleitungsbeweis. Die reale Hardwareabnahme bleibt offen. Der aktuelle Code- und Prüfstand steht in der [Integrationsmatrix](VERBINDLICHE_INTEGRATIONSMATRIX_2026-10-29.md).

### Konkretisierung UI/RX-02/DATA-04 – modulübergreifende Schnellsuche (28.12.2026)

Die eine Anwendung benötigt eine von jeder Hauptansicht erreichbare browserlokale Suche mit Kategorien für Kontakte, Paket-/Ereignismetadaten und Testhistorie. Treffer führen gezielt in die bereits vorhandenen Fachansichten; eine Auswahl ist wieder aufhebbar. Der lokale Suchdialog darf keine privaten Paketnutzdaten, Schlüssel oder zentralen Admin-Daten durchsuchen und keinen Suchbegriff oder Trefferbezeichner an den Server übertragen. Geschützte zentrale Daten werden weiterhin nur über entsprechend berechtigte Fachansichten durchsucht.

### Konkretisierung ROUTE-07 (28.12.2026)

Im geschützten zentralen Empfangsbereich wird für einen ausgewählten Health-Check ein datensparsamer Routingdiagnosebericht aus dem gespeicherten Testzeitfenster, ausdrücklich gewählten Ziel-Observern, vorhandenen öffentlichen Pfadbelegen und optional bewusst gegenübergestelltem lokalem Trace erzeugt. Eine fehlende oder widersprüchliche Beobachtung bleibt von einer bestätigten Beobachtung getrennt. Ein gleicher Trace-Tag und ein passendes Zeitfenster sind nur Zuordnungskandidaten; auch nach bewusster Auswahl ist keine gesicherte gemeinsame Paketidentität zu behaupten. Die Diagnose muss ohne freigegebene geografische Observerpositionen ausdrücklich auf die gewählte Zielgruppe beschränkt bleiben. Bericht und konkrete nächste Prüfhinweise müssen lokal als TXT/JSON exportierbar sein; keine automatische Funkübertragung, Änderung oder Veröffentlichung.

## Verbindlicher Restlücken- und Prüfstatus (28.12.2026)

Die nachweisbar fehlenden bzw. teilweise realisierten Einzelanforderungen der sechs Originalbereiche sind in [RESTLUECKEN_R1.md](RESTLUECKEN_R1.md) mit Quellbeleg, Code-Iststand, fehlender Funktion und konkreter Fortsetzung festgehalten. Sie sind weiterhin Bestandteil des Entwicklungsauftrags, soweit nicht ausdrücklich gesperrt. Die technische Verifikation von `6db7026914df8252f9106ce1866a1a0da26fff00` ([CI](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52347065644)) bestätigt die drei neu verbundenen Diagnosefunktionen, ersetzt aber weder die ausstehenden Code-Deltas noch die externe Abnahme.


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


## 31.12.2026 – verbindlicher Fortsetzungsstand

Die bisher fehlenden verbindlichen `main`-Vorgaben vom 28.12. einschließlich Betreiberentscheidung, konkreter Restarbeitsliste und Quellenlizenzprüfung wurden mit dem neueren PR-#7-Code zusammengeführt (`d2fed0c348fa07d1b3b89ad22b4ceaf2466cc8f3`, beide Parents im Commit). Gegenüber `main` fehlten anschließend keine Commits mehr. Keine Rücksetzung von Implementierung, Projektlizenz oder Schutzgrenzen; `main`, Produktionsserver, Pi und Testbot unverändert.

| Referenz / Restarbeit | Tatsächlich im Programm verbunden | Verbleibender Nachweis / Rest |
| --- | --- | --- |
| CoreScope / liteScope | Historische MIT-CoreScope-Header-/Pfad-Originalvektoren `592061ec` in `fixtures/corescope-public-original.json` praktisch gegen Go-Ingest und TypeScript-Decoder geprüft; bewusst strengere Pfadgrenzprüfung. Bereits integrierte VCR-Wiedergabe, Paketdetails und liteScope-MIT-Bausteine erhalten. Lokale geografische Stationsanalyse, eigene Paketdecoder-, RF- und Hashmatrix-Arbeitsbereiche. | Vollständiger Vergleich aller zulässigen Originaltestfälle und Bedienabläufe, insbesondere vollständige Langzeit-VCR-Aufzeichnung. Kein unklar lizenzierter liteScope-Go-Decoder. |
| CoreScope / Beacon – RF, REST-04/05 | `d896b0bb`: rollierende gemeldete TX-Anteile aus durchgehend plausiblen kumulativen MQTT-Zählern (30–60 Minuten), getrennt pro autorisierter Brokerquelle, Staleness, Neustart/Profilwechsel/Grenzen; exakte geografische Verknüpfung eines eindeutigen gültigen Intervalls mit bestätigtem Standort. | Reale flächendeckende RF- und Standortdaten, tatsächliche Mehrbroker-Last-/Reconnect-/Ausfallabnahme; kein regulatorischer Duty-Cycle-Nachweis, keine Geräteauthentizität allein aus Topic. |
| CoreScope / MHC – REST-01 | `ac0a7d8f`: Vergleich exakter öffentlicher Scope-Namen pro Repeater, Zeitfenster, Konflikte zwischen Quellen und getrennte Wildcard-Auswertung. Keine Zuordnung nicht belegter historischer Groß-/Kleinschreibung. | Selbstdeklaration ist kein signierter Repeater-Konfigurations- oder Weiterleitungsnachweis; reale autorisierte Deklarations- und Empfangsdaten. Vorhandene MHC-Sitzungen, HMAC-Testkanal, Zielkatalog, Pfadkorrelation und Berichte bleiben erhalten; reale Testkanal-/Hardwareabnahme und kompletter historischer MIT-Funktionsabgleich fehlen. |
| SDKs / REST-06 | `7ccde80e`: LPP Typ 122 (vorzeichenbehafteter 24-Bit-Wert/1000) und vorzeichenlose Helligkeit Typ 101; dieselben MIT-Referenzvektoren mit tatsächlichem `meshcore_py` und TypeScript geprüft. | Polyline 240 ohne vollständig belegte Kodierung weiterhin unsupported; keine Behauptung vollständiger Protokollparität. |
| Raspberry Pi / Gateway | `ac0a7d8f` und `03373a72`: tatsächliche SDK-RX-Ereignisse über isolierten `MessageReader` und `EventDispatcher`, explizite Subscription/Stop/Fehlerstopp und gemeinsamer synthetischer MQTT-Ingest-Vertrag zum tatsächlichen Go/MariaDB-Empfangspfad. Standardmäßig kein Abonnement. | Externer eigenständiger Gateway-Prozess mit administrierter, serverseitig widerrufbarer Aktivierung, geprüftem TLS-Transport und realem USB-Gerät fehlt; keine Änderung des produktiven Pi/Testbots. Keine automatische Funkaktion. |
| HopRadar / HessenMesh Analyzer | Lokaler RX-, Hop-/Trace-, Geräte-/Nachbar-/Telemetrie-, Karten- und Verlaufscode erhalten; getrennte Analysearbeitsbereiche und geografische Auswertung. | Vollständiger tatsächlicher Live-Ansichten-Abgleich (HessenMesh: https://analyzer.hessenmesh.de/), keine bestätigte Quellcodefreigabe. Live-Inspektion unter der ausschließlich GitHub-basierten Arbeitsvorgabe nicht ausgeführt. Reale USB/BLE-/Funkmessung offen. REST-07 automatische Wiederholung nicht freigegeben. |
| Admin | Geschützte vorhandene MQTT/Observer-Konfiguration und Analysearbeitsbereiche behalten; Statusaufnahme nur mit bestehender expliziter Autorisierung, keine öffentliche Aktivierung. | Vollständiger individueller Aktivierungs-/Abschalt-/Statusnachweis für alle zentralen Module einschließlich späterem Gateway; keine Produktivaktivierung erfolgt. |
| Design / Screenshots | `221a065e`: kompakte und gruppierte Desktop-Icon-Navigation, fest positionierter Kurzstatus, 4-/3-spaltige Mobilnavigation ohne horizontales Scrollen; Tabellenlayout für RF-/Scope-Berichte; Hell/Dunkel und Original-Logos. [163 Chromium-PNGs](images/design-20261231/README.md) aus exakt diesem UI-Quellstand, synthetische Quellen. Die sieben folgenden Ansichten wurden zusätzlich einzeln geöffnet: Dashboard mobil hell und Desktop dunkel, Netzkarte Desktop hell, RF-Analyse mobil dunkel, RF-Status Desktop, Scope-Selbstberichte Desktop dunkel und manueller Decoder mobil dunkel. | Vollständige manuelle Einzelabnahme aller Bilder und alle noch nicht gesondert aufgenommenen Unterdialoge. Keine tatsächlichen Funkdaten in den Aufnahmen. |
| Abnahme | [R1-Verifikation 52950846220](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52950846220), Quellcommit `03373a72f3fab774b479a6b576cddd3080ff8683`: 447/447 Unit-Tests (101 Dateien), 211/211 ausgeführte Playwright-Tests (drei bewusst ausgelassene doppelte Mobil-Projektläufe der gezielt auf 320/390/700 px gesetzten Desktop-Viewport-Tests), 4/4 Compose-TLS- und 4/4 isolierte offizielle Python-SDK-Tests erfolgreich. TypeScript/Vite, XAMPP-Build, Go-Race, Vet, govulncheck, npm-Audit (0 Schwachstellen) und echter MariaDB-Backup/Restore (19 Tabellen, Schema 25) erfolgreich. | Reale Hardware, echte SMTP-Zustellung, produktive Mehrbroker-/Last-/Ausfall- sowie KeyHelp-/XAMPP-Serverabnahme und vollständiger Einzelfunktions-Paritätsnachweis offen. PR #7 bleibt Draft. |

`main`-Pflichtenheft und die alten Nachweise bleiben nachvollziehbar erhalten. Aktuelle offene Punkte sind nicht allein aus einer fehlenden Hardwareabnahme abzuleiten; fehlende Implementierung und externe Prüfung werden getrennt geführt. Keine vollständige Fertigmeldung.


### 01.01.2027 – weitere Integration und aktueller Nachweis

Direkter geschützter HTTPS-Observer-Gateway-Datenweg (ohne MQTT), unabhängiges zentrales Node-/Observer-/Regionsverzeichnis, tatsächliche gerichtete Pfadfolgen, gemeinsame regionsübergreifende Pfadabschnitte, absolute UTC-VCR-Zeitbereiche, offizielle TRACE-Ziel-/SNR-Trennung und regionale Signal-/Empfangsverteilungen in der Anwendung ergänzt. Ausschließlich freigegebene Metadaten; keine Änderung des laufenden Pi/Testbots. Keine tatsächliche Funk-/Hardwareabnahme.

[R1-Verifikation 53200476962](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53200476962), Quellcommit `d5aa0d2e40f27451c42b8b6dd5adc6d05c8d9aeb`: 468/468 Unit-Tests (105 Dateien), 217/217 ausgeführte Playwright-Tests (3 begründete Viewport-Doppelungen ausgelassen), 4/4 Compose-TLS- und 6/6 isolierte SDK-/HTTPS-Gateway-Tests erfolgreich. TypeScript/Vite, XAMPP-Build, Go-Race, Vet, govulncheck, npm-Audit (0 Schwachstellen) und MariaDB-Backup/Restore (19 Tabellen, Schema 27) erfolgreich.

[185 Chromium-Aufnahmen](images/design-20270101/README.md) aus [Designworkflow 53200476967](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53200476967), Quellcommit `d5aa0d2e40f27451c42b8b6dd5adc6d05c8d9aeb`. Synthetische Daten oder leere Ansichten; keine vollständige manuelle Einzelabnahme. Die Regionsansicht wurde zwar im Workflow getestet, aber ihr PNG-Glob fehlte bei der Archivierung; im nächsten Lauf wird dieser ausdrücklich mitgesichert.

Die nächsten Codeänderungen ergänzen historische MIT-Originalvektoren und die regionale Pfadtyp-/Hashbreitenverteilung; externe Abnahmen und vollständige Funktionsparität bleiben getrennt offen.


### 01.01.2027 – regionaler Pfad-/Verkehrsvergleich

Zusätzliche historische MIT-CoreScope-Originalvektoren, ein gemeinsamer TRACE-Byteabschnittsvertrag, regionale Hashbreiten-/Pfadlängen- und Mehrbyteanteile, regionsübergreifende UTC-Zeitreihe/Heatmap, begrenzte Regionalvergleiche und CSV sowie mobile TRACE-Karten vollständig technisch geprüft.

[R1-Verifikation 53202019249](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53202019249), Quellcommit `128485583fe3abfa9b10ae2aa07b2e09cb29676b`: 478/478 Unit-Tests (105 Dateien), 217/217 ausgeführte Playwright-Tests, 4/4 Compose-TLS- und 6/6 SDK-/HTTPS-Gateway-Tests erfolgreich. TypeScript/Vite, XAMPP-Build, Go-Race, Vet, govulncheck, npm-Audit und MariaDB-Backup/Restore erfolgreich.

[193 Chromium-Aufnahmen](images/design-20270101-traffic/README.md) aus [Designworkflow 53202019266](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53202019266), exakt Quellcommit `128485583fe3abfa9b10ae2aa07b2e09cb29676b`. Synthetische Daten oder leere Ansichten; vollständige manuelle Einzelabnahme ausstehend.

Serverweite ADVERT-Rangliste mit Region und getrennten Routingarten wird im nächsten Codeprüflauf nachgewiesen. Keine vollständige Gesamtparitäts- oder externe Abnahme.


### 01.01.2027 – exakte ADVERT-Rangliste und Scope-Verknüpfung

Serverweite, nach Flood/Direkt/Gesamt sortierte signaturgeprüfte ADVERT-Empfangsrangliste mit Regionsfilter, Raten/CSV und Node-Drilldown. Repeater-Detail bindet die bereits vorhandenen autorisierten MQTT-Selbstdeklarationen über exakten Repeater-Filter ein; beide Wildcard-Schreibweisen unterstützt. Keine private Nachrichtenauswertung.

[R1-Verifikation 53202954802](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53202954802), Quellcommit `cf02cd8ca284f6727796e151a67ec9283480f979`: 479/479 Unit-Tests (106 Dateien), 219/219 ausgeführte Playwright-Tests, 4/4 Compose-TLS- und 6/6 SDK-/HTTPS-Gateway-Tests erfolgreich. TypeScript/Vite, XAMPP-Build, Go-Race, Vet, govulncheck, npm-Audit und MariaDB-Backup/Restore (19 Tabellen, Schema 27) erfolgreich.

[197 Chromium-Aufnahmen](images/design-20270101-rankings/README.md) aus [Designworkflow 53202954800](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53202954800), Quellcommit `cf02cd8ca284f6727796e151a67ec9283480f979`. Synthetische Daten oder leere Ansichten; vollständige manuelle Einzelabnahme ausstehend.

Weitere globale Signal- und Node-Rollenstatistik im folgenden Stand. Keine vollständige Gesamtparität oder externe Funkabnahme.


### 01.01.2027 – globale Signal- und Rollenstatistik

Globale und einzelne regionale RSSI-/SNR-Verteilungen, echte Stundenstichproben/-mittel, Lückenanzeige und CSV, globale exakt deduplizierte Frame-/Observer-/Regionsgruppen und Node-Rollen nach jüngstem signaturgeprüftem ADVERT. Mobile UTC-Heatmap vollständig technisch geprüft.

[R1-Verifikation 53203943729](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53203943729), Quellcommit `7586031adde4bf82efc145a7f4841f84654fbbab`: 480/480 Unit-Tests (106 Dateien), 219/219 ausgeführte Playwright-Tests, 4/4 Compose-TLS- und 6/6 SDK-/HTTPS-Gateway-Tests erfolgreich. TypeScript/Vite, XAMPP-Build, Go-Race, Vet, govulncheck, npm-Audit und MariaDB-Backup/Restore (19 Tabellen, Schema 27) erfolgreich.

[201 Chromium-Aufnahmen](images/design-20270101-signals/README.md) aus [Designworkflow 53203943755](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53203943755), Quellcommit `7586031adde4bf82efc145a7f4841f84654fbbab`. Synthetische Daten oder leere Ansichten; vollständige manuelle Einzelabnahme ausstehend.

Observer-Rangliste über alle Regionen und weitere historische MIT-ADVERT-Decoder-Testvektoren werden im folgenden Stand geprüft; vollständige Gesamtparität und externe Abnahme nicht behauptet.

**Fortsetzung 01.01.2027 – liteScope Kartenbedienung:** Die geschützte ADVERT-Karte nutzt Rollenfarben, gruppiert nahe dargestellte Punkte dynamisch nach Zoomstufe, zeigt tatsächliche Mitglieder mit öffentlichem Schlüsselpräfix, ermöglicht rollen-/präfixbezogene Filterung und verknüpft bestehende Knotendetails in beide Richtungen. Keine abgeleiteten Standorte, keine erfundene Hashbreite, keine unaufgeforderten externen Kacheln. Originalvergleich und Tests im [Upstream-Inventar](UPSTREAM_VOLLINVENTAR_2026-10-30.md); neuer Prüflauf noch erforderlich.

Die historische Paketkarte im geschützten Empfangsvergleich zeigt ausschließlich vor dem Anker gespeicherte signierte ADVERT-Orte eindeutiger vollständiger Präfixkandidaten und verknüpft diese mit dem exakten Empfangsbeleg. Keine TRACE-Zielpunkte als tatsächlich durchlaufene Route, keine Funkstreckenbehauptung. Prüfregressionen in Go, TypeScript und Chromium hinzugefügt.

Die lokale VCR-Aufzeichnung kann als eigener, ausdrücklich gestarteter Recorder bis zu 20.000 neue Companion-Ereignisse bzw. 12 MB technischer Metadaten über Ansichtswechsel hinweg sammeln, an der Grenze kontrolliert stoppen, als separates JSON-Archiv exportieren und vollständig innerhalb der Grenze wiedergeben. Der normale Monitorpuffer bleibt getrennt; keine Speicherung ohne bewussten Export, keine privaten Inhalte oder automatische Funkaktion. Unit- und Browserregressionen hinzugefügt.


## 02.01.2027 – Sicherheitsnachtrag und erste Administration

[Verbindlicher Prüfnachweis](SICHERHEIT_2027-01-02_NACHWEIS.md) zum Quellcommit `4d868e792fbbf2bdb054271b45fe99de0f602b3c`: einmalige, auditierte CLI-Erstanlage; versteckte öffentliche Admin-Navigation; getrennte Transport-/WebSocket-Limits; SMTP- und CodeQL-Korrekturen; aktuelle Secret-Inventur. 498/498 Unit-, 225/225 Browser-, 4/4 Compose-TLS- und 6/6 SDK-Tests erfolgreich, Go-Race/Vet/govulncheck, MariaDB-Backup/Restore und CodeQL erfolgreich. [217 neue Screenshots](images/design-20270102-security/README.md). Produktive Edge-/DDoS-/KeyHelp-/SMTP-/Hardware- und unabhängige Sicherheitsabnahme bleiben ausdrücklich offen.


## Passkeys und WAF (02.01.2027)

Quellcommit `0787fd23b0c98aa3e1578d6786b428946b31f384`. [R1-Verifikation](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53282114964): **500/500 Unit-Tests** in 110 Dateien, **227/227 ausgeführte Playwright-Tests** (drei weitere übersprungen), 4/4 Compose-TLS- und 6/6 SDK-Gateway-Tests. Go-Race, Vet, govulncheck, npm-Audit, Secret-Scan und MariaDB-Backup/Restore (21 Tabellen, Schema 28) erfolgreich. [CodeQL](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53282114958): 0 Befunde für Go und JavaScript/TypeScript. [Isolierte WAF-Prüfung](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53282114987): offizielles OWASP CRS-Containerimage, festgeschriebener SHA-256-Digest, harmlose GET-/PUT-Anfragen durchgelassen, nicht erlaubtes PATCH mit 403 blockiert.

Backend: echter kryptografischer WebAuthn-Test mit synthetischem P-256-Schlüssel, MariaDB, registrierten öffentlichen Schlüsseln, Pflichtprüfung nach E-Mail-OTP, falscher UV, falscher Signatur, fremder RP/Origin, Wiederholungsversuch, Sitzungswiderruf und expliziter Offline-Recovery. Frontend: tatsächliche Chromium-WebAuthn-Registrierung und Signatur mit virtuellem CTAP2-Authenticator auf Desktop und Smartphone, separat mit simulierten REST-Antworten; kein gemeinsamer physischer Schlüssel-/Produktiv-SMTP-Test. [Einrichtungs- und Betriebsdokumentation](PASSKEYS_UND_WAF.md).

Passkey-Unterstützung ist integriert; vor produktivem Betrieb alle Admin-Konten mit je zwei Schlüsseln ausstatten. Die anfängliche Anmeldung ohne registrierte Schlüssel bleibt für die Erstanlage/Wiederherstellung erforderlich. WAF-/Origin-Konfigurationsmuster sind im Repository, nicht auf realem KeyHelp/Contabo aktiviert. Vorgelagerter volumetrischer DDoS-Schutz, reale Hardware-/SMTP-/Hosting-Abnahme und unabhängige Sicherheits-/Lastprüfung bleiben offen. Kein Eingriff am Testbot oder Pi.

[225 aktuelle echte Chromium-Aufnahmen](images/design-20270102-passkeys/README.md): 217 aus dem [vollständigen Designlauf](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53282114943), acht Passkey-Aufnahmen aus dem [gezielten zweiten Browserlauf](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53282868312), zwei Tests erfolgreich; unveränderter Anwendungscode, lediglich Screenshot-Test mit reduzierten Animationen. Acht Passkey-Aufnahmen und aktualisierte Adminübersicht visuell kontrolliert; übrige 216 Aufnahmen nicht einzeln erneut manuell abgenommen.
