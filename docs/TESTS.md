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

**Ergebnisse in diesem Branch:** Die nach Änderungen neu gestarteten GitHub-Actions-Prüfungen stehen zuletzt auf `queued`. Es ist **noch kein erfolgreiches Build-/Testresultat dieser neuen Version bestätigt**. Die grünen Checks aus dem alten R1-Branch zählen nicht als Nachweis für diese Änderungen.

## Ausdrücklich offene Tests

- Tatsächlicher Web-Serial-/BLE-Verbindungsaufbau mit Companion-Firmware und physischem USB-Port.
- Mindestens ein echter Hop-Trace samt Pfad und SNR.
- Echtes SMTP inklusive Zustell-/Fehlerfall.
- Migration/Restore auf isoliertem MariaDB-System, Rechte des Anwendungsusers und KeyHelp-/Apache-VHost.
- Automatisierte Sicherheitsabnahme gegen vollständige Admin-Rollenverwaltung/Backup.
- Visuelle Prüfung des real gebauten Frontends auf Desktop/Smartphone.

Synthetische Tests werden nicht als Funkmessungen ausgegeben. An Raspberry Pi, Hessen-Testbot und Produktivserver wurden keine Änderungen vorgenommen.

## Konkrete GitHub-CI-Befunde dieser Entwicklung

Ein früherer MariaDB-Lauf zeigte zunächst falsch gequotete Docker-Healthcheck-Optionen; der Workflow nutzt jetzt einen expliziten `docker exec healthcheck.sh`-Test. Ein Lauf am Commit `fba343c8` erreichte MariaDB 11.4 und die Go-Tests; dabei zeigte sich, dass der SMTP-Test die Testvariable für den ursprünglichen OTP-Wiederverwendungscode überschrieben hatte. Die Testvariable wurde korrigiert. Ein weiterer Lauf an `2dab78c9` zeigte eine Typverbreiterung in `src/routeAnalysis.ts` (TS2322) und eine Off-by-one-Grenze beim Brute-Force-Limit. Beide Codefehler wurden gezielt behoben.

**Wichtig:** Erfolgreiche aktuelle Gesamttests nach diesen Korrekturen sind noch nicht durch einen vollständigen CI-Lauf nachgewiesen. Die GitHub-Läufe im Draft-PR sind die maßgeblichen aktuellen Ergebnisse.

Weitere neue Tests: Mehrdeutige Pfad-Hashes, OTP-Ablauf und Wiederverwendung, 5 falsche OTP-Versuche, Login-Limits und gefälschte Proxy-Header, strikt validierte Origins, Backup-CLI-Schutzbedingungen und synthetischer Zwei-Schritt-Admin-Browsertest.

## Neu ausgeführte Integrationstests

- **GitHub-Lauf 39294128270 (Commit `0767ccf0`): alle Frontend-/Backendjobs erfolgreich**, inklusive echtem MariaDB-Dump, Wiederherstellung in `analyzer_restore`, 8 Tabellen auf beiden Seiten, geprüfter Schema-Version und Go-`vet`.
- **GitHub-Lauf 39295297952 (Commit `cb37ba29`): erfolgreich**, inklusive der ersten Step-up-Sitzungsverwaltung, Go- und Frontendprüfungen.

Die anschließenden Erweiterungen für Passwortwechsel, Sicherheitshinweise und zusätzliche Tests sind erst freigegeben, wenn der eigene aktuelle CI-Lauf erfolgreich abgeschlossen wurde. Echte SMTP-/Hardware-/Produktivserver-Abnahme bleibt offen.
