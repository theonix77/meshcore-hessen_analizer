## Verbindlicher Originalauftrag – Integration sämtlicher Referenzfunktionen

Der ursprüngliche Auftrag verlangt einen einzigen Analyzer, dessen vorhandene Open-Source-Bausteine **vor eigener Neuprogrammierung verglichen** werden. [CoreScope](https://github.com/Kpa-clawbot/CoreScope) ist die zunächst vorgeschlagene Pilotbasis, [liteScope](https://github.com/RikoDEV/litescope) die alternative Go-/React-Basis, [MeshCore Beacon](https://github.com/MeshCore-Beacon/beacon-server) und [Mesh Health Check](https://github.com/yellowcooln/meshcore-health-check) weitere Kandidaten für zentrale Ingest-/Empfangsdiagnose. [HopRadar](https://hopradar.net/) ist das **Funktionsvorbild** für den voll integrierten lokalen Hop-/Trace-/RX-Tester, aber keine als frei kopierbar bestätigte Quellcodebasis. Die offiziellen MeshCore-Bibliotheken `meshcore.js` und `meshcore_py` bleiben Protokollreferenzen.

**Abnahmesperre:** Jede Referenzanwendung ist vollständig auf Einzelfunktionsebene gegen den aktuellen Anwendungscode einschließlich PR #7 und vorhandener Pilotzweige abzugleichen. Für jede Funktion sind Quellpfad, Revision, Lizenz, Zielmodul, Implementierungsstand und ausgeführter Funktionstest nachzuweisen. Alle fehlenden fachlich relevanten Funktionen sind in die gemeinsame Anwendung zu integrieren; keine separaten Dashboards als Ersatz, keine bloßen Links, keine Platzhalter. Lizenzkonforme Wiederverwendung hat Vorrang; bei nicht übernehmbarem Code ist die Funktion eigenständig umzusetzen. Historische MIT-Stände und deren Abhängigkeiten sind ausdrücklich zu berücksichtigen. Keine Fertigmeldung allein aufgrund von Dokumentation, Pilotcode oder vorhandenen Menüeinträgen. Die bestehenden Sicherheitsvorgaben bleiben verbindlich: zentrale deaktivierte Module bleiben standardmäßig aus und sind ausschließlich durch autorisierte Administratoren im Admin-Panel aktivierbar.

# MeshCore Hessen Analyzer

**Ein Analyzer für lokale MeshCore-Funkdiagnose und zentrale Netzwerkanalyse.**

[![Lizenz MIT](https://img.shields.io/badge/Lizenz-MIT-green)](LICENSE) [![Releasekandidat](https://img.shields.io/badge/Release-R1%20RC-orange)](https://github.com/theonix77/meshcore-hessen_analizer/releases/tag/r1-rc-20261027-r1-audit)

> Entwicklungsstand: 28.12.2026. Der veröffentlichte R1-Kandidat ist nicht die vollständige Zielanwendung. Die Erweiterung um zentrale Dienste und weitere Referenzfunktionen läuft; eine neue Gesamtabnahme steht aus.

[Downloads](#downloads-und-installation) · [Funktionen](#funktionsumfang) · [Oberfläche](#oberfläche-in-bildern) · [Entwicklung](#entwicklung-und-quellprojekte) · [Dokumentation](#dokumentation)

## Modernisierte Oberfläche – Entwicklungsstand PR #7

Die Designänderungen sind in den Commits [062bc016](https://github.com/theonix77/meshcore-hessen_analizer/commit/062bc01634d9ab5bc7ed303ff070497d906208e9) und [fe7a7619](https://github.com/theonix77/meshcore-hessen_analizer/commit/fe7a761924f6c172074bf7d8486e5c8374a43afd) gespeichert. Für den letzten Commit meldet GitHub erfolgreiche [Designprüfung](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52291447448), [Anwendungsprüfung](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52291447416) und [Paketerstellung](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52291447449).

[43 neue echte Browseraufnahmen als GitHub-Actions-Artefakt](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52291447448/artifacts/18049161271) (zeitlich begrenztes Archiv, synthetische Testdaten). Enthalten sind Dashboard, Mein Node, Hop-Test, Paketmonitor, Regionen/Routing, Testhistorie, Hilfe und Admin-Login jeweils in Desktop/Mobil und Hell/Dunkel (32 Bilder), Observer-Übersicht und Netzwerkexplorer in denselben vier Varianten (8 Bilder), sowie gefüllte Admin-, Trace- und Monitoransichten (3 Bilder). Die dauerhafte Übernahme der PNG-Dateien und die visuelle Einzelabnahme stehen noch aus; die folgenden älteren R1-Bilder sind ausdrücklich nicht die modernisierte Oberfläche.

## Oberfläche in Bildern

Die folgenden vorhandenen R1-Full-Page-Aufnahmen stammen aus der automatisierten Chromium-Testumgebung. Sie enthalten keine echten Nutzer-, Funk- oder Zugangsdaten. Gefüllte Ansichten sind ausdrücklich synthetische Test-Fixtures. Sie zeigen den dokumentierten bisherigen Designstand, nicht eine neu abgenommene Oberfläche. Ein Klick öffnet das jeweilige Bild in voller Auflösung.

[![Dashboard des MeshCore Hessen Analyzer](docs/images/readme/dashboard-desktop.png)](docs/images/readme/dashboard-desktop.png)

<details>
<summary>Mobile Dashboardansicht</summary>

[![Mobile Dashboardansicht](docs/images/readme/dashboard-mobile.png)](docs/images/readme/dashboard-mobile.png)

</details>

<details>
<summary>Hop-Test mit Routenvorprüfung und Karte</summary>

[![Hop-Test mit Routenvorprüfung](docs/images/readme/hop-test-desktop.png)](docs/images/readme/hop-test-desktop.png)

</details>

<details>
<summary>Paketmonitor mit lokalen Filtern und Export</summary>

[![Paketmonitor mit synthetischen Importereignissen](docs/images/readme/paketmonitor-desktop.png)](docs/images/readme/paketmonitor-desktop.png)

</details>

<details>
<summary>Trace-Vergleich mit synthetischen Messungen</summary>

[![Trace-Vergleich mit synthetischen Messungen](docs/images/readme/trace-vergleich-desktop.png)](docs/images/readme/trace-vergleich-desktop.png)

</details>

<details>
<summary>Geschützte Administration und vorbereitete Dienste</summary>

[![Geschützte Administration mit synthetischem Backend](docs/images/readme/administration-desktop.png)](docs/images/readme/administration-desktop.png)

</details>


## Funktionsumfang

| Bereich | Vorhandener R1-Code | Ziel der Erweiterung |
| --- | --- | --- |
| Dashboard | Lokale Übersicht, helles Design und Dunkelmodus | Einheitliche lokale und zentrale Übersicht |
| Companion | USB/BLE, Kontakte, lokale Node-Verbindung | Reale Hardwareabnahme |
| Hop/Trace | Hop-Test, Trace-Vergleich, Routenvorprüfung | Vollständiger HopRadar-Funktionsabgleich |
| Paketmonitor | Filter, Pause, Details, CSV/JSON | Zentrale Live-Pakete, Decoder, Wiedergabe |
| Karte | Kontakte, lokale Trace-Routen | Live-Netztopologie und Observer-Ansichten |
| Routing | Scopes, lokale Routenauswertung | Zentrale Routenanalyse |
| Health Check | Noch nicht vollständig integriert | Testsitzungen, Empfangs- und Erreichbarkeitsanalyse |
| MQTT / Observer / RX | Deaktivierte vorbereitete Schnittstellen | Vollständige zentrale Erfassung und Auswertung |
| Raspberry Pi | Deaktiviert | Separates Gateway ohne Eingriff in Testbot |
| Administration | Passwort, E-Mail-OTP, Rollen, Sessions, Audit, Backup | Geschützte Modulkonfiguration und Aktivierung |
| Datenbank | Go-Backend mit MariaDB/MySQL | Erweiterung für zentrale Messdaten |

Lokale Browserfunktionen bleiben ohne Login und Backend nutzbar. Private Funkdaten werden nicht automatisch hochgeladen. Die bestehende Gelände- und Reichweitenplanung auf meshcore-hessen.de wird nicht dupliziert.

## Architektur und Sicherheit

React/TypeScript/Vite bilden eine einzige Weboberfläche; Go stellt REST und WebSocket bereit, MariaDB/MySQL dient als Serverdatenbank. XAMPP und KeyHelp sind alternative Installationsziele, keine getrennten Produkte. Helles Design ist Standard, Dunkelmodus bleibt verfügbar.

**Betreiberentscheidung vom 28.12.2026:** Alle zentralen Funktionen vollständig implementieren, aber standardmäßig ausgeschaltet lassen. Aktivierung ausschließlich durch berechtigte Administratoren im geschützten Admin-Panel, mit persistentem serverseitigem Zustand, Audit, Abhängigkeitsprüfung und sicherem Abschalten. Keine automatische Aktivierung durch Installation, Migration, Neustart oder SSH. Diese Schalter sind Zielumfang, nicht bereits fertiggestellte R1-Funktionen. Der produktive Pi/Testbot bleibt unverändert.

## Entwicklung und Quellprojekte

| Referenz | Lizenz / Verwendung | Stand |
| --- | --- | --- |
| [CoreScope](https://github.com/Kpa-clawbot/CoreScope) | Aktuell GPL-3.0; historischer MIT-Stand 592061ec | Isolierter Decoder-Pilot mit 84 Original-Testfunktionen |
| [liteScope](https://github.com/RikoDEV/litescope) | MIT; Decoder-Herkunft gesondert prüfen | Paketabschnittslogik teilweise übernommen |
| [MeshCore Beacon](https://github.com/MeshCore-Beacon/beacon-server) | AGPL-3.0 | Referenz für zentrale Erfassung, Integration offen |
| [Mesh Health Check](https://github.com/yellowcooln/meshcore-health-check) | Aktuell GPL-3.0; historische Version 1.4.2 MIT | Isolierter Hilfsfunktions-Pilot mit 8 Original-Testfunktionen |
| [HopRadar](https://hopradar.net/) | Funktionsreferenz, keine bestätigte Quellcodefreigabe | Vollständiger Abgleich offen |
| [HessenMesh Analyzer](https://analyzer.hessenmesh.de/#map?map=live) | Zusätzliche Funktions- und Designreferenz | Live-Inspektion offen |
| [meshcore.js](https://github.com/meshcore-dev/meshcore.js) / meshcore_py | MIT, Protokollreferenzen | Paketlayout teilweise übernommen; Gateway offen |

Die beiden Pilotmodule liegen im [separaten Entwicklungszweig](https://github.com/theonix77/meshcore-hessen_analizer/tree/integration/corescope-mit-pilot/pilots). Die 92 Original-Testfunktionen sind noch nicht ausgeführt; die Piloten sind nicht Bestandteil des veröffentlichten R1-Pakets. Vor jeder weiteren Eigenentwicklung werden vorhandene Quellen, Lizenzen und tatsächlicher Funktionsbestand verglichen. Siehe [Quellcode- und Lizenzprüfung](docs/QUELLCODE_LIZENZPRUEFUNG_2026-12-28.md) und [Drittanbieterhinweise](THIRD_PARTY_NOTICES.md).

## Offene Funktionen und verbindliche Restarbeiten (28.12.2026)

Maßgeblicher zusätzlicher Entwicklungsbestand: [Draft-PR #7](https://github.com/theonix77/meshcore-hessen_analizer/pull/7), [Integrationsmatrix im Entwicklungszweig](https://github.com/theonix77/meshcore-hessen_analizer/blob/fe7a761924f6c172074bf7d8486e5c8374a43afd/docs/VERBINDLICHE_INTEGRATIONSMATRIX_2026-10-29.md). Die obige R1-Tabelle beschreibt den veröffentlichten Stand, nicht den gesamten PR-#7-Code. Vorhandene Funktionen dürfen nicht erneut entwickelt werden.

| Restarbeit | Konkret fehlender Nachweis bzw. Umfang |
| --- | --- |
| Zusammenführung | PR #7 einschließlich aller lokalen, zentralen und Admin-Komponenten mit main und neuen Betreiber-/Lizenzvorgaben abgleichen; keine vorhandenen Funktionen verlieren |
| CoreScope / liteScope | Historischen MIT-Decoder mit Originaltests und aktuellen offiziellen Protokollfixtures praktisch vergleichen; geeignete bestehende Bausteine wiederverwenden; Decoder-Herkunft klären; VCR-Aufzeichnung/Wiedergabe und vollständige Paketdetails gegen Referenzen prüfen und fehlende Teile ergänzen |
| Beacon / Observer / MQTT | Vorhandene Mehrbroker-, Live-, Netzwerk- und Empfangswege erhalten; reale Mehrbroker-, Reconnect-, Last- und Ausfalltests; stabile Ereignisidentität/Deduplizierung und Geräteauthentizität nur bei belegbarer Protokollgrundlage |
| Mesh Health Check | Vorhandene MHC-Sitzungen, autorisierten Testkanal, Zielobserver, Empfangsvergleich und Pfadkorrelation mit historischem MIT-Code vergleichen; fehlende Teile ergänzen; reale Testkanal-/Hardwareabnahme |
| HopRadar | Lokalen RX-Radar, USB/BLE, Hop-/Trace, RSSI/SNR, Routenvergleich, Historie, Karte, Geräte-/Nachbar-/Telemetrieansichten vollständig gegen tatsächlichen Referenzumfang prüfen; fehlende Funktionen ergänzen |
| HessenMesh Analyzer | Live-Inspektion aller tatsächlichen Ansichten, Filter, Karten-, Paket-, Observer-, Routing- und Statistikfunktionen; Funktionsdelta dokumentieren und implementieren; keine Quellcodefreigabe unterstellen |
| Raspberry Pi | Eigenständigen Gateway-Datenweg vollständig nachweisen bzw. ergänzen; isolierte Tests mit offiziellen SDKs; keine Änderung des produktiven Pi/Testbots ohne gesonderte Freigabe |
| Admin | Vorhandene geschützte MQTT-/Observer-Steuerung prüfen und auf sämtliche zentralen Module ausweiten: standardmäßig aus, explizite Admin-Aktivierung, Persistenz, Status, Fehler, Audit, Abhängigkeiten, kontrolliertes Abschalten; keine öffentliche Aktivierung |
| Design | Begonnene Modernisierung des neueren Zweigs erhalten, sämtliche Ansichten konsistent gestalten; responsive Darstellung, Hell-/Dunkelmodus; keine erfundenen Daten |
| Screenshots | Neue echte Aufnahmen jeder relevanten Ansicht: Dashboard, Live-Karte, Paketmonitor/-details, Hop/Trace, RX-Radar, Hashmatrix, Signalstatistik, Geräte/Telemetrie/Nachbarn/Kontakte/Kanäle, Observer-Übersicht/-Detail/-Vergleich/-Live, Netzwerkexplorer/-karte, Node-Details, Pfadkandidaten, Routing-Baseline, Health-Check-Sitzungen/-Ziele/-Abdeckung, Admin-Konfiguration/-Status; zusätzlich Mobil und Dunkelmodus. Alte Bilder nicht als neuen Stand ausgeben |
| Abnahme | Vollständige aktuelle Unit-, Browser-, Go-, MariaDB-, Sicherheits-, Hardware-, SMTP- und Hostingtests; Installationspakete, Handbücher, Lizenznachweise und README aktualisieren |

PR #7 enthält bereits zahlreiche der genannten Ansichten und Datenwege. Ein offener Referenzabgleich ist kein Beweis, dass eine Funktion fehlt. Private fremde Nachrichten und Schlüssel bleiben gemäß bestehender Datenschutzgrenzen ausgeschlossen. Keine Fertigmeldung vor tatsächlicher Abnahme.

## Downloads und Installation

Der letzte dokumentierte [R1-Pre-Release](https://github.com/theonix77/meshcore-hessen_analizer/releases/tag/r1-rc-20261027-r1-audit) bietet XAMPP- und KeyHelp-Pakete. [Downloadanleitung](docs/DOWNLOADS_R1.md). Die GitHub-Quellcode-ZIP ist keine fertige XAMPP-Webseite.

## Tests und Abnahme

Für den historischen Paketquellstand `17904bc53ab6654e48bae26a47c38595b19416ea` dokumentiert die R1-Abnahme 210 Vitest-Tests, 68 Playwright-Prüfungen, Vite-/TypeScript-Builds, Go/MariaDB-Tests, Race Detector, Crossbuilds und isolierten Backup/Restore. Diese Ergebnisse gelten nicht automatisch für den aktuellen Entwicklungsstand. Reale USB-/BLE-/Funkhardware, SMTP, KeyHelp und die vollständige neue Integration sind noch nicht abgenommen. [Tests](docs/TESTS.md) · [R1-Abnahme](docs/ABNAHME_R1.md).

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
go mod verify
go test ./...
go run . -listen 127.0.0.1:8081 -origin http://localhost:5173
```

XAMPP-Unterordner-Build: `npm run build -- --mode xampp`. Nur `dist/` ins Webroot, niemals Secrets, Datenbank oder Quellcode. Für die Node-Geräteverbindung im Browser HTTPS oder geeignetes localhost verwenden.

## Livebetrieb per SSH auf dem KeyHelp-/Apache-Server

Die folgenden Schritte werden ausschließlich in einer autorisierten SSH-Sitzung ausgeführt. Sie verändern keine vorhandene Webseite, keine KeyHelp-Systemdatenbank und keinen globalen Apache-Port. Vorher müssen die tatsächliche Linux-Distribution, verfügbare `systemd`-/Dienstrechte, der KeyHelp-Webroot der eigenen Analyzer-Subdomain und der von KeyHelp unterstützte Weg für domainspezifische Apache-Direktiven geprüft werden.

### 1. Dateien und Dienstkonto

Das Frontend-ZIP wird nur in den Webroot der **eigenen Analyzer-Subdomain** entpackt. Backend, Konfiguration, Zertifikate und Backups liegen außerhalb jedes Webroots. Beispiel mit bewusst getrennten Pfaden:

```sh
sudo useradd --system --home /nonexistent --shell /usr/sbin/nologin meshcore-analyzer
sudo install -d -o root -g meshcore-analyzer -m 0750 /opt/meshcore-analyzer
sudo install -d -o root -g meshcore-analyzer -m 0750 /etc/meshcore-analyzer
sudo install -d -o meshcore-analyzer -g meshcore-analyzer -m 0700 /var/lib/meshcore-analyzer/backups
sudo install -o root -g meshcore-analyzer -m 0750 analyzer /opt/meshcore-analyzer/analyzer
```

Falls KeyHelp keine eigenen Systemdienste oder kein `sudo` erlaubt, diese Schritte nicht erzwingen. Dann muss der Betreiber einen unterstützten Dienstweg oder einen getrennten freigegebenen Backend-Host bereitstellen; das statische Frontend bleibt unabhängig nutzbar.

### 2. Eigene MariaDB-Datenbank

In KeyHelp eine separate Datenbank und einen separaten Benutzer nur für den Analyzer anlegen. Niemals MariaDB-Root, die KeyHelp-Systemdatenbank oder die Zugangsdaten anderer Webseiten verwenden. Der Benutzer benötigt im Analyzer-Schema ausschließlich `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `CREATE`, `ALTER`, `INDEX` und `REFERENCES`. `DROP`, `GRANT OPTION` und globale Rechte sind nicht vorgesehen. Migrationen 001–005 werden beim ersten Backendstart ausgeführt.

Bei einer Datenbank auf einem anderen Host ist verifiziertes TLS Pflicht. Das private CA-Zertifikat wird außerhalb des Webroots abgelegt; `DB_HOST` muss exakt zum DNS-Namen im Datenbankzertifikat passen. Nur bei MariaDB auf demselben Loopback-Host darf ausdrücklich `DB_TLS_MODE=disabled` verwendet werden.

### 3. Private Environment-Datei

Die Datei `/etc/meshcore-analyzer/environment` wird über SSH angelegt, gehört `root:meshcore-analyzer` und erhält Modus `0640`. Keine echten Werte in Git, Tickets, Chat oder Shell-Skripte kopieren.

```dotenv
DB_HOST=db.example.internal
DB_PORT=3306
DB_NAME=analyzer
DB_USER=analyzer
DB_PASSWORD=EIN_EIGENES_LANGES_DATENBANKPASSWORT
DB_TLS_MODE=required
DB_TLS_CA_FILE=/etc/meshcore-analyzer/mariadb-ca.pem

ADMIN_OTP_SECRET=MINDESTENS_32_ZUFAELLIGE_BYTES
SMTP_HOST=mail.example.invalid
SMTP_PORT=587
SMTP_USER=analyzer@example.invalid
SMTP_PASSWORD=EIN_EIGENES_SMTP_PASSWORT
SMTP_FROM=analyzer@example.invalid
SMTP_TLS_MODE=starttls

# Nur der tatsächliche lokale Apache-Reverse-Proxy, sonst leer lassen.
TRUSTED_PROXY_IPS=127.0.0.1,::1

ANALYZER_BACKUP_DIR=/var/lib/meshcore-analyzer/backups
ANALYZER_PUBLIC_ROOT=/PFAD/ZUM/KEYHELP-WEBROOT-DER-ANALYZER-SUBDOMAIN

# Vorbereitete Module: Die Werte werden nur serverseitig geprüft.
# MQTT und Observer bleiben im aktuellen Build trotzdem deaktiviert.
ANALYZER_MQTT_BROKER=mqtts://broker.example.internal:8883
ANALYZER_MQTT_CA_FILE=/etc/meshcore-analyzer/mqtt-ca.pem
ANALYZER_OBSERVER_ID=hessen-observer-01
```

Zufallswerte lokal auf dem Server erzeugen, beispielsweise `openssl rand -hex 32` für `ADMIN_OTP_SECRET`. Die Environment-Datei anschließend prüfen, ohne ihren Inhalt in Logs auszugeben:

```sh
sudo chown root:meshcore-analyzer /etc/meshcore-analyzer/environment
sudo chmod 0640 /etc/meshcore-analyzer/environment
sudo test "$(stat -c %a /etc/meshcore-analyzer/environment)" = 640
```

`SMTP_TLS_MODE=starttls` erzwingt STARTTLS; `implicit` verwendet TLS ab Verbindungsbeginn. Ohne funktionierendes SMTP wird keine vollständige Admin-Sitzung ausgestellt. MQTT-/Observer-Ziel, CA und Kennung erscheinen in der Admin-GUI nur als „serverseitig hinterlegt“; konkrete Werte oder Passwörter werden nicht an den Browser übertragen. Im veröffentlichten R1-Kandidaten gibt es noch keinen Web-Schalter zur Aktivierung. Die neue Betreiberentscheidung verlangt dessen vollständige Implementierung im geschützten Admin-Panel; bis dahin bleiben die Dienste aus.

### 4. Backend als Loopback-Dienst

[`deploy/keyhelp/analyzer.service.example`](deploy/keyhelp/analyzer.service.example) auf die festgelegte HTTPS-Origin und die tatsächlichen Pfade anpassen, danach als eigenen Dienst installieren:

```sh
sudo install -o root -g root -m 0644 deploy/keyhelp/analyzer.service.example /etc/systemd/system/meshcore-analyzer.service
sudo systemctl daemon-reload
sudo systemctl enable --now meshcore-analyzer.service
sudo systemctl status --no-pager meshcore-analyzer.service
sudo journalctl -u meshcore-analyzer.service -n 100 --no-pager
```

`ExecStart` muss eine **exakte** öffentliche Origin enthalten, zum Beispiel `-origin https://analyzer.example.de`. Das Backend bindet nur an `127.0.0.1:8081`; Port 8081 wird weder in der Firewall noch in KeyHelp öffentlich freigegeben.

Das erste Adminkonto wird einmalig in einer geschützten SSH-Sitzung angelegt. Dafür den Dienst kurz stoppen, ein mindestens zwölf Zeichen langes Einmal-Bootstrap-Passwort verdeckt einlesen und nur für diesen Prozess übergeben:

```sh
sudo systemctl stop meshcore-analyzer.service
read -rsp 'Einmaliges Bootstrap-Passwort: ' ADMIN_BOOTSTRAP_PASSWORD; printf '\n'
export ADMIN_BOOTSTRAP_PASSWORD
sudo --preserve-env=ADMIN_BOOTSTRAP_PASSWORD -u meshcore-analyzer \
  /bin/sh -c 'set -a; . /etc/meshcore-analyzer/environment; set +a; exec /opt/meshcore-analyzer/analyzer -bootstrap-admin admin@example.de'
unset ADMIN_BOOTSTRAP_PASSWORD
sudo systemctl start meshcore-analyzer.service
```

Das Passwort wird nicht als Kommandozeilenargument gespeichert. Danach ist für jede Anmeldung zusätzlich der achtstellige E-Mail-Code erforderlich. Eine verlorene Mailbox wird ausschließlich über den dokumentierten Offline-Recovery-Weg behandelt, nie über eine öffentliche Umgehungsroute.

### 5. Apache-/KeyHelp-Proxy und Prüfung

Das Fragment [`deploy/keyhelp/apache-domain.conf.example`](deploy/keyhelp/apache-domain.conf.example) ausschließlich für die Analyzer-Subdomain über den von der installierten KeyHelp-Version unterstützten Mechanismus eintragen. Es proxyt nur `/api/` und `/ws/` an Loopback; `/`, Assets und `/.well-known/acme-challenge/` bleiben beim vorhandenen KeyHelp-/Apache-Setup. Vor einem Reload immer Konfiguration und betroffene Subdomain prüfen:

```sh
sudo apachectl configtest
sudo systemctl reload apache2
curl --fail --silent --show-error https://analyzer.example.de/api/health
```

Abschließend im Browser HTTPS, statische Assets, Admin-Login mit E-Mail-Code, `/api/health`, WebSocket-Status und Zertifikatserneuerung prüfen. Reale SMTP-, KeyHelp-, BLE-/USB- und Funkabnahmen dürfen erst nach tatsächlichem Test als bestanden bezeichnet werden.

**Docker ist für Installation und Livebetrieb nicht erforderlich.** Das Frontend, der
Go-Dienst und MariaDB werden gemäß der SSH-Anleitung nativ betrieben. Eine ältere,
optionale und vollständig getrennte Container-TLS-Testumgebung bleibt ausschließlich
für zusätzliche Entwicklungsprüfungen dokumentiert: [Compose-Testanleitung](deploy/compose/README.md).
Sie ist kein Bestandteil der Livekonfiguration.


## Isolierte Datenbanksicherung (Operator-CLI)

`backend/database_cli.go` ergänzt `-backup-db /absoluter/pfad.sql` für lokale MariaDB-Dumps und `-restore-db /absoluter/pfad.sql -confirm-test-restore` **ausschließlich** für separate Datenbanken mit Suffix `_test` bzw. `_restore`. Die Bedienung erfolgt außerhalb der Weboberfläche mit eigenen eingeschränkten Datenbankzugängen. Das Backup ist vertraulich und nur lokal abzulegen. Ein produktiver Restore ist ausdrücklich noch nicht freigegeben; ein SQL-Dump und Restore in eine separate MariaDB-Testdatenbank wurden in GitHub Actions erfolgreich geprüft.

## Ergänzungen im Adminbereich

Die Administrationsansicht zeigt jetzt ausschließlich nach vollständigem Login Betriebskennzahlen und eine auf die eigene Kennung begrenzte Sitzungsliste. `POST /api/admin/step-up/request` und `POST /api/admin/step-up/verify` verlangen für kritische Änderungen **erneut Passwort und frischen fünf Minuten gültigen E-Mail-Code**. Die Freigabe ist an die Sitzung gebunden und pro Aktion nur einmal nutzbar. Implementierte geschützte Aktionen sind das Beenden anderer Sitzungen und der Wechsel des eigenen Passworts (anschließend Abmeldung aller Sitzungen).

Ein funktionierendes SMTP-Konto ist für Anmeldung und Step-up zwingend. Die automatisierten Tests verwenden synthetische E-Mail-Zustellung statt einer echten Mailbox; die reale SMTP-Zustellung ist deshalb Teil der Zielsystemabnahme. Ein Restore der **produktiven** Datenbank über die GUI ist aus Sicherheitsgründen nicht freigegeben.

## Weiterentwicklung: PC-Node, Einladungen, XAMPP

Der lokale Companion initialisiert zuerst `APP_START` und dann `DEVICE_QUERY`. Simulierte Tests kontrollieren Abbruch, Portfreigabe und Wiederverbinden. [Realer PC-Test](docs/PC_NODE_ABNAHME.md).

Historisch ergänzte Migration 004 zeitlich begrenzte Administrator-Einladungen; spätere Rollen-, E-Mail- und Recovery-Funktionen wurden weiterbearbeitet. Die damals offene Liste beschreibt **nicht** den aktuellen HEAD.

Für Standardordner und vorhandenen XAMPP-Ordner mit Leerzeichen bestehen getrennte Build-/Paketkonfigurationen: [XAMPP-Hinweise](deploy/xampp/README.md). [Abgleich mit Mustervorlagen](docs/REFERENZVERGLEICH.md). Der produktive Pi-Testbot bleibt unangetastet; zentrale Dienste bleiben deaktiviert.


## Dokumentation

[Pflichtenheft](docs/Pflichtenheft.md) · [Verbindliche Arbeitsanweisungen](AGENTS.md) · [Master-Auftrag](docs/CODEX_MASTER_AUFTRAG.md) · [Umsetzungsfreigabe](docs/UMSETZUNGSFREIGABE.md) · [Originalauftrag](docs/QUELLPROJEKTE_ORIGINALAUFTRAG_2026-10-25.md) · [MariaDB](docs/DATENBANK_MARIADB_R1.md) · [Admin-Sicherheit](docs/SICHERHEIT_ADMIN_R1.md) · [KeyHelp](docs/DEPLOYMENT_KEYHELP.md) · [Rollenmatrix](docs/RBAC_ADMIN_R1.md) · [Mailbox-Recovery](docs/RECOVERY_MAILBOX.md) · [Backupverwaltung](docs/BACKUP_ADMIN_R1.md) · [Datenherkunft](docs/FUNKTIONEN_DATENHERKUNFT_R1.md).

## Lizenz

Der Analyzer steht unter [MIT](LICENSE). Drittanbieterrechte und historische Quellstände werden gesondert in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) dokumentiert. Keine pauschale Freigabe fremder GPL-/AGPL- oder ungeklärter Quellen.
