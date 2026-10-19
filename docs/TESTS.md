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
