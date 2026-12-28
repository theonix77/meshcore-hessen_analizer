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
