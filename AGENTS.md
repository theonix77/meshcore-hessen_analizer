**VERBINDLICHER FOLGEAUFTRAG 31.10.2026 – VOLLSTÄNDIGER SOLL-IST-ABGLEICH UND RESTINTEGRATION ALLER SECHS REFERENZEN:** [docs/CODEX_FUNKTIONSPARITAET_GESAMTPRUEFUNG_2026-10-31.md](docs/CODEX_FUNKTIONSPARITAET_GESAMTPRUEFUNG_2026-10-31.md). Originalfunktionen einzeln gegen den Analyzer prüfen, alle verbliebenen zulässigen Funktionslücken vollständig programmieren und danach technische Gesamtprüfungen durchführen. **Nur GitHub-Integration verwenden; keine Browser-/Terminal-/lokalen Datei-/Testwerkzeuge, auch nicht zum Lesen eines Anhangs.** PR #7 bleibt Draft; `main`, Pi, TestBot und Produktivsysteme bleiben unverändert. Die verbindlichen Datenschutz-, Sicherheits-, Lizenz- und Betreibergrenzen gelten weiterhin.

**VERBINDLICHE NEUE PRIORITÄT 1 (30.10.2026) – VOLLSTÄNDIGE FUNKTIONSINTEGRATION VOR NICHTKRITISCHEN EINZELBUGFIXES:** [docs/CODEX_PRIORITAET_1_VOLLINTEGRATION_2026-10-30.md](docs/CODEX_PRIORITAET_1_VOLLINTEGRATION_2026-10-30.md). Alle sechs Referenzbereiche funktionsvollständig in die bestehende Anwendung integrieren, keine vorzeitigen Teilabschlüsse. **Ausschließlich GitHub-Integration verwenden: keine lokale Arbeitskopie, keine Shell, keine lokalen Tests.** Die Betreiber-, Sicherheits-, Datenschutz- und Lizenzgrenzen bleiben verbindlich; sicherheitskritische Blocker sofort beheben. PR #7 bleibt Draft, `main` und Produktivsysteme unangetastet.

**VERBINDLICHE NEUE BETREIBERENTSCHEIDUNG 27.10.2026 – VORRANG VOR ÄLTEREN OBSERVER-/SSH-REGELN:** [docs/VERBINDLICHE_BETREIBERVORGABEN_2026-10-27.md](docs/VERBINDLICHE_BETREIBERVORGABEN_2026-10-27.md). MQTT-/Observer-Konfiguration und ausdrückliche Aktivierung/Deaktivierung gehören ausschließlich in die serverseitig durch Passwort + E-Mail-OTP geschützte Admin-GUI. Jede Änderung braucht zusätzliche frische, einmalige Passwort-plus-E-Mail-OTP-Step-up-Bestätigung; MariaDB-Migration, authentifizierte Verschlüsselung von Geheimnissen, TLS-Zertifikatsprüfung, RBAC, CSRF, Audit und Rate-Limits sind Pflicht. Ohne ausdrücklichen Admin-Schritt bleiben die Dienste deaktiviert und öffentlich unsichtbar. Kein produktiver Start, kein Pi-/Bot-/Portzugriff; nur nachweislich Open-Source-lizenzierter und kompatibler Fremdcode. Ältere „nur SSH“, „kein Admin-Schalter“ und pauschale R2-Sperren gelten **für diesen ausdrücklich neu freigegebenen geschützten Admin-Verwaltungsumfang nicht mehr**. Alle sonstigen Sicherheits- und Hardwaregrenzen bleiben unverändert.

**VERBINDLICHE DATENBANK-UMSTELLUNG R1:** MariaDB/MySQL (KeyHelp und XAMPP) ist die Standard- und Pflichtdatenbank. Die neuere `docs/DATENBANK_MARIADB_R1.md` hat Vorrang vor älteren SQLite-Festlegungen. Bestehenden Codex-PR #2 gezielt portieren, nicht verwerfen; Admin-2FA und Sicherheit auf MariaDB/MySQL implementieren. XAMPP-Unterordner-Basispfad ` /meshcore-analyzer/ ` korrekt bauen.

