# MeshCore Hessen Analyzer – Entwicklungsbranch

**Installationsdownloads für XAMPP und KeyHelp:** [Download-Anleitung](docs/DOWNLOADS_R1.md). Die GitHub-Quellcode-ZIP ist keine fertige XAMPP-Webseite. Auf dem Entwicklungsbranch werden nach erfolgreicher Paketerstellung unter [GitHub Actions → R1-Vorabpakete](https://github.com/theonix77/meshcore-hessen_analizer/actions/workflows/build-packages.yml) getrennte Frontend- und Backend-ZIPs bereitgestellt. Bis GitHub-Runner tatsächlich laufen, können die Pakete dort noch fehlen; keine R1-Freigabe.


Eigenständige deutschsprachige React/TypeScript/Vite-Anwendung mit lokalem MeshCore-Companion über Web Bluetooth bzw. Web Serial, Hop-/Trace-Tests, Paketmonitor, Routingansicht, Karte, lokaler Testhistorie und optionalem Go-Backend.

## Tatsächlicher Code in diesem Branch

- **Helles Design ist Standard**, mit persistentem manuellem Dunkelmodus. Das vorhandene MeshCore-Hessen-Logo wird nicht nachgezeichnet.
- Browserlokale Node-/Trace-Funktionen stammen aus `codex/release-r1`; diagnostische Meldungen für gescheitertes Öffnen von USB-Ports wurden ergänzt. Reale Funkhardwaretests stehen weiterhin aus.
- Paketmonitor mit Pause/Fortsetzen, Detailansicht und explizitem lokalem CSV-/JSON-Export; keine automatische Übertragung von privaten Funkdaten.
- Go-Datenbankadapter für **MariaDB/MySQL** mit versioniertem SQL-Schema; SQLite ist kein Standard mehr.
- Erste **Admin-Implementierung**: CLI-Bootstrap, Argon2id-Passwortprüfung, SMTP-TLS-Einmalcode bei Anmeldung, begrenzte Versuche, Session-Cookie, CSRF-Schutz, Auditereignisse, geschützter Systemstatus und deutsche Verwaltungsansicht.
- Raspberry-Pi-/Observer-Datenaufnahme bleibt vollständig deaktiviert.

## Aktuelle Einschränkungen

Der Adminbereich ist **noch nicht vollständig nach den SEC- und DB-Anforderungen abgenommen**. Es fehlen unter anderem die vollständige Benutzer-/Rollenverwaltung, abgesicherte Änderungen der Admin-E-Mail, Recovery, Web-Backup/Restore und Sicherheitsalarme. Passwort- und E-Mail-Step-up, SMTP-Testseite und isolierter CLI-Restore sind inzwischen programmiert. Die Abnahme gegen echte SMTP-/KeyHelp-Konfiguration steht noch aus. Vor öffentlicher produktiver Nutzung sind diese Punkte Pflicht.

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

Verbindlich sind [AGENTS.md](AGENTS.md), [Pflichtenheft](docs/Pflichtenheft.md), [MariaDB-Entscheidung](docs/DATENBANK_MARIADB_R1.md), [Sicherheitsfreigabe](docs/SICHERHEIT_ADMIN_R1.md), [KeyHelp-Hosting](docs/DEPLOYMENT_KEYHELP.md). Die neuen Anforderungen haben Vorrang vor älteren Aussagen in anderen Dateien.

Primärquellen: [MeshCore Companion-Protokoll](https://docs.meshcore.io/companion_protocol/), [offizielles meshcore.js](https://github.com/meshcore-dev/meshcore.js), [Go MySQL Driver](https://github.com/go-sql-driver/mysql) und [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).

## Isolierte Datenbanksicherung (Operator-CLI)

`backend/database_cli.go` ergänzt `-backup-db /absoluter/pfad.sql` für lokale MariaDB-Dumps und `-restore-db /absoluter/pfad.sql -confirm-test-restore` **ausschließlich** für separate Datenbanken mit Suffix `_test` bzw. `_restore`. Die Bedienung erfolgt außerhalb der Weboberfläche mit eigenen eingeschränkten Datenbankzugängen. Das Backup ist vertraulich und nur lokal abzulegen. Ein produktiver Restore ist ausdrücklich noch nicht freigegeben; ein SQL-Dump und Restore in eine separate MariaDB-Testdatenbank wurden in GitHub Actions erfolgreich geprüft.

## Ergänzungen im Adminbereich

Die Administrationsansicht zeigt jetzt ausschließlich nach vollständigem Login Betriebskennzahlen und eine auf die eigene Kennung begrenzte Sitzungsliste. `POST /api/admin/step-up/request` und `POST /api/admin/step-up/verify` verlangen für kritische Änderungen **erneut Passwort und frischen fünf Minuten gültigen E-Mail-Code**. Die Freigabe ist an die Sitzung gebunden und pro Aktion nur einmal nutzbar. Implementierte geschützte Aktionen sind das Beenden anderer Sitzungen und der Wechsel des eigenen Passworts (anschließend Abmeldung aller Sitzungen).

Ein funktionierendes SMTP-Konto ist für diese Änderungen zwingend. Die CI verwendet synthetische E-Mail-Zustellung statt echter Mailbox. Die vollständige Verwaltung zusätzlicher Konten und Rollen sowie ein Produktions-Restore in der Admin-GUI **sind weiterhin nicht fertiggestellt**.

## Weiterentwicklung: PC-Node, Einladungen, XAMPP

Der lokale Companion initialisiert zuerst `APP_START` und dann `DEVICE_QUERY`. Simulierte Tests kontrollieren Abbruch, Portfreigabe und Wiederverbinden. [Realer PC-Test](docs/PC_NODE_ABNAHME.md).

MariaDB-Migration 004 ergänzt zeitlich begrenzte Administrator-Einladungen: Versand nur nach Step-up, aktiviertes Konto erst nach Mailcode und selbst gesetztem Passwort. Rollenverwaltung, E-Mail-Wechsel und Recovery bleiben offen.

Für das tatsächliche XAMPP-Verzeichnis mit Leerzeichen ist eine einzelne Ordnerkonfiguration vorhanden: [XAMPP-Hinweise](deploy/xampp/README.md). [Abgleich mit Mustervorlagen](docs/REFERENZVERGLEICH.md). Pi-Testbot und Observer bleiben unangetastet.

## Verifizierter Entwicklungsstand 19.10.2026

**Neuer bestätigter CI-Stand:** [GitHub Actions 39305049786](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39305049786) – Commit `232e32b7`, beide Jobs erfolgreich. Enthält MariaDB-Migration 004, geschützte Administrator-Einladungen mit Einmalcode und selbst gewähltem Passwort sowie das Aktivieren/Deaktivieren vorhandener Admin-Konten mit Step-up und Session-Widerruf. Der gesonderte Windows-PC-Companion initialisiert jetzt vor DEVICE_QUERY mit APP_START; Simulations-Tests prüfen Portverlust und Wiederverbindung.

**XAMPP:** Für den Projektordner `MeshCore Hessen Analizer` überprüft der CI-Build die echten HTML-Asset-Referenzen mit Leerzeichen. Der Browser führt das URL-Encoding aus; es ist falsch, schon im generierten HTML zwingend `%20` zu erwarten.

**Weiterhin offen:** tatsächlicher USB-/Bluetooth-Test mit dem **PC-Node**, echte SMTP-Zustellung, KeyHelp-/XAMPP-Webserverintegration, Rechte-/Recovery-/E-Mail-Änderung, geschützte Backup-/Restore-Weboberfläche und produktive Sicherheitsabnahme. Der separate Pi-Node bleibt ausschließlich dem Hessen-Testbot zugeordnet und unverändert.

## Rollen, Einladungswiderruf und Betreiber-Recovery

Serverseitige Rollenmatrix mit Admin- und rein lesender Prüferrolle, kritische Rollenänderungen mit Einmal-Step-up, Audit/Session-Widerruf und Schutz des letzten Administrators: [Rollenmatrix](docs/RBAC_ADMIN_R1.md). Ausstehende Admin-Einladungen können nach erneuter Bestätigung widerrufen werden; ein widerrufener Code aktiviert kein Konto mehr. Bei Postfachverlust gibt es **keinen OTP-Bypass**; der Betreiber-Notfallweg ist in [Mailbox-Recovery](docs/RECOVERY_MAILBOX.md) beschrieben.

## Geschützte Backupverwaltung (Entwicklungsstand)

Private SQL-Backups können jetzt über die Administratoransicht mit Metadaten aufgelistet, anhand eines privaten Prüfsummen-Manifests nachgeprüft und nach erneuter Passwort-/E-Mail-Bestätigung heruntergeladen werden. Die sichere Betreiberablage muss **außerhalb des Apache-Webroots** liegen. SQL-Upload, Web-Restore und Wiederherstellung in produktive Datenbanken bleiben verboten. [Betriebs-/Sicherheitsdetails](docs/BACKUP_ADMIN_R1.md).

## Paketmonitor, Stationskarte und Metadaten-Herkunft (20.10.2026)

Neue [Filter, Herkunftsregeln und Export-Semantik](docs/FUNKTIONEN_DATENHERKUNFT_R1.md) für den lokal betriebenen Paketmonitor und die Stationskarte. Empfangsereignisse können kombiniert nach Zeit, Typ, Herkunft und Kennung gefiltert und sortiert werden. JSON/CSV enthalten nur die sichtbare Ansicht. Die Karte zeigt tatsächliche Kontaktquellen, Details und trennt geplante Routen von eindeutig zugeordneten lokalen Trace-Antworten. Alte JSON-Aufzeichnungen werden nach erneutem Import ausdrücklich als **nicht live verifiziert** behandelt. [CI 39426892084](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39426892084) bestätigt 64 Unit-Tests, 34 Browserprüfungen und erfolgreiche Go/MariaDB-Tests; die zusätzliche Routing-Herkunftszählung ist danach entstanden.
