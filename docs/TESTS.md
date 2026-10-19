# Tests und offene Abnahmen

Alle automatisierten Funk-Fixtures sind synthetisch. Es war kein autorisiertes Funkgerät angeschlossen. Es wurden keine Tests am Raspberry Pi oder Produktivserver ausgeführt.

## Reproduktion

Voraussetzungen: Node.js 24, npm, Go 1.26.9; Browserinstallation für Playwright.

```sh
npm ci
npm run build
npm test
npx playwright install chromium
npm run test:e2e
cd backend
go test ./...
go vet ./...
go build -trimpath -o analyzer .
```

Windows: Beim parallelen Vorhandensein einer alten Node-Version muss der Node-24-Pfad vor npm/Node 16 stehen. In dieser Entwicklungsumgebung wurden Build-/Test-CLIs ausdrücklich mit dem bereitgestellten Node 24.19.0 ausgeführt. Sandbox-Netzwerkbeschränkungen erforderten freigegebene lokale Socket-Verbindungen für den WebSocket-Test und Chromium.

## Umfang

- Paketheader, Transportcodes, Mehrbyte-Pfade, reservierte Kodierung, abgeschnittene Frames.
- Serial-Fragmentierung, Kontaktkoordinaten, Funkparameter, Trace-Tag, negative SNR.
- Unpassende Antworten, Geräte-Timeout, Verbindungsverlust, Hashkollisionen, keine vorgetäuschte Zustellbestätigung.
- BLE-/USB-Browser-API-Mocks inklusive Frameausschnitten, Framing, Reader-Cancel und Freigabe.
- Importvalidierung, Ausschluss fremder Geheimnisfelder, CSV-Formelschutz.
- REST, Fremd-Origin, unbekannte/schreibende Routen, Rate-Limit, echter lokaler WebSocket-Handshake.
- SQLite-Migration und konsistenter Snapshot mit erneuter Öffnung.
- Chromium Desktop 1440×1000 und Mobilviewport 390×844: Navigation, Parser, Import, keine POST-Uploads, kein öffentlicher gesperrter Funktionsbereich, keine horizontale Überbreite.

## Hardware-Abnahme (offen)

Für jedes reale Testgerät Modell, Firmware, OS und Browserversion dokumentieren. Geräteauswahl bewusst bestätigen; Firmware, eigene Kennung, Kontakte/Funkparameter mit dem Gerät vergleichen; BLE-/USB-Kabelabbruch testen. Zwei bekannte Repeater mit eindeutigen Hashes wählen, Umlauf testen und empfangene Trace-Bytes mit den angezeigten SNR vergleichen. Danach erreichbares/unzugängliches Ziel und Timeout testen. Keine Testbelastung am produktiven Pi.

## Hosting-Abnahme (offen)

KeyHelp-/Apache-Modulversionen, Prozessrechte und Konfiguration sind unbekannt. HTTPS, Reverse-Proxy, ACME-Koexistenz und fremde Sites vor/nach Bereitstellung nach `deploy/keyhelp/README.md` prüfen. Docker-Compose ist hier nicht ausgeführt; Host-Netzwerk im Beispiel setzt Linux oder ausdrücklich aktivierte kompatible Docker-Desktop-Unterstützung voraus.

Automatisierte Mock-/Viewporttests sind keine Bestätigung realer Android-/iOS-/Bluetooth-Hardwarekompatibilität. Produktivfreigabe erst nach den echten Abnahmen.

## Ausgeführte Ergebnisse

- TypeScript und Vite-Produktionsbuild erfolgreich.
- 19 Unit-/Protokoll-/Transporttests erfolgreich.
- 6 Chromium-Prüfungen erfolgreich (Desktop/Mobil einschließlich Screenshots).
- Go-API/WebSocket/SQLite-Backup-Tests, Build und vet erfolgreich.
- npm audit: keine bekannten Schwachstellen.
- govulncheck v1.9.0 mit Go 1.26.9: keine vom Anwendungscode erreichbaren bekannten Schwachstellen; ein Befund in importierten, nicht aufgerufenen Paketpfaden.
- Docker-Daemon lokal nicht verfügbar; keine Apache-/Containerprüfung behauptet.
