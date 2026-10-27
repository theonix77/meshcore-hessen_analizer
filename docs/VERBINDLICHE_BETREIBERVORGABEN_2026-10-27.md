# VERBINDLICHE BETREIBERVORGABEN – Integrations- und Adminfreigabe vom 27.10.2026

> **Status: VORGABEN-FIXIERUNG VOR WEITERER CODEINTEGRATION.** Diese Datei protokolliert die ausdrücklichen, neuesten Entscheidungen des Auftraggebers. Die Freigaben sind eng auszulegen; fehlende Implementierungen oder nicht ausgeführte Prüfungen gelten nicht als erfüllt. Stand: 27.10.2026. Die lokale Codex-Arbeitskopie wurde vom Betreiber als ZIP übergeben und ist vor dem Zusammenführen mit dem GitHub-HEAD **Datei für Datei** abzugleichen.

## 1. Ziel und Vorrangregeln – keine stillschweigenden Abweichungen

1. **Eine einzige MeshCore-Hessen-Analyzer-Webanwendung**: alle freigegebenen Analyse-, Node-, Hop-/Trace-, Routing-, Karten-, Monitoring- und Adminfunktionen in einer gemeinsamen Oberfläche. Die vorhandene React/TypeScript/Vite + Go + MariaDB-Architektur erhalten; Windows/XAMPP und Linux/KeyHelp bleiben alternative Installationsvarianten **derselben Anwendung**. Keine Neuentwicklung, keine zweite Analyzer-Website, kein Entfernen funktionsfähiger Module.
2. **Ausschließlich nachweislich Open-Source-lizenzierter Fremdcode** darf eingebunden werden. Lizenztext, konkreter Upstream-Commit, Ursprungsdatei, Autorenhinweis, Änderungen und Lizenzkompatibilität **vor Kopie** dokumentieren. Keine Übernahme ungeklärter oder nicht kompatibler Codes. Bestehende Eigenimplementierungen nur dort ändern, wo nachgewiesene Integration nötig ist.
3. **Fortsetzen statt Neustarten:** aktuelles `main` und die 16 lokalen Codex-Dateiänderungen von 27.10.2026 zuerst abgleichen. Bereits veröffentlichten R1-Release und historische Tags unverändert lassen. Keinen lokalen ungepushten Änderungsstand als „bereits auf GitHub“ ausgeben; kein Force-Push.
4. **Neue Betreiberentscheidung vom 27.10.2026 geht vor** älteren, ausdrücklich widersprechenden MQTT-/Observer-Vorschriften in `AGENTS.md`, `docs/UMSETZUNGSFREIGABE.md`, `docs/SICHERHEIT_ADMIN_R1.md`, `docs/RBAC_ADMIN_R1.md`, `docs/Observer.md` und älteren Abschlussberichten: **MQTT-/Observer-Konfiguration sowie bewusste Aktivierung/Deaktivierung gehören in den vollständig geschützten Adminbereich**, **nicht ausschließlich zu SSH**. Alle nicht widersprechenden Datenschutz-, Sicherheits-, Hosting-, Lizenz- und Hardwaregrenzen bleiben verbindlich.
5. **Keine ungefragten Produktivaktionen:** GitHub-/Testentwicklung erlaubt; keine Änderungen am produktiven KeyHelp-Server, an Websites, Live-Mail, bestehenden Datenbanken, Raspberry Pi oder Hessen-TestBot ohne separate explizite Freigabe.
6. Im Konfliktfall diese neuere konkrete Betreiberentscheidung anwenden, die Kollision in der Dokumentation ausdrücklich benennen und nicht eigenmächtig eine andere Produktausrichtung wählen. Kein stilles „abgeschwächt“ oder „später vielleicht“.

## 2. MQTT-/Observer-Verwaltung – genau so umzusetzen