**SICHERHEITSPRÄZISIERUNG R1 (verbindlich):** Ein voll funktionsfähiger Adminbereich ist **MUSS**. Admin-Login benötigt Passwort plus E-Mail-Einmalcode, Brute-Force-/Rate-Limit-Schutz, sichere Sessions und Sicherheitsabnahmetests. Die neuere [Sicherheitsfreigabe](docs/SICHERHEIT_ADMIN_R1.md) bzw. [`docs/SICHERHEIT_ADMIN_R1.md`](SICHERHEIT_ADMIN_R1.md) hat Vorrang vor älteren optionalen Admin-Formulierungen. Kein Account/SMTP-Zugang wird erfunden; Observer bleibt verborgen. Sicherheitsgrenzen des E-Mail-Codes gemäß NIST dokumentieren.

**BETREIBERENTSCHEIDUNG 27.10.2026:** Die frühere SSH-only-Festlegung für MQTT/Observer ist aufgehoben. Konfiguration, Aktivierung und Deaktivierung erfolgen in der vollständig authentifizierten Admin-GUI und verlangen zusätzlich eine frische Passwort-plus-E-Mail-Code-Bestätigung. Zugangsdaten werden verschlüsselt in MariaDB gespeichert, nie zurückgegeben oder protokolliert. Öffentlich bleiben diese Funktionen unsichtbar.

# AGENTS.md — Verbindliche Codex-Projektregeln

## Verbindliche Hosting-Ergänzung (Release R1)
Der Hosting-Server ist **Apache mit KeyHelp und vorhandenen produktiven Webseiten**. Die Vorschriften in `docs/DEPLOYMENT_KEYHELP.md` sind verbindlich: separate KeyHelp-Subdomain, keine Änderung bestehender Seiten/Zertifikate/Ports, Go+MariaDB/MySQL+REST/WebSocket, Docker Compose nur als Entwicklungs-/Testoption. Observer ist intern deaktiviert.

## Auftrag und Reihenfolge
Lies **vor jeder Implementierung** `docs/CODEX_MASTER_AUFTRAG.md`, `docs/UMSETZUNGSFREIGABE.md`, `docs/Pflichtenheft.md` und `docs/Observer.md`. Prüfe den tatsächlichen Repository-Stand. Verwirkliche alle für die aktuelle Freigabe vorgesehenen Funktionen, nicht nur ein Mockup, Proof-of-Concept oder einen Umsetzungsplan. Dokumentiere nachvollziehbare Ergebnisse und begrenzte Blocker.

**Bei Konflikten gilt:** (1) diese Arbeitsregeln und `docs/UMSETZUNGSFREIGABE.md`, (2) `docs/CODEX_MASTER_AUFTRAG.md`, (3) Pflichtenheft v1.2 einschließlich Originalauftrag/Quellprojektvergleich als vollständiger Funktionskatalog, (4) README.

## Fixe Produktentscheidungen
- MeshCore Hessen: deutschsprachig, responsiv, quelloffen, selbst hostbar, eigenständige Web-App neben WordPress.
- Persönlicher Hop-/Trace-Test erfolgt **über den Companion-Node des Besuchers**, durch den Browser via unterstütztem BLE oder USB/Web Serial. Keine Pflicht-Registrierung.
- **Observer/MQTT: standardmäßig deaktiviert und öffentlich unsichtbar.** Nur vollständig authentifizierte Administratoren dürfen Konfiguration und Aktivierung nach erneuter Passwort-plus-E-Mail-Code-Bestätigung ändern. Keine öffentlichen Observer-Endpunkte, Onboarding-Optionen, Menüpunkte oder simulierten Echtzeitdaten; keine Geheimnisse im Browser-Response oder Auditlog.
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
