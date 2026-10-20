# Historische Test- und CI-Zwischenstände

Die folgende frühere Fassung bleibt ausschließlich zum Nachvollziehen historischer Fehler und CI-Runs erhalten. Aktuell gilt [TESTS.md](TESTS.md).

---

# Tests und offene Abnahmen – Entwicklungsbranch

## Vorhandene automatische Testfälle

- `src/protocol.test.ts`: Paketheader, Transportcodes, Traceparser und Hashkodierung anhand synthetischer Daten.
- `src/transport.test.ts`: Browser-API-Mocks für BLE/Serial, Reader-Cancel und Einordnung des USB-Port-Öffnungsfehlers.
- `tests/browser.spec.ts`: Desktop/Mobile Navigation, Parser, Imports, Hell-/Dunkelmodus und pausierbarer Monitor.
- `backend/main_test.go`: MariaDB-Backendstatus, Migrationsmarker, Rate-Limit, WebSocket/Origin.
- `backend/auth_test.go`: Argon2id-Salt/Prüfung, OTP-MAC, fehlerhafte/abgelaufene/wiederholte Codes, CSRF, Logout, SMTP-Ausfall, gedrosselten SMTP-Test und Datenbank-Ratelimits.

## Prüfkommandos

```sh
npm ci
npm run build
npm test
npx playwright install chromium
npm run test:e2e
cd backend
go mod tidy
go test -race ./...
go vet ./...
go build -trimpath -o analyzer .
```

Für die Go-Integrationstests sind `DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD, DB_TLS_MODE` auf eine *eigene* MariaDB-Testdatenbank zu setzen. GitHub CI ist für einen isolierten MariaDB-Service konfiguriert, keine KeyHelp-Systemdatenbank wird verwendet.

**Aktueller Nachweis:** GitHub Actions **39296589914** für Commit **4c0b080b**: vollständige Frontend- und Backendjobs erfolgreich. Maßgeblich ist der konkrete Commit, nicht ältere grüne Checks.

## Ausdrücklich offene Tests

- Tatsächlicher Web-Serial-/BLE-Verbindungsaufbau mit Companion-Firmware und physischem USB-Port.
- Mindestens ein echter Hop-Trace samt Pfad und SNR.
- Echtes SMTP inklusive Zustell-/Fehlerfall.
- Restore auf isoliertem MariaDB-System in CI bestanden; Berechtigungsabnahme mit minimalem DB-Benutzer sowie KeyHelp-/Apache-VHost weiterhin offen.
- Automatisierte Sicherheitsabnahme gegen vollständige Admin-Rollenverwaltung/Backup.
- Visuelle Prüfung des tatsächlich gebauten Adminbereichs Desktop/Mobil anhand CI-Screenshots erfolgt; vollständige Hardware-/Browsermatrix und alle Sonderzustände bleiben offen.

Synthetische Tests werden nicht als Funkmessungen ausgegeben. An Raspberry Pi, Hessen-Testbot und Produktivserver wurden keine Änderungen vorgenommen.

## Konkrete GitHub-CI-Befunde dieser Entwicklung

Ein früherer MariaDB-Lauf zeigte zunächst falsch gequotete Docker-Healthcheck-Optionen; der Workflow nutzt jetzt einen expliziten `docker exec healthcheck.sh`-Test. Ein Lauf am Commit `fba343c8` erreichte MariaDB 11.4 und die Go-Tests; dabei zeigte sich, dass der SMTP-Test die Testvariable für den ursprünglichen OTP-Wiederverwendungscode überschrieben hatte. Die Testvariable wurde korrigiert. Ein weiterer Lauf an `2dab78c9` zeigte eine Typverbreiterung in `src/routeAnalysis.ts` (TS2322) und eine Off-by-one-Grenze beim Brute-Force-Limit. Beide Codefehler wurden gezielt behoben.

**Historische Fehler:** Die genannten Fehler wurden in späteren Commits korrigiert. Den aktuellen erfolgreichen Gesamtnachweis liefert GitHub Actions 39296589914; keine Aussage über reale Funkhardware oder Produktivhosting.

Weitere neue Tests: Mehrdeutige Pfad-Hashes, OTP-Ablauf und Wiederverwendung, 5 falsche OTP-Versuche, Login-Limits und gefälschte Proxy-Header, strikt validierte Origins, Backup-CLI-Schutzbedingungen und synthetischer Zwei-Schritt-Admin-Browsertest.

## Neu ausgeführte Integrationstests

- **GitHub-Lauf 39294128270 (Commit `0767ccf0`): alle Frontend-/Backendjobs erfolgreich**, inklusive echtem MariaDB-Dump, Wiederherstellung in `analyzer_restore`, 8 Tabellen auf beiden Seiten, geprüfter Schema-Version und Go-`vet`.
- **GitHub-Lauf 39295297952 (Commit `cb37ba29`): erfolgreich**, inklusive der ersten Step-up-Sitzungsverwaltung, Go- und Frontendprüfungen.

**GitHub-Lauf 39296589914 (Commit `4c0b080b`): erfolgreich.** Einschließlich Passwortrotation/Session-Invalidierung, Sicherheits- und OTP-Tests, neuem Mobile-Navigations-Browsertest, isoliertem MariaDB-Restore und CI-Sicherheitsprüfungen. Echte SMTP-/Hardware-/Produktivserver-Abnahme bleibt offen.

