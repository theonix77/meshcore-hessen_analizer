# MeshCore Hessen Analyzer – R1-Integrationskandidat (24.11.2026)

Dieser **GitHub-Pre-Release** enthält die volle auf dem Entwicklungsbranch integrierte Anwendung mit den sechs funktional verglichenen Referenzbereichen. Die fünf Archive sind **alternative Installationsvarianten desselben Analyzers**, keine sechs Programme.

## Enthaltene Dateien

- `MeshCore-Analyzer-XAMPP-Standard.zip` – Frontend für `/meshcore-analyzer/`.
- `MeshCore-Analyzer-XAMPP-Bestehender-Ordner.zip` – Frontend für `/MeshCore%20Hessen%20Analizer/`.
- `MeshCore-Analyzer-KeyHelp-Frontend.zip` – Frontend für eine eigenständige HTTPS-Subdomain.
- `MeshCore-Analyzer-Backend-Linux-amd64.zip` und `MeshCore-Analyzer-Backend-Windows-amd64.zip` – alternativ passender Go-Backenddienst mit MariaDB.
- `SHA256SUMS.txt` und `BITTE-LESEN.txt` – Integritätsprüfung, genaue Quellkennung und Einschränkungen.

**CI-Plattform:** GitHub Actions `ubuntu-24.04` (festgesetzt, weil Playwright 1.56.1 auf dem zuvor automatisch gewählten Ubuntu 26.04 die Chromium-Installation verweigert). Die technische Einschränkung der Testumgebung bedeutet keine ungeprüfte Kompatibilitätszusage für das Zielsystem.

## Tatsächliche technische Prüfungen

Das Release wird **nur erstellt, wenn im selben GitHub-Actions-Lauf** alle Pflichtschritte bestanden sind: `npm ci`, Vite-Produktions- und XAMPP-Builds, Vitest, npm-Audit, normale Desktop-/Mobil-Playwright-Tests, Go-Race-/Vet-/Vulnerability-Checks in isolierter MariaDB, echter Compose-MariaDB-TLS-/Backend-/Browser-REST-/WebSocket-Test, vollständiger Paketbau, Archivstruktur und `sha256sum -c` für alle fünf ZIPs. Eine grüne Workflow-Anzeige und die Assets sind Voraussetzung für eine Aussage über diesen Quellcommit.

## Sicherheitsaktualisierung

Für den Stand vom 24.11.2026 sind `GO-2026-6859` (net/http,
Fix ab Go 1.26.11) und `GO-2026-6278` (gorilla/websocket,
Fixcommit `d67f41855da4`) zwingende Release-Blocker.
Die aktualisierte Toolchain, Modulchecksummen und `govulncheck` müssen
im selben Release-Gate erfolgreich geprüft werden. Ältere Go-1.26.10-Pakete
sind für diese neu bekannt gewordenen Schwachstellen nicht freigegeben.

## Noch **nicht** produktiv abgenommen

Es gibt **keinen** Nachweis für echte BLE-/WebSerial-Companion-Hardware, realen Hop-/Trace-Funkverkehr, Last und Verhalten mehrerer produktiver MQTT-Broker/Observer, reale SMTP-E-Mail-OTP-Zustellung oder die konkrete KeyHelp-/Apache-/TLS-Zielumgebung. Diese Prüfungen bleiben Betreiberabnahme. Das Release ist daher ausdrücklich **Pre-Release und keine Produktivfreigabe**.

- Kein automatisches Aktivieren von MQTT oder Observern; nur geschützte bewusste Admin-Aktion mit Step-up.
- Keine Änderung des Raspberry Pi, Hessen-TestBots, produktiver Webseiten, Datenbanken, DNS- oder Apache-Konfiguration durch diesen Release.
- Go-Backend, MariaDB und SMTP sind für die entsprechenden Server-/Adminfunktionen zusätzlich nötig; das Frontend allein bietet nur die lokalen Funktionen.
- Geprüfte Lizenz-/Datenschutzgrenzen gelten weiterhin; keine Zusicherung vollständiger Originalcodegleichheit bei GPL-/AGPL-/unlizenzierten Projekten.

Installation und die Grenzen des jeweiligen Betriebssystems: [Download-Anleitung](https://github.com/theonix77/meshcore-hessen_analizer/blob/assist/observer-complete-integration-20261028/docs/DOWNLOADS_R1.md). Historische Releases und `main` bleiben unangetastet.
