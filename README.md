# MeshCore Hessen Analyzer

Deutschsprachige React-/Go-Anwendung für lokale MeshCore-Companions, Hop-/Trace-Tests und Funkdiagnose.

**Stand: R1-Prüfkandidat.** Softwaretests nutzen synthetische Protokolldaten und echte lokale HTTP-/WebSocket-Verbindungen. Reale Funkhardware und produktives KeyHelp-Hosting sind noch nicht abgenommen. Keine erfundenen Live-Messungen.

## Start

Voraussetzungen: Node.js 24 mit npm, optional Go 1.26.9.

```sh
npm ci
npm run dev
```

Unter http://localhost:5173 öffnen. Node per Bluetooth oder USB bewusst auswählen. Browser-API, sichere Umgebung und kompatible Companion-Firmware sind erforderlich. Ohne Node bleiben Messansichten leer. Synthetische Empfangsaufzeichnung: fixtures/receive-log.json bewusst im Paketmonitor importieren.

Optionales Backend im zweiten Terminal:

```sh
cd backend
go run . -listen 127.0.0.1:8081 -db data/analyzer.db -origin http://localhost:5173
```

Vite proxyt /api/ und /ws/. Auf der Hilfeseite kann REST/WebSocket bewusst geprüft werden. Die Browser-Origin muss exakt zur Konfiguration passen.

## Funktionen

- Dashboard, Empfangsstatistik und Zeitverlauf.
- Web Bluetooth/Serial, Geräte-/Kontakt-/Funkparameterabfrage, Trennen und manuelles Wiederverbinden.
- Geordnete Repeaterroute, bestätigter Einzeltest, Trace-Tag/Pfad/SNR-Prüfung, Timeout und Abbruch. Einbyte-Hashes standardmäßig; Mehrbyte-Traces bei erkennbarer Firmware ab 1.11.
- Lokaler Paketmonitor, Filter, RSSI/SNR und abgesicherter Recording-Import.
- Header, Transportcodes, Mehrbyte-Paketpfade und Hash-Mehrdeutigkeiten.
- Leaflet-Kontaktkarte mit geplanten und empfangenen Trace-Pfaden, ohne externe Kachelabfragen oder Reichweitensimulation.
- Optionale lokale Historie, Vergleich, JSON/CSV-/Diagnoseexport und Löschung.
- Go/SQLite, Migration, REST-/WebSocket-Betriebsstatus und konsistenter Snapshot.

Keine Registrierung oder automatischen Uploads. Bestehender Pi, Hessen-Testbot, Uptime Kuma und Planungswerkzeuge bleiben unverändert.

## Build und Tests

```sh
npm run build
npm test
npx playwright install chromium
npm run test:e2e
cd backend
go test ./...
go vet ./...
go build -trimpath -o analyzer .
```

dist/ ist statisch hostbar; Go ist für Browserfunktionen nicht erforderlich. Optionales docker compose up --build startet das Backend mit Linux-Host-Netzwerk; native Ausführung ist vorzuziehen. Docker wurde hier nicht geprüft und ist keine Produktivvoraussetzung.

## Dokumentation

- [KeyHelp, Update, Backup und Rückbau](deploy/keyhelp/README.md)
- [Architektur und Protokollentscheidungen](docs/ARCHITEKTUR.md)
- [REST und WebSocket](docs/API.md)
- [Tests und offene Abnahmen](docs/TESTS.md)
- [Anforderungsabdeckung](docs/ABNAHME_R1.md)
- [Sicherheit](SECURITY.md), [Mitwirken](CONTRIBUTING.md), [Änderungen](CHANGELOG.md)
- [R1-Freigabe](docs/UMSETZUNGSFREIGABE.md), [Pflichtenheft](docs/Pflichtenheft.md)

## Lizenzentscheidung

Eigenständige Neuimplementierung unter [MIT](LICENSE). Keine Codeübernahme aus HopRadar, CoreScope oder liteScope. MeshCore-SDK nur als Protokollreferenz geprüft; Adapterentscheidung in der Architektur. React/ReactDOM/Scheduler: MIT; Leaflet: BSD-2-Clause. Go-Komponenten besitzen eigene permissive Lizenztexte. [Drittanbieterhinweise](THIRD_PARTY_NOTICES.md) bei Distribution beilegen. Lockdateien pinnen Versionen. Die Repository-Sichtbarkeit bleibt unverändert.