- **Zugang ausschließlich nach serverseitig validierter Admin-Anmeldung mit individuellem Passwort + per E-Mail zugestelltem Einmalcode (2FA)**; öffentliche Besucher und Rolle `auditor` haben weder Schreibzugriff noch Zugang zu vertraulichen Konfigurationsdetails. Vertrauliche API-Routen müssen unabhängig von der GUI gesperrt sein.
- **Jede sensitive Konfigurationsänderung und jede Aktivierung/Deaktivierung** verlangt zusätzlich eine *frische*, sitzungsgebundene, einmalig verbrauchbare Passwort-plus-E-Mail-Code-**Step-up**-Freigabe. Kein wiederverwendbarer Grant; verbrauchte, abgelaufene, fremde oder widerrufene Grants ablehnen.
- **Konfiguration in MariaDB** über additive, wiederholbare Migration (Codex-Arbeitsstand nennt `backend/migrations/006.sql`); niemals eine historische, bereits angewandte Migration verändern. Schema- und Berechtigungsupgrade auf isolierter Testdatenbank prüfen.
- **MQTT-Zugangsdaten nur verschlüsselt mit authentifizierter Verschlüsselung** speichern (zufälliger Nonce/IV pro Schreibvorgang, Schlüssel außerhalb DB, Webroot, Git und Browser, manipulationssichere Entschlüsselung, sichere Rotation/Fehlerfälle). Geheimnisse nicht in Responses, Auditdetails, Logs, Errors oder `GET`-Status zurückgeben. UI darf nur gesetzt/nicht gesetzt zeigen. Keine geheimen „maskierten“ alten Werte als Ersatzspeicherung übernehmen.
- **MQTT nur TLS mit Zertifikatsprüfung**; keinen Klartext-Transport und keine unsichere Zertifikatsprüfung zulassen. Brokeradresse, Port, CA-Vertrauenspfad, Observer-Kennung, Kennwortpaare, Eingabelängen und MQTT-Wildcards validieren; keine Credentials in URLs. Fehlende Schlüssel/Zertifikate/Broker/Autorisierung führen zu fail-closed, nicht zu „aktiv“.
- **Standard ist deaktiviert.** Vor Freischaltung darf es **keinen öffentlichen Observer-/MQTT-Schalter, keine Observer-Live-Daten, keine unautorisierte API und keinen automatisch gestarteten Subscriber oder Pi-Gateway** geben. Ein authentifizierter Admin darf Konfiguration und nur nicht-sensitive Statuswerte sehen. Bewusste Aktivierung erfordert eine explizite Handlung und eine vorhandene, tatsächlich getestete Start-/Stop-/Health-Implementierung. Ein Datenbankflag oder UI-Switch allein ist **kein laufender Observer** und darf nicht als „verbunden“ gemeldet werden.
- **Audit und Rate-Limits** für Lese-/Änderungs-/Aktivierungsvorgänge unter bestehenden Sicherheitsregeln. Audit nur Vorgang, Administrator, Zeitpunkt, Ergebnis/Status; **keine Geheimnisse**. Bei DB-/Audit-/Schlüssel-/SMTP-Ausfall Änderungen verweigern, keine stillen Sicherheitsabstriche.
- **Nur berechtigt empfangene, notwendige Metadaten** verarbeiten; private Nachrichtentexte, private Schlüssel und fremde Kommunikationsinhalte nicht automatisch aufzeichnen oder veröffentlichen.
- **Observer und MQTT sind technisch getrennte Komponenten.** Observer-Aktivierung nur bei tatsächlich konfigurierter, gesichert funktionierender MQTT-Strecke oder anderem explizit freigegebenen Datenweg; keine fingierten Live-Ereignisse. Deaktivierung muss den laufenden Datenweg kontrolliert stoppen, Verbindungsfehler unverfälscht anzeigen und darf vorhandene lokale Hop-Funktionen nicht beeinträchtigen.

## 3. Funk-/Pi-/Frontend-Grenzen

- Lokale MeshCore-Note über ausdrücklich vom Nutzer freigegebenes Browser-BLE/USB; keine erzwungene Registrierung/Backendverbindung und keine automatische Funkübertragung; Trace manuell, begrenzt, nachvollziehbar und mit korrekter Ergebnis-/SNR-Zuordnung.
- **Raspberry Pi, Hessen-TestBot und Port `/dev/ttyACM0` unangetastet.** Kein zweiter Prozess, der den seriellen Port öffnet. Nur isolierte, nicht produktive Adaptertests.
- Keine echte Live-Netzkarte, Empfangsgarantie oder Hop-Zustellung aus unbestätigten Hashes erfinden; Demodaten immer deutlich gekennzeichnet.
- Keine zweite Weboberfläche; neue Admin-Komponenten verwenden dieselbe React-App und den vorhandenen geschützten Adminzustand.
- Die ausdrücklich extern offenen Realtests (Companion/Funk, SMTP, Linux-Laufzeit, KeyHelp-Zielserver) bleiben offen, bis sie tatsächlich ausgeführt sind.

## 4. Externe Open-Source-Quellen und Grenzen

| Original | Entscheidung und bestehender Zustand |
| --- | --- |
| `RikoDEV/litescope` (MIT) | Ein Packet-Sections-Modul ist bereits integriert. Weitere geeignete React-/Analysebausteine nur nach konkreter Schnittstellen- und Lizenzprüfung übernehmen. |
| `meshcore-dev/meshcore.js` (MIT) | Packet-Layout-Adapter bereits adaptiert; offizielle Browser-Kommunikationsadapter bei Bedarf prüfen und rechtmäßig integrieren, ohne mehrere widersprüchliche Transportstacks. |
| `Kpa-clawbot/CoreScope` (GPL-3.0) | Open Source, **aber** Codeübernahme nur mit korrekter Copyleft-/Gesamtprojekt-Lizenzentscheidung; keine heimliche GPL-Beimischung in das MIT-Projekt. |
| MeshCore Beacon (AGPL-3.0) | Open Source; AGPL-Pflichten und technische/Datenschutzfolgen vor jeder Integration verbindlich prüfen, keine heimliche Übernahme. |
| HopRadar | Nur Funktionsreferenz, solange kein verifizierbar frei lizenzierter Originalquellcode vorliegt; keinesfalls proprietären Code kopieren. |
| Mesh Health Check | Lizenzstatus bisher nicht bestätigt; keine Codeübernahme ohne eindeutige Freigabe. |
| `meshcore_py` | Protokollreferenz; keine unnötige zusätzliche Python-Laufzeit. |