## Neues überprüftes CI-Ergebnis

**[GitHub Actions 39305049786](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39305049786), Commit `232e32b7`, erfolgreich.** Frontend inklusive Node-Verbindungs-Mocks, responsiven Browser-Tests und expliziten Einladungs-Screenshots; Backend inklusive MariaDB 11.4, Migration 004, Einladungs-/Aktivierungs- und Admin-Kontostatus-Tests, `go test -race`, `go vet`, Build und isoliertem SQL-Dump/Restore.

Die erzeugten Screenshots `admin-einladung-desktop.png` und `admin-einladung-mobile.png` wurden aus dem CI-Artefakt abgerufen und **visuell geprüft**; Einladungstext, Eingaben, Buttons und Mobile-Umbrüche sind sichtbar und nicht abgeschnitten. Es gibt keine Aussage über echte Browserhardware-Funktionen; echter Windows-Node und KeyHelp-/SMTP-Abnahme sind weiterhin offen.

Die XAMPP-Pfadprüfung nutzt **literale Leerzeichen in den generierten HTML-Asset-Attributen**, weil dies durch den konkreten Vite-7.3.7-Build nachgewiesen wurde. Der Browser kodiert diese bei HTTP-Anfragen; `%20` muss nicht im HTML stehen.

## Neuer Entwicklungsstand – externe Schutzprüfung und Hop-Test-Vergleich

- **CI-Lauf 39309634349, Commit `aa72811a`: beide Jobs erfolgreich.** Backend-MariaDB-Integration bestätigt: Root-Benutzer kann den isolierten Restore nicht ausführen; dedizierter Benutzer mit ausschließlich Rechten auf `analyzer_restore` kann ihn durchführen. Schema-Verifikation und bisherige Tests weiterhin erfolgreich.
- HOP-11 erweitert: Zwei Messungen derselben geordneten Route und derselben Hashbreite können hopweise SNR-Differenzen zeigen. Die neuen automatisierten Prüfungen lehnen fehlende Trace-Antworten, abweichende Pfade und Hashbreiten ab und warnen bei importierten/nicht live bestätigten Quellen.
- `SerialDecoder` verarbeitet seriellen Datenstrom in kleinen Speicherblöcken, bei Fehldaten linear statt über sehr große Array-Spreads. Synthetischer Test mit 200 kB Fehldaten und anschließendem gültigen Frame.
- Session-Inaktivitätszeit und aktiver Kontostatus werden beim Session-Refresh erneut geprüft; CLI-Bootstrap lehnt ungültige E-Mail-/Header-Injection-Adressen ab.
- Nächster CI-Durchlauf zusätzlich mit prüfender `go mod tidy`-Abweichung und Schutz vor versehentlich getrackten Geheimdateien. Kein vollständiger Secret-Scanner.

## RBAC- und Einladungswiderruf – bestätigte CI

- [39393597244](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39393597244): Admin-/Prüferrechte einschließlich direkter API-Aufrufe, Rollenwechsel, gelöschte Sessions, Audit, CSRF/Step-up mit MariaDB; Frontendjob ebenfalls erfolgreich.
- [39394073806](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39394073806): neuer Einladungswiderruf mit unbrauchbarem altem Code und nicht erneut nutzbarer Step-up-Freigabe; Backend/Frontend erfolgreich.

Die Browser- und MariaDB-Tests werden mit synthetischen Identitäten ausgeführt. Echte SMTP-Zustellung, Anbieteridentitätsprüfung für Postfach-Recovery und KeyHelp-Abnahme stehen weiterhin aus.

## Backup-Manifeste und Admin-Download

Nach `go test -race` werden nun zusätzlich `backup_manifest_test.go`, `admin_backups_test.go`, `admin_backup_verify_test.go` ausgeführt: private Verzeichnisse, Webroot-/Symlink-Abwehr, Datei-/Verzeichnisrechte, öffentliche API gesperrt, CSRF/Step-up am Download, Manifest-Metadaten und SHA256-Vergleich vor/nach Dateiveränderung. CI-Lauf für den finalen Manifeststand ist erst gültig, wenn dessen beide Jobs auf GitHub als erfolgreich abgeschlossen angezeigt werden. Früherer erfolgreich geprüfter Stand der Downloadfunktion: [39395392589](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39395392589).

## Backup-Sicherheitsregression – 20.10.2026

Vollständig erfolgreiche GitHub-Läufe: [39400299985](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39400299985), [39400596389](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39400596389), [39400905214](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39400905214), [39401415084](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39401415084) und [39401761195](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39401761195).

Alle drei zuvor in 39397101377 fehlgeschlagenen Tests laufen mit explizit auf 0700 gesetzten privaten Testverzeichnissen; die echte Produktivprüfung bleibt unverändert streng, und der Negativtest für 0755 bleibt aktiv. Zusätzliche Regressionstests: Manifeste mit 0644 und Symlink abweisen, Datenbanksicherung außerhalb des konfigurierten privaten Ordners abweisen, Prüfsummenabweichung beim Download mit HTTP 422 stoppen, Step-up nicht fehlerhaft verbrauchen und Auditoren von allen Backupendpunkten fernhalten. Die UI-Anpassung ist einem eigenen CI-Lauf nach diesem Dokumentationscommit zu unterziehen.
