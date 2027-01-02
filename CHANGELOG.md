# Änderungen

## Unveröffentlicht — 02.01.2027: Passkeys und WAF

- WebAuthn-Passkey-Registrierung mit zusätzlicher Passwort-/E-Mail-Bestätigung, verbindlicher dritter Anmeldestufe für registrierte Konten und geschütztem Widerruf. Letzter Passkey nur per ausdrücklich bestätigter Offline-Recovery zurücksetzbar.
- MariaDB-Migration 028 für öffentliche Credential-Daten und kurzlebige, einmalige WebAuthn-Ceremonies; atomare Sitzungswiderrufe bei Änderungen.
- KeyHelp-Muster für ModSecurity/OWASP CRS und vorgelagerten Edge-/Origin-Schutz; isolierter CI-WAF-Test mit festgeschriebenem Image-Digest. Reale Edge-/Hosting-Aktivierung weiterhin separat erforderlich.
- Responsive Passkey-Verwaltung im geschützten Adminbereich, Desktop/Mobil und Hell/Dunkel; virtuelle Chromium-WebAuthn-Prüfung.

## Unveröffentlicht — Integrationsbranch 28.10.2026

- Verbindliche Datenbank auf MariaDB/MySQL umgestellt; Adminlogin mit Passwort und E-Mail-Einmalcode, sichere Sessions, Rollen, Step-up, Audit, Backupverwaltung und verschlüsselte Integrationsgeheimnisse.
- MQTT-/Observer-Konfiguration ausschließlich in der geschützten Admin-GUI, nach Neuinstallation deaktiviert und öffentlich unsichtbar.
- liteScope-Hashmatrix, RF-Verteilung, Paketabschnitte und Hashfarben sowie öffentliche `meshcore.js`-Konstanten/Parserteile integriert und lizenziert dokumentiert.
- MariaDB-Migration 007 speichert validierte Observer-Empfangsmetadaten ohne Raw-Paket, Nachrichteninhalt, Schlüssel oder Koordinaten; geschützte interne Mehrbeobachter-/Signalübersicht ergänzt.
- Vollständiger aktueller Quellprojektabgleich für CoreScope, liteScope, Beacon, Mesh Health Check, `meshcore.js`, `meshcore_py` und HopRadar dokumentiert. Noch fehlende Zentralanalysefunktionen werden nicht als fertig ausgegeben.

## 0.1.0 — R1-Prüfkandidat, 19.10.2026

- Deutsche responsive React-App mit Dashboard, lokalem Node, Hop-Test, Paketmonitor, Routinganalyse und Historie.
- Explizite BLE-/Serial-Verbindung, lesende Geräteabfragen, sequenzielle Requests und geprüfte Trace-Korrelation.
- Leaflet-Kontaktkarte, geplante/gemessene Pfade, Empfangsstatistik und lokaler Recording-Import.
- JSON/CSV/Diagnoseexport und Testvergleich; keine automatische Datenübertragung.
- Historischer damaliger Go/SQLite-Zwischenstand mit REST-/WebSocket-Betriebsstatus; durch die spätere verbindliche MariaDB/MySQL-Umstellung ersetzt.
- Tests, CI, KeyHelp-Konfigurationsbeispiele und deutscher Betriebsleitfaden.
- Hardware-/Hostingabnahme bleibt ausdrücklich offen. Mehrbyte-Trace-Senden ist versionsabhängig freigegeben und muss am realen Gerät abgenommen werden.

## 30.12.2026 – Wiederherstellung des Entwicklungsstands

- `src/main.tsx` vollständig und byteidentisch aus `562961bda672b19a6b91ea944712d6b5ad6a9df2` wiederhergestellt; die von LM Studio entfernten Analyseansichten, Logos, Navigation, lokale Suche und geschützten Datenwege bleiben erhalten.
- Nicht eingebundene, redundante Hop-/Trace- und simulierte Mesh-Health-Check-Komponenten entfernt; bestehende funktionsfähige Implementierungen bleiben erhalten.
- Der zuvor im Paketlauf `52513989473` beobachtete Routenauswahlfehler ist weiterhin offen. Neue CI-Prüfung erforderlich; keine erneute Freigabe behauptet.


## 30.12.2026 – Historische Paket- und Observer-Wiedergabe

- Kontrollierter Repeater-Auswahlwert und ausdrücklich bestätigte Übernahme; R1-, Design- und Paketworkflow auf `3f0da6c8` erfolgreich.
- Eigenständige chronologische Paketwiedergabe in Paketmonitor und geschützter Observer-Auswertung, aus den bereits geladenen Metadaten: eingefrorene Momentaufnahme, Zeitregler, Start/Pause, Schritte, Geschwindigkeit und gleichzeitig eingegangene Beobachtungen. Keine zusätzliche Datenerhebung oder Funkaktion.
- Direkte Verknüpfung mit exakt vorhandenem lokalem Paketdetail beziehungsweise geschütztem zentralem Empfangsbeleg; keine falsche Identitätszuordnung.
- Vier neue Unit-Regressionen, Browserprüfungen einschließlich beider Farbschemata sowie aktualisierte README und Restlückendokumentation. Der anschließende R1-Lauf auf `af711a72` und der Designworkflow waren erfolgreich; siehe TESTS.md.
- Explizite Pause-Nachholung für lokale und zentrale Metadaten, zwei zusätzliche Zeitlupentempi. Getrennter zentraler Pausenpuffer mit exakter Empfangs-ID-Deduplizierung, sichtbarem Überlaufhinweis und Löschung bei Filter-/Ansichts-/Sitzungswechsel; keine zusätzliche Netzdatenerfassung.
- Mobile Sichtprüfung: unleserliche Tabellenspalten durch responsive Belegkarten ersetzt, Zeitregler im vorhandenen Farbschema und Singularbeschriftungen korrigiert. Neun neue Aufnahmen anschließend einzeln geprüft und im README verlinkt. Keine vollständige Hardware-/Produktionsabnahme behauptet.

- Der separate Paketlauf `52821841335` auf `af711a72` ist erfolgreich; alle fünf Installationsvarianten sind erstellt und die SHA-256-Prüfsummen bestätigt. Aktueller Download in der README; PR bleibt Draft.
