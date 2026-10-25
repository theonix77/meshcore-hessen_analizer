# MeshCore Hessen Analyzer – Entwicklungsbranch

**Installationsdownloads für XAMPP und KeyHelp:** [Download-Anleitung](docs/DOWNLOADS_R1.md). Die GitHub-Quellcode-ZIP ist keine fertige XAMPP-Webseite. Auf dem Entwicklungsbranch werden nach erfolgreicher Paketerstellung unter [GitHub Actions → R1-Vorabpakete](https://github.com/theonix77/meshcore-hessen_analizer/actions/workflows/build-packages.yml) getrennte Frontend- und Backend-ZIPs bereitgestellt. Bis GitHub-Runner tatsächlich laufen, können die Pakete dort noch fehlen; keine R1-Freigabe.


**Ein Analyzer unter einer Webadresse:** Dashboard, lokale Companion-Verbindung, Hop-/Trace-Test, Paketmonitor, Routing/Scopes, Karte, Historie, Hilfe und geschützte Administration gehören zur selben React-Webanwendung. Die XAMPP- und KeyHelp-Archive sind alternative Installationsziele derselben Oberfläche und niemals parallel benötigte Analyzer-Websites. Der separate Go-Prozess und MariaDB sind technische Bestandteile des Backendbetriebs, kein zweites Produkt.

Die Anwendung verbindet den lokalen MeshCore-Hop-Tester (Browser/BLE/USB über den eigenen Node) mit der vorgesehenen zentralen Netzwerkanalyse. Für Server- und Admin-Funktionen ist ein eigenständiges Go-/REST-/WebSocket-/MariaDB-Backend vorhanden; die persönlichen Browserfunktionen können ohne Backend arbeiten. Der zentrale Observer-/MQTT-Datenweg ist für R1 deaktiviert, bleibt aber langfristiges Produktziel.

## Originalauftrag und Fremdcode-Wiederverwendung (Korrektur 25.10.2026)

Der ursprüngliche Auftrag verlangt einen einzigen Analyzer, dessen vorhandene Open-Source-Bausteine **vor eigener Neuprogrammierung verglichen** werden. [CoreScope](https://github.com/Kpa-clawbot/CoreScope) ist die zunächst vorgeschlagene Pilotbasis, [liteScope](https://github.com/RikoDEV/litescope) die alternative Go-/React-Basis, [MeshCore Beacon](https://github.com/MeshCore-Beacon/beacon-server) und [Mesh Health Check](https://github.com/yellowcooln/meshcore-health-check) weitere Kandidaten für zentrale Ingest-/Empfangsdiagnose. [HopRadar](https://hopradar.net/) ist das **Funktionsvorbild** für den voll integrierten lokalen Hop-/Trace-/RX-Tester, aber keine als frei kopierbar bestätigte Quellcodebasis. Die offiziellen MeshCore-Bibliotheken `meshcore.js` und `meshcore_py` bleiben Protokollreferenzen.

**Verbindliche Entscheidung:** Keine erneute Eigenentwicklung einer schon vorhandenen Funktion, bevor tatsächlicher Analyzer-Bestand, Upstream-Code, Lizenz und Wiederverwendung dokumentiert wurden. Die endgültige Codebasis/Quellfusion (Pflichtenheft O-07) ist noch offen. CoreScope (GPL), liteScope (MIT laut README) und Beacon (AGPL) dürfen nicht ungeprüft zusammenkopiert werden. Die bestehende Gelände-/Reichweiten-/Funkstreckenplanung auf meshcore-hessen.de wird **nicht** dupliziert. Aktive Observer/MQTT-/Pi-Integration ist in R1 ausdrücklich gesperrt, bleibt für R2 als Produktziel erhalten.

**Maßgebliche Übersicht:** [Originalauftrag, Quellprojekte, Lizenz- und Integrationsmatrix](docs/QUELLPROJEKTE_ORIGINALAUFTRAG_2026-10-25.md).

## Aktueller Integrations- und Abnahmestand (25.10.2026)

Vor dieser Dokumentationskorrektur stand der Branch bei `be462c14fb39b7b885123c4cf1cff758acb1a0f3` ([Draft-PR #4](https://github.com/theonix77/meshcore-hessen_analizer/pull/4)). Umfangreiche Node-, Hop-, RX-/Karten-, Admin-/Go-/MariaDB- und Installationsimplementierungen sind vorhanden. **Offen ist der aktuelle umfassende Abnahmenachweis**: kompletter Vite/Vitest/Playwright- und Go-Build, MariaDB-/SMTP-Integration, reale USB/BLE/Funkprüfungen, XAMPP/KeyHelp-Installation und die für das jeweilige Ziel tatsächlich erforderlichen, geprüften Installationsartefakte. Die jüngsten GitHub-Actions-Jobs scheiterten **vor Testschritt 1**: weder ein fehlgeschlagener Anwendungstest noch ein Nachweis fehlender Funktionen. [Aktuelle Tests](docs/TESTS.md) · [Abnahme](docs/ABNAHME_R1.md).

## Tatsächlicher Code in diesem Branch

- **Helles Design ist Standard**, mit persistentem manuellem Dunkelmodus. Das vorhandene MeshCore-Hessen-Logo wird nicht nachgezeichnet.
- Browserlokale Node-/Trace-Funktionen stammen aus `codex/release-r1`; diagnostische Meldungen für gescheitertes Öffnen von USB-Ports wurden ergänzt. Reale Funkhardwaretests stehen weiterhin aus.
- Paketmonitor mit Pause/Fortsetzen, Detailansicht und explizitem lokalem CSV-/JSON-Export; keine automatische Übertragung von privaten Funkdaten.
- Go-Datenbankadapter für **MariaDB/MySQL** mit versioniertem SQL-Schema; SQLite ist kein Standard mehr.
- Umfangreiche **Admin-Implementierung**: Bootstrap, Passwort/OTP, Sessions, CSRF, Rollen/Step-up, Audit, Konten- und Backupfunktionen. Implementierung ist nicht gleich vollständige Sicherheits- und Datenbankabnahme.
- Raspberry-Pi-/Observer-Datenaufnahme bleibt vollständig deaktiviert.

## Aktuelle Einschränkungen

Der Adminbereich ist **noch nicht vollständig nach den SEC- und DB-Anforderungen abgenommen**. In früheren Berichten als fehlend bezeichnete Rollen-/Konto-/Step-up-/E-Mail-/Recovery-/Backupfunktionen wurden später teilweise implementiert; der Stand ist ausschließlich anhand des **aktuellen Codes** und geeigneter Tests zu bewerten. Nicht ausgeführte Tests sind kein Nachweis für fehlende Implementierung. Echte SMTP-, MariaDB-, Browser-, KeyHelp- und Sicherheitsabnahmen bleiben erforderlich.

**Build-/Testergebnisse:** [GitHub Actions 39305049786](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39305049786) für Commit **232e32b7** ist erfolgreich: Frontend, XAMPP-Assetpfade einschließlich des tatsächlichen Ordners mit Leerzeichen, Node-Mocktests, Admin-Browserprüfungen, MariaDB-Go-Tests und isolierter Restore. Die reale PC-Node-Verbindung und Hosting sind noch nicht abgenommen.

## Lokaler Start

Siehe [XAMPP- und KeyHelp-Anleitung](deploy/keyhelp/README.md) und [MariaDB-Umgebungsvorlage](backend/.env.example). Im Frontend:

```sh
npm ci
npm run build
npm test
npm run dev
```

Im Backend (nach Einrichtung einer **eigenen** Datenbank und serverseitiger Umgebungsvariablen):

```sh
cd backend
go mod tidy
go test ./...
go run . -listen 127.0.0.1:8081 -origin http://localhost:5173
```

XAMPP-Unterordner-Build: `npm run build -- --mode xampp`. Nur `dist/` ins Webroot, niemals Secrets, Datenbank oder Quellcode. Für die Node-Geräteverbindung im Browser HTTPS oder geeignetes localhost verwenden.

**Isoliertes Docker-Compose-TLS:** Die frühere Klartextverbindung zum Service `db`
ist abgeschaltet. Sichere, lokal generierte CA, Start und opt-in echte
Zertifikatstests: [Compose-Testanleitung](deploy/compose/README.md).
Diese Containerintegration muss vor einer Freigabe noch tatsächlich ausgeführt werden.

## Anforderungen und Dokumentation

Verbindlich sind [AGENTS.md](AGENTS.md), [Pflichtenheft](docs/Pflichtenheft.md), [Originalauftrag und Quellprojektvergleich](docs/QUELLPROJEKTE_ORIGINALAUFTRAG_2026-10-25.md), [MariaDB-Entscheidung](docs/DATENBANK_MARIADB_R1.md), [Sicherheitsfreigabe](docs/SICHERHEIT_ADMIN_R1.md), [KeyHelp-Hosting](docs/DEPLOYMENT_KEYHELP.md). Die neuen Anforderungen haben Vorrang vor älteren Aussagen in anderen Dateien.

Primärquellen: [MeshCore Companion-Protokoll](https://docs.meshcore.io/companion_protocol/), [offizielles meshcore.js](https://github.com/meshcore-dev/meshcore.js), [Go MySQL Driver](https://github.com/go-sql-driver/mysql) und [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).

## Isolierte Datenbanksicherung (Operator-CLI)

`backend/database_cli.go` ergänzt `-backup-db /absoluter/pfad.sql` für lokale MariaDB-Dumps und `-restore-db /absoluter/pfad.sql -confirm-test-restore` **ausschließlich** für separate Datenbanken mit Suffix `_test` bzw. `_restore`. Die Bedienung erfolgt außerhalb der Weboberfläche mit eigenen eingeschränkten Datenbankzugängen. Das Backup ist vertraulich und nur lokal abzulegen. Ein produktiver Restore ist ausdrücklich noch nicht freigegeben; ein SQL-Dump und Restore in eine separate MariaDB-Testdatenbank wurden in GitHub Actions erfolgreich geprüft.

## Ergänzungen im Adminbereich

Die Administrationsansicht zeigt jetzt ausschließlich nach vollständigem Login Betriebskennzahlen und eine auf die eigene Kennung begrenzte Sitzungsliste. `POST /api/admin/step-up/request` und `POST /api/admin/step-up/verify` verlangen für kritische Änderungen **erneut Passwort und frischen fünf Minuten gültigen E-Mail-Code**. Die Freigabe ist an die Sitzung gebunden und pro Aktion nur einmal nutzbar. Implementierte geschützte Aktionen sind das Beenden anderer Sitzungen und der Wechsel des eigenen Passworts (anschließend Abmeldung aller Sitzungen).

Ein funktionierendes SMTP-Konto ist für diese Änderungen zwingend. Die CI verwendet synthetische E-Mail-Zustellung statt echter Mailbox. Der aktuelle Rollen-/Kontencode ist auf dem Entwicklungsbranch weitergewachsen; der genaue Implementierungsgrad ist separat zu prüfen. Ein Restore der **produktiven** Datenbank über die GUI ist aus Sicherheitsgründen nicht freigegeben.

## Weiterentwicklung: PC-Node, Einladungen, XAMPP

Der lokale Companion initialisiert zuerst `APP_START` und dann `DEVICE_QUERY`. Simulierte Tests kontrollieren Abbruch, Portfreigabe und Wiederverbinden. [Realer PC-Test](docs/PC_NODE_ABNAHME.md).

Historisch ergänzte Migration 004 zeitlich begrenzte Administrator-Einladungen; spätere Rollen-, E-Mail- und Recovery-Funktionen wurden weiterbearbeitet. Die damals offene Liste beschreibt **nicht** den aktuellen HEAD.

Für Standardordner und vorhandenen XAMPP-Ordner mit Leerzeichen bestehen getrennte Build-/Paketkonfigurationen: [XAMPP-Hinweise](deploy/xampp/README.md). [Abgleich mit Mustervorlagen](docs/REFERENZVERGLEICH.md). Pi-Testbot und Observer bleiben unangetastet.

## Historischer Entwicklungsstand vom 19.10.2026 (nicht aktueller HEAD)

**Neuer bestätigter CI-Stand:** [GitHub Actions 39305049786](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39305049786) – Commit `232e32b7`, beide Jobs erfolgreich. Enthält MariaDB-Migration 004, geschützte Administrator-Einladungen mit Einmalcode und selbst gewähltem Passwort sowie das Aktivieren/Deaktivieren vorhandener Admin-Konten mit Step-up und Session-Widerruf. Der gesonderte Windows-PC-Companion initialisiert jetzt vor DEVICE_QUERY mit APP_START; Simulations-Tests prüfen Portverlust und Wiederverbindung.

**XAMPP:** Für den Projektordner `MeshCore Hessen Analizer` überprüft der CI-Build die echten HTML-Asset-Referenzen mit Leerzeichen. Der Browser führt das URL-Encoding aus; es ist falsch, schon im generierten HTML zwingend `%20` zu erwarten.

**Damals offen:** reale USB-/Bluetooth-Prüfung mit dem **PC-Node**, SMTP, KeyHelp/XAMPP und Sicherheitsabnahme. Die historischen Hinweise auf fehlende Rechte-/Recovery-/E-Mail-/Backup-Funktionen sind aufgrund nachfolgender Codecommits nicht mehr als aktuelle Bestandsaussage zu verwenden. Der separate Pi-Node bleibt ausschließlich dem Hessen-Testbot zugeordnet und unverändert.

## Rollen, Einladungswiderruf und Betreiber-Recovery

Serverseitige Rollenmatrix mit Admin- und rein lesender Prüferrolle, kritische Rollenänderungen mit Einmal-Step-up, Audit/Session-Widerruf und Schutz des letzten Administrators: [Rollenmatrix](docs/RBAC_ADMIN_R1.md). Ausstehende Admin-Einladungen können nach erneuter Bestätigung widerrufen werden; ein widerrufener Code aktiviert kein Konto mehr. Bei Postfachverlust gibt es **keinen OTP-Bypass**; der Betreiber-Notfallweg ist in [Mailbox-Recovery](docs/RECOVERY_MAILBOX.md) beschrieben.

## Geschützte Backupverwaltung (Entwicklungsstand)

Private SQL-Backups können jetzt über die Administratoransicht mit Metadaten aufgelistet, anhand eines privaten Prüfsummen-Manifests nachgeprüft und nach erneuter Passwort-/E-Mail-Bestätigung heruntergeladen werden. Die sichere Betreiberablage muss **außerhalb des Apache-Webroots** liegen. SQL-Upload, Web-Restore und Wiederherstellung in produktive Datenbanken bleiben verboten. [Betriebs-/Sicherheitsdetails](docs/BACKUP_ADMIN_R1.md).

## Paketmonitor, Stationskarte und Metadaten-Herkunft (20.10.2026)

Neue [Filter, Herkunftsregeln und Export-Semantik](docs/FUNKTIONEN_DATENHERKUNFT_R1.md) für den lokal betriebenen Paketmonitor und die Stationskarte. Empfangsereignisse können kombiniert nach Zeit, Typ, Herkunft und Kennung gefiltert und sortiert werden. JSON/CSV enthalten nur die sichtbare Ansicht. Die Karte zeigt tatsächliche Kontaktquellen, Details und trennt geplante Routen von eindeutig zugeordneten lokalen Trace-Antworten. Alte JSON-Aufzeichnungen werden nach erneutem Import ausdrücklich als **nicht live verifiziert** behandelt. [CI 39426892084](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39426892084) bestätigt 64 Unit-Tests, 34 Browserprüfungen und erfolgreiche Go/MariaDB-Tests; die zusätzliche Routing-Herkunftszählung ist danach entstanden.