**„Nur Open Source“ heißt nicht, GPL/AGPL zu ignorieren.** MIT, GPL und AGPL sind Open Source, aber ihre Weitergabebedingungen unterscheiden sich. Alle Übernahmen müssen sowohl der Betreiberentscheidung als auch den rechtlichen Lizenzpflichten entsprechen.

## 5. Reihenfolge – verbindliches Arbeits- und Abnahmeprotokoll

1. **Zuerst diese Anforderungen dokumentieren** und in `AGENTS.md`/`UMSETZUNGSFREIGABE.md` als neue vorrangige Betreiberentscheidung verlinken, damit spätere Agenten sie nicht übergehen.
2. Das übergebene ZIP sicher inspizieren (keine Ausführung unbekannter Skripte, keine riskante Extraktion), lokalen Codex-Stand mit GitHub-`main` vergleichen, alle 16 Änderungen samt möglicher vertraulicher Testdaten erfassen. **Keine ungeprüften Secrets committen.**
3. Separaten Integrationsbranch vom aktuellen `main` verwenden; die neuen Änderungen ohne Datenverlust und ohne Überschreiben von Codex' lokaler Arbeit übernehmen. Bestehenden Draft-PR #6 `assist/mqtt-observer-policy-20261027` bei konfliktfreier Integration berücksichtigen.
4. MariaDB-Migration, geschützte Admin-API, Verschlüsselung/Schlüsselverwaltung, Session-/Rollen-/Step-up-/Rate-Limit-/Audit-Pfad und React-GUI zusammenführen. Bei fehlender Runtime **kein behauptetes funktionsfähiges Starten**.
5. Negativ- und Regressionstests: anonymer Zugriff, falsche Rolle, Login ohne E-Mail-OTP, fehlender CSRF, fehlender/abgelaufener/fremder/verbrauchter Step-up, Rollendowngrade, Race bei Doppelaktivierung, DB-/SMTP-/Schlüssel-/TLS-Fehler, Secret-Leaks in JSON/Audit/Logs, verschlüsselte DB-Persistenz, kontrolliertes Deaktivieren; bereits vorhandene R1-Tests nicht entfernen oder abschwächen.
6. Vollständigen Go-/MariaDB-, Frontend-/Vitest-/Playwright-, Go-Race-/Vet-/Build- und XAMPP-/KeyHelp-Regressionstest tatsächlich ausführen, soweit Werkzeuge verfügbar. Fehlende Tests **ehrlich als nicht ausgeführt** benennen.
7. Dokumentation, Pflichtenheft, Konfiguration und Freigaben konsistent aktualisieren; Review-PR im Draft lassen, bis neue Funktionen getestet und externe Installationsfreigaben geklärt sind. Vorher keine produktive Aktivierung.

## 6. Abnahmekriterien

- Passwort + E-Mail-OTP **und** gültige Adminrolle vor jeder MQTT-/Observer-Konfigurationsansicht; zusätzlich frische Einmal-Step-up für jede Mutation.
- Verschlüsselte, dauerhaft gespeicherte Einstellungen ohne Geheimnis-Leaks; Fail-closed bei Fehlern; korrekte Migration.
- Admin-GUI und Backend arbeiten wirklich zusammen; Aktivierungsstatus entspricht dem tatsächlichen Dienstzustand, nicht nur gespeicherten Wünschen.
- Öffentlicher Bereich und lokale Node-/Hop-Funktionen bleiben ohne Observer-Sichtbarkeit oder Zwangsanmeldung funktionsfähig.
- Nur geprüfte Open-Source-Übernahmen mit Lizenznachweisen.
- Tests dokumentiert: Commit, Plattform, Befehl, Exitcode, fehlende externe Hardware-/Betriebsabnahmen.
- **Keine Abnahme durch bloße Existenz von UI-Feldern, SQL-Dateien oder grünen alten R1-Tests.**

## 7. Verbindlicher, geschützter Zwischenstand

Ausgangs-`main` der GitHub-Prüfung vom 27.10.2026: `b09447517b214e81f8351a13f985041129588eb2`; PR #5 bereits gemergt, Release `r1-rc-20261027-r1-audit` historisch erhalten. Der ältere SSH-only-Stand und die ältere pauschale R2-Sperre sind durch die aktuelle **ausdrückliche Betreiberentscheidung** nur hinsichtlich **der geschützten Admin-Konfiguration und der bewusst durch den Admin erlaubten Aktivierung** ersetzt. Ohne erfolgreiche Implementierung und ausdrücklichen Klick bleibt der Service aus.

Diese Datei ist eine verbindliche Spezifikation, **kein behaupteter Implementierungs- oder Testnachweis**.
