# Änderungen

## Unveröffentlicht — Integrationsbranch 28.10.2026

- Verbindliche Datenbank auf MariaDB/MySQL umgestellt; Adminlogin mit Passwort und E-Mail-Einmalcode, sichere Sessions, Rollen, Step-up, Audit, Backupverwaltung und verschlüsselte Integrationsgeheimnisse.
- MQTT-/Observer-Konfiguration ausschließlich in der geschützten Admin-GUI, nach Neuinstallation deaktiviert und öffentlich unsichtbar.
- liteScope-Hashmatrix, RF-Verteilung, Paketabschnitte und Hashfarben sowie öffentliche `meshcore.js`-Konstanten/Parserteile integriert und lizenziert dokumentiert.
- MariaDB-Migration 007 speichert validierte Observer-Empfangsmetadaten ohne Raw-Paket, Nachrichteninhalt, Schlüssel oder Koordinaten; geschützte interne Mehrbeobachter-/Signalübersicht ergänzt.
- Vollständiger aktueller Quellprojektabgleich für CoreScope, liteScope, Beacon, Mesh Health Check, `meshcore.js`, `meshcore_py` und HopRadar dokumentiert. Noch fehlende Zentralanalysefunktionen werden nicht als fertig ausgegeben.

## 0.1.0 — R1-Prüfkandidat, 19.10.2026

- Deutsche responsive React-App mit Dashboard, lokalem Node, Hop-Test, Paketmonitor, Routinganalyse und Historie.
- Explizite BLE-/Serial-Verbindung, lesende Geräteabfragen, sequenzielle Requests und geprügte Trace-Korrelation.
- Leaflet-Kontaktkarte, geplante/gemessene Pfade, Empfangsstatistik und lokaler Recording-Import.
- JSON/CSV/Diagnoseexport und Testvergleich; keine automatische Datenübertragung.
- Historischer damaliger Go/SQLite-Zwischenstand mit REST-/WebSocket-Betriebsstatus; durch die spätere verbindliche MariaDB/MySQL-Umstellung ersetzt.
- Tests, CI, KeyHelp-Konfigurationsbeispiele und deutscher Betriebsleitfaden.
- Hardware-/Hostingabnahme bleibt ausdrücklich offen. Mehrbyte-Trace-Senden ist versionsabhängig freigegeben und muss am realen Gerät abgenommen werden.

## 28.12.2026 – PR #7 `assist/observer-complete-integration-20261028`

- **Route Preview Fix**: Behoben der Regression in `tests/browser.spec.ts` (Zeile 1049). Die Routenvorprüfung nach bestätigter Repeater-Auswahl zeigt nun explizit `{route.length} Ziel-Repeater` oder fallback `"Wähle mindestens einen Ziel-Repeater"` statt null. Commit `7ff8d1b`.
- **Redundant Components Removed**: Entferne `src/HopTracking.tsx` und `src/TraceReplay.tsx`. Die animierte Trace-Wiedergabe ist bereits in der Anwendung implementiert. Commits `04bcce3` und `dc36b57`.
- **MQTT/Observer Activation Rules**: Aktualisiert gemäß aktuellen Betreiberregeln. MQTT und Observer werden ausschließlich über die geschützte Admin-GUI mit Passwort und E-Mail-OTP-Step-up verwaltet. Die frühere SSH-only-Regel ist aufgehoben. Admin-Panel zeigt explizite Aktivierung/Deaktivierung mit Persistenz, Status, Fehler, Audit, Abhängigkeiten und kontrolliertem Abschalten.
- **UI/Design**: MeshCore-Hessen-Farbschema mit neongrünen Akzenten (`#50d926`) im hellen und dunklen Modus erhalten. Responsive Darstellung, Tabellen, Filter und Detailansichten konsistent gestaltet.
- **Dokumentation**: README.md, AGENTS.md und Integrationsmatrix aktualisiert. Restarbeitenliste präzise dokumentiert.
