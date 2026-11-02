# MeshCore Hessen Analyzer – technischer R1-Releasekandidat

> **Neue verbindliche Betreiberentscheidung 27.10.2026:** [Schutz- und Integrationsvorgaben](docs/VERBINDLICHE_BETREIBERVORGABEN_2026-10-27.md). Die frühere „nur SSH/keine Aktivierung“-Regel gilt für MQTT-/Observer-**Adminverwaltung** nicht mehr. Im Entwicklungsstand sind Konfiguration und bewusste Freischaltung ausschließlich nach Passwort, E-Mail-OTP und einmaligem Step-up vorgesehen. Die veröffentlichten historischen R1-Downloads enthalten diese Funktionen noch nicht; der aktuelle Integrationsstand liegt in [Draft-PR #7](https://github.com/theonix77/meshcore-hessen_analizer/pull/7). Produktive Dienste bleiben bis zur bewussten Betreiberaktivierung ausgeschaltet.


> **Open-Source-Funktionsintegration 4.1–4.6 im Entwicklungsbranch umgesetzt:** [Vollständige Funktions-/Integrationsmatrix vom 29.10.2026](docs/VERBINDLICHE_INTEGRATIONSMATRIX_2026-10-29.md). Sie erfasst CoreScope, liteScope, Beacon, Mesh Health Check, die offiziellen MeshCore-SDKs und HopRadar. Der PR-#7-Datenweg umfasst Migrationen 008 bis 017, signaturgeprüfte ADVERT-Metadaten, Node-/RF-/Pfadstatistik, geschützte Netzkarte, Mehrbroker-MQTT, Empfangsdrilldown, Health-Check-Korrelation und lokale Hop-/Trace-Berichte. Private Entschlüsselung, nicht lizenzierter Fremdcode, erfundene Funkstrecken und Pi-/Produktivzugriff bleiben ausgeschlossen. Der aktuelle PR-#7-Stand hat die automatisierte GitHub-CI (362 Frontend-Unit-Tests, 116 Playwright-Tests, Go-Race-Tests und Compose-/MariaDB-TLS-Test) auf Commit `41e83f23251d162f0c1da91e331eaab7dac7c19e` bestanden; reale BLE-/USB-/Funk-, SMTP- und Hostingabnahme bleibt offen. `main` und Produktivsysteme bleiben unverändert.

**Installationsdownloads für XAMPP und KeyHelp:** [korrigierter GitHub-Pre-Release `r1-rc-20261027-r1-audit`](https://github.com/theonix77/meshcore-hessen_analizer/releases/tag/r1-rc-20261027-r1-audit) · [Download- und Installationsanleitung](docs/DOWNLOADS_R1.md). Der vorherige Pre-Release `r1-rc-20261026-bdf33f9` bleibt unverändert als historischer technischer Kandidat erhalten. Die GitHub-Quellcode-ZIP ist keine fertige XAMPP-Webseite.


**Ein Analyzer unter einer Webadresse:** Dashboard, lokale Companion-Verbindung, Hop-/Trace-Test, Paketmonitor, Routing/Scopes, Karte, Historie, Hilfe und geschützte Administration gehören zur selben React-Webanwendung. Die XAMPP- und KeyHelp-Archive sind alternative Installationsziele derselben Oberfläche und niemals parallel benötigte Analyzer-Websites. Der separate Go-Prozess und MariaDB sind technische Bestandteile des Backendbetriebs, kein zweites Produkt.

## Oberfläche in Bildern

Die folgenden unveränderten Full-Page-Aufnahmen stammen aus der automatisierten Chromium-Testumgebung. Sie enthalten keine echten Nutzer-, Funk- oder Zugangsdaten. Gefüllte Ansichten sind ausdrücklich synthetische Test-Fixtures. Ein Klick öffnet das jeweilige Bild in voller Auflösung.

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

Die Anwendung verbindet den lokalen MeshCore-Hop-Tester (Browser/BLE/USB über den eigenen Node) mit der vorgesehenen zentralen Netzwerkanalyse. Für Server- und Admin-Funktionen ist ein eigenständiges Go-/REST-/WebSocket-/MariaDB-Backend vorhanden; die persönlichen Browserfunktionen können ohne Backend arbeiten. MQTT/Observer sind nach Neuinstallation deaktiviert und öffentlich unsichtbar. Ein Administrator kann den TLS-geschützten Subscriber erst nach vollständiger Anmeldung und zusätzlichem Step-up bewusst konfigurieren und aktivieren.

## Originalauftrag und Fremdcode-Wiederverwendung (Korrektur 25.10.2026)

Der ursprüngliche Auftrag verlangt einen einzigen Analyzer, dessen vorhandene Open-Source-Bausteine **vor eigener Neuprogrammierung verglichen** werden. [CoreScope](https://github.com/Kpa-clawbot/CoreScope) ist die zunächst vorgeschlagene Pilotbasis, [liteScope](https://github.com/RikoDEV/litescope) die alternative Go-/React-Basis, [MeshCore Beacon](https://github.com/MeshCore-Beacon/beacon-server) und [Mesh Health Check](https://github.com/yellowcooln/meshcore-health-check) weitere Kandidaten für zentrale Ingest-/Empfangsdiagnose. [HopRadar](https://hopradar.net/) ist das **Funktionsvorbild** für den voll integrierten lokalen Hop-/Trace-/RX-Tester, aber keine als frei kopierbar bestätigte Quellcodebasis. Die offiziellen MeshCore-Bibliotheken `meshcore.js` und `meshcore_py` bleiben Protokollreferenzen.

**Verbindliche Entscheidung:** Keine erneute Eigenentwicklung einer schon vorhandenen Funktion, bevor tatsächlicher Analyzer-Bestand, Upstream-Code, Lizenz und Wiederverwendung dokumentiert wurden. Die R1-Codebasis verwendet die dokumentierten kompatiblen Übernahmen und vorhandenen Analyzer-Module; weitere Upstream-Übernahmen erfordern weiterhin eine konkrete Funktions- und Lizenzprüfung. CoreScope (GPL), liteScope (MIT laut README) und Beacon (AGPL) dürfen nicht ungeprüft zusammenkopiert werden. Die bestehende Gelände-/Reichweiten-/Funkstreckenplanung auf meshcore-hessen.de wird **nicht** dupliziert. MQTT/Observer sind initial aus und öffentlich unsichtbar; ihre Konfiguration und Freischaltung erfolgt ausschließlich im 2FA- und Step-up-geschützten Adminbereich. Eine gespeicherte Einstellung allein gilt nicht als laufender Dienst; Raspberry Pi und Hessen-TestBot bleiben unangetastet.

### MQTT und Observer im Adminbereich

Nach Anmeldung mit Passwort und E-Mail-Einmalcode erscheint für Administratoren der Bereich **MQTT & Observer**. Vor dem Speichern ist eine erneute Bestätigung mit Passwort und E-Mail-Code erforderlich. Zulässig sind bis zu vier TLS-geschützte Brokeradressen (`mqtts://`), ein TLS-CA-Zertifikat, Client-ID, eine kommagetrennte Observer-Allowlist, Topic-Filter sowie 1 bis 365 Tage Aufbewahrung. Jeder Broker erhält eine getrennte Client-ID und pseudonyme Quellenkennung. Benutzername und Passwort werden mit AES-256-GCM verschlüsselt in MariaDB abgelegt und nie an den Browser zurückgegeben. Der Masterkey `ANALYZER_CONFIG_KEY` ist ein Base64-kodierter zufälliger 32-Byte-Wert und muss außerhalb des Webroots und des Repositories gesichert werden. Ohne diesen Key lassen sich neue Zugangsdaten nicht speichern oder verwenden.

Die öffentliche Oberfläche zeigt weder Konfiguration noch Aktivierung oder Zugangsdaten. Jede Änderung wird als `integration_config_changed` auditiert. Die erstmalige Einstellung ist deaktiviert; eine Aktivierung ist nur bewusst durch einen Administrator möglich.

**Maßgebliche Übersicht:** [Originalauftrag, Quellprojekte, Lizenz- und Integrationsmatrix](docs/QUELLPROJEKTE_ORIGINALAUFTRAG_2026-10-25.md) · [vollständiger neuer Quellprojektabgleich vom 28.10.2026](docs/QUELLPROJEKTE_VOLLABGLEICH_2026-10-28.md). Der neue Abgleich benennt ausdrücklich die noch fehlenden Zentralanalysefunktionen; grüne Tests einzelner Stände werden nicht länger als Vollständigkeitsnachweis verwendet.

**Tatsächliche Open-Source-Funktionsintegrationen im Draft-Entwicklungsbranch:** CoreScope-Funktionsumfang für Ingest, Node-/Pfad-/RF-Analyse und Karte wurde lizenzkompatibel im bestehenden Stack umgesetzt; [liteScope Hash-Matrix (MIT)](docs/OPEN_SOURCE_LITESCOPE_HASH_MATRIX_R1.md), RF-Statistik, Paketdrilldown und Observerprofile sind eingebunden; Beacon-Funktionen liefern Mehrbroker-Ingest, QoS-Redelivery-Behandlung, Persistenz, WebSocket und Datenherkunft; Mesh Health Check verbindet freiwillige lokale Trace-Tags mit Observerempfang, Pfadkorrelation und Mehrtestgrafik; offizielle MIT-Module aus `meshcore.js`/`meshcore_py` liefern Paketpfad, ADVERT, BLE-/USB-/Trace- und Ereigniscodes; HopRadar bleibt rechtmäßig als Funktionsreferenz für den lokalen Hop-Test, Vergleich und Export umgesetzt. [Herkunft, Änderungen, Lizenz und Abnahmegrenzen](docs/OPEN_SOURCE_WEITERE_INTEGRATIONEN_2026-10-27.md).

## Aktueller Integrations- und Abnahmestand (27.10.2026)

PR [#4](https://github.com/theonix77/meshcore-hessen_analizer/pull/4) ist gemergt; Ausgangs-`main` der Abschlussprüfung war `8a4fb6a696a5282ed41a100178b011e636416b73`. Der alte Paketquellstand `bdf33f9d54b8351b623980f74634cb0da38c3963` wurde unabhängig heruntergeladen: alle fünf ZIP-Hashes stimmen mit `SHA256SUMS.txt` und den GitHub-Digests überein, die Archive sind strukturell sicher und die Windows-Binärdatei startet. Der damalige genaue Buildbefehl ist jedoch nicht beweisbar, weil das unveränderte Skript ohne Race-Toolchain nicht bis zu den Backendpaketen gelangen konnte.

Der korrigierte Paketbauer protokolliert jeden Gate-Befehl und Exitcode, verlangt Node 24, Go 1.26.9, eine lokale `*_test`-MariaDB sowie GCC/CGO und führt normale Go-Tests **und** `go test -race` getrennt aus. Der finale Paketquellstand `17904bc53ab6654e48bae26a47c38595b19416ea` bestand 210 Vitest-Tests, 68 serielle Playwright-Prüfungen für Desktop/Mobil, alle Vite-/TypeScript-Zielbuilds, `npm audit` ohne Befund, `go mod verify`, die vollständige Go-Suite gegen MariaDB 10.4.32, `go vet`, Windows-/Linux-Crossbuild und den Race Detector. Ein echter Offline-Dump mit Manifest und Restore in eine zweite eingeschränkte Testdatenbank wurde ebenfalls erfolgreich ausgeführt. [Aktuelle Tests](docs/TESTS.md) · [Abnahme](docs/ABNAHME_R1.md).

## Tatsächlicher Code in diesem Branch

- **Helles Design ist Standard**, mit persistentem manuellem Dunkelmodus. Das vorhandene MeshCore-Hessen-Logo wird nicht nachgezeichnet.
- Browserlokale Node-/Trace-Funktionen stammen aus `codex/release-r1`; diagnostische Meldungen für gescheitertes Öffnen von USB-Ports wurden ergänzt. Reale Funkhardwaretests stehen weiterhin aus.
- Paketmonitor mit Pause/Fortsetzen, Detailansicht und explizitem lokalem CSV-/JSON-Export; keine automatische Übertragung von privaten Funkdaten.
- **Neu im Draft-PR #7:** Offizieller Companion-Empfang für Kanal-Datagramme (`0x1B`) über das bestehende BLE-/USB-Ereignissystem, inklusive Kanalindex, Datentyp, Datenlänge, SNR, begrenzter Pfadbeschreibung, Monitorfilter und datensparsamem JSON-/CSV-Export/Import. Kanalnutzdaten und Schlüssel werden weder dekodiert noch gespeichert. Wartende Kontakt-/Kanalnachrichten können nur per ausdrücklichem Einzelklick abgerufen werden; der Monitor übernimmt ausschließlich inhaltsfreie Metadaten und verwirft Text sowie Kontaktpräfix. Kein automatisches Leeren der Warteschlange. Zusätzlich kann ein Direkttext an genau einen vollständig geladenen lokalen Kontakt nur nach Zielwahl und gesonderter Bestätigung einmalig an den Companion übergeben werden; gemeinsames 15-Sekunden-Limit, keine Textpersistenz und kein behaupteter Zustellnachweis. Eine ausdrücklich bestätigte Statusanfrage an einen lokalen Repeater-/Room-Kontakt zeigt belegte Geräte- und RF-Zähler als browserlokale Momentaufnahme und bietet bewussten JSON-/CSV-Export; sie ist kein Online- oder Zustellnachweis. Ebenso kann Kontakttelemetrie einzeln bestätigt angefragt, anhand des Kennungspräfixes zugeordnet, im offiziell unterstützten Cayenne-LPP-Teilumfang lokal dekodiert und bewusst exportiert werden; Rohpayload wird nicht gespeichert und GPS ist kein bestätigter aktueller Standort. Der lokale RX-Pfadradar bietet wählbare Zeitfenster und einen formelinjektionsgeschützten Export der sichtbaren Hashgruppen, ohne daraus Sender oder Funkstrecken abzuleiten. Reale Geräteabnahme noch offen.
- Go-Datenbankadapter für **MariaDB/MySQL** mit versioniertem SQL-Schema; SQLite ist kein Standard mehr.
- Umfangreiche **Admin-Implementierung**: Bootstrap, Passwort/OTP, Sessions, CSRF, Rollen/Step-up, Audit, Konten- und Backupfunktionen. Implementierung ist nicht gleich vollständige Sicherheits- und Datenbankabnahme.
- Raspberry Pi und Hessen-TestBot bleiben unangetastet. MQTT/Observer starten standardmäßig nicht; der getrennte Serveradapter ist ausschließlich nach geschützter Admin-Aktivierung nutzbar.

## Aktuelle Einschränkungen

Der Adminbereich einschließlich Passwort plus synthetisch zugestelltem E-Mail-Einmalcode, Rollen, Step-up, Sessions, Rate-Limits und Backup/Restore ist in der isolierten Entwicklungsumgebung automatisiert geprüft. Offen bleiben echte SMTP-Zustellung, reale USB-/BLE-/Funkhardware sowie Installation und Sicherheitsabnahme auf dem produktiven KeyHelp-Zielsystem. Diese externen Prüfungen sind keine Freigabe zur Änderung des Servers oder Raspberry Pi.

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
go mod verify
go test ./...
go run . -listen 127.0.0.1:8081 -origin http://localhost:5173
```

XAMPP-Unterordner-Build: `npm run build -- --mode xampp`. Nur `dist/` ins Webroot, niemals Secrets, Datenbank oder Quellcode. Für die Node-Geräteverbindung im Browser HTTPS oder geeignetes localhost verwenden.

## Einmalige Serverinstallation; laufende Verwaltung in der Admin-GUI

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

In KeyHelp eine separate Datenbank und einen separaten Benutzer nur für den Analyzer anlegen. Niemals MariaDB-Root, die KeyHelp-Systemdatenbank oder die Zugangsdaten anderer Webseiten verwenden. Der Benutzer benötigt im Analyzer-Schema ausschließlich `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `CREATE`, `ALTER`, `INDEX` und `REFERENCES`. `DROP`, `GRANT OPTION` und globale Rechte sind nicht vorgesehen. Migrationen 001–017 werden beim ersten Backendstart ausgeführt.

Bei einer Datenbank auf einem anderen Host ist verifiziertes TLS Pflicht. Das private CA-Zertifikat wird außerhalb des Webroots abgelegt; `DB_HOST` muss exakt zum DNS-Namen im Datenbankzertifikat passen. Nur bei MariaDB auf demselben Loopback-Host darf ausdrücklich `DB_TLS_MODE=disabled` verwendet werden. Beim Backendstart werden die versionierten Migrationen 001 bis 017 automatisch in Reihenfolge angewendet.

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
# Genau 32 zufällige Byte, Base64-kodiert; schützt MQTT-Zugangsdaten in MariaDB.
ANALYZER_CONFIG_KEY=BASE64_KODIERTER_32_BYTE_SCHLUESSEL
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
```

Zufallswerte lokal auf dem Server erzeugen, beispielsweise `openssl rand -hex 32` für `ADMIN_OTP_SECRET`. Die Environment-Datei anschließend prüfen, ohne ihren Inhalt in Logs auszugeben:

```sh
sudo chown root:meshcore-analyzer /etc/meshcore-analyzer/environment
sudo chmod 0640 /etc/meshcore-analyzer/environment
sudo test "$(stat -c %a /etc/meshcore-analyzer/environment)" = 640
```

`SMTP_TLS_MODE=starttls` erzwingt STARTTLS; `implicit` verwendet TLS ab Verbindungsbeginn. Ohne funktionierendes SMTP wird keine vollständige Admin-Sitzung ausgestellt. Brokeradresse, Client-/Observer-Kennung und Topic-Filter werden in der geschützten Admin-GUI bearbeitet. TLS-CA und Zugangsdaten werden nach dem Speichern nicht zurückgegeben. Aktivierung und jede Änderung verlangen eine frische Passwort-plus-E-Mail-Code-Bestätigung; öffentlich existiert weder Anzeige noch Schalter.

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

## Anforderungen und Dokumentation

Verbindlich sind [AGENTS.md](AGENTS.md), [Pflichtenheft](docs/Pflichtenheft.md), [Originalauftrag und Quellprojektvergleich](docs/QUELLPROJEKTE_ORIGINALAUFTRAG_2026-10-25.md), [MariaDB-Entscheidung](docs/DATENBANK_MARIADB_R1.md), [Sicherheitsfreigabe](docs/SICHERHEIT_ADMIN_R1.md), [KeyHelp-Hosting](docs/DEPLOYMENT_KEYHELP.md). Die neuen Anforderungen haben Vorrang vor älteren Aussagen in anderen Dateien.

Primärquellen: [MeshCore Companion-Protokoll](https://docs.meshcore.io/companion_protocol/), [offizielles meshcore.js](https://github.com/meshcore-dev/meshcore.js), [Go MySQL Driver](https://github.com/go-sql-driver/mysql) und [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).

## Isolierte Datenbanksicherung (Operator-CLI)

`backend/database_cli.go` ergänzt `-backup-db /absoluter/pfad.sql` für lokale MariaDB-Dumps und `-restore-db /absoluter/pfad.sql -confirm-test-restore` **ausschließlich** für separate Datenbanken mit Suffix `_test` bzw. `_restore`. Die Bedienung erfolgt außerhalb der Weboberfläche mit eigenen eingeschränkten Datenbankzugängen. Das Backup ist vertraulich und nur lokal abzulegen. Ein produktiver Restore ist ausdrücklich noch nicht freigegeben; ein SQL-Dump und Restore in eine separate MariaDB-Testdatenbank wurden in GitHub Actions erfolgreich geprüft.

## Ergänzungen im Adminbereich

Die Administrationsansicht zeigt jetzt ausschließlich nach vollständigem Login Betriebskennzahlen und eine auf die eigene Kennung begrenzte Sitzungsliste. `POST /api/admin/step-up/request` und `POST /api/admin/step-up/verify` verlangen für kritische Änderungen **erneut Passwort und frischen fünf Minuten gültigen E-Mail-Code**. Die Freigabe ist an die Sitzung gebunden und pro Aktion nur einmal nutzbar. Implementierte geschützte Aktionen sind das Beenden anderer Sitzungen und der Wechsel des eigenen Passworts (anschließend Abmeldung aller Sitzungen).

Ein funktionierendes SMTP-Konto ist für Anmeldung und Step-up zwingend. Die automatisierten Tests verwenden synthetische E-Mail-Zustellung statt einer echten Mailbox; die reale SMTP-Zustellung ist deshalb Teil der Zielsystemabnahme. Ein Restore der **produktiven** Datenbank über die GUI ist aus Sicherheitsgründen nicht freigegeben.

## Weiterentwicklung: PC-Node, Einladungen, XAMPP

Der lokale Companion initialisiert zuerst `APP_START` und dann `DEVICE_QUERY`. Simulierte Tests kontrollieren Abbruch, Portfreigabe und Wiederverbinden. [Realer PC-Test](docs/PC_NODE_ABNAHME.md).

Historisch ergänzte Migration 004 zeitlich begrenzte Administrator-Einladungen; spätere Rollen-, E-Mail- und Recovery-Funktionen wurden weiterbearbeitet. Die damals offene Liste beschreibt **nicht** den aktuellen HEAD.

Für Standardordner und vorhandenen XAMPP-Ordner mit Leerzeichen bestehen getrennte Build-/Paketkonfigurationen: [XAMPP-Hinweise](deploy/xampp/README.md). [Abgleich mit Mustervorlagen](docs/REFERENZVERGLEICH.md). Pi-Testbot und Observer bleiben unangetastet.

## Historischer Entwicklungsstand vom 19.10.2026 (nicht aktueller HEAD)

**Neuer bestätigter CI-Stand:** [GitHub Actions 39305049786](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39305049786) – Commit `232e32b7`, beide Jobs erfolgreich. Enthält MariaDB-Migration 004, geschützte Administrator-Einladungen mit Einmalcode und selbst gewähltem Passwort sowie das Aktivieren/Deaktivieren vorhandener Admin-Konten mit Step-up und Session-Widerruf. Der gesonderte Windows-PC-Companion initialisiert jetzt vor DEVICE_QUERY mit APP_START; Simulations-Tests prüfen Portverlust und Wiederverbindung.

**XAMPP:** Für den Projektordner `MeshCore Hessen Analizer` überprüft der CI-Build die echten HTML-Asset-Referenzen mit Leerzeichen. Der Browser führt das URL-Encoding aus; es ist falsch, schon im generierten HTML zwingend `%20` zu erwarten.

**Damals offen:** reale USB-/Bluetooth-Prüfung mit dem **PC-Node**, SMTP, KeyHelp/XAMPP und Sicherheitsabnahme. Die historischen Hinweise auf fehlende Rechte-/Recovery-/E-Mail-/Backup-Funktionen sind aufgrund nachfolgender Codecommits nicht mehr als aktuelle Bestandsaussage zu verwenden. Der separate Pi-Node bleibt ausschließlich dem Hessen-Testbot zugeordnet und unverändert.

## Rollen, Einladungswiderruf und Betreiber-Recovery

Serverseitige Rollenmatrix mit Admin- und rein lesender Prüferrolle, kritische Rollenänderungen mit Einmal-Step-up, Audit/Session-Widerruf und Schutz des letzten Administrators: [Rollenmatrix](docs/RBAC_ADMIN_R1.md). Ausstehende Admin-Einladungen können nach erneuter Bestätigung widerrufen werden; ein widerrufener Code aktiviert kein Konto mehr. Bei Postfachverlust gibt es **keinen OTP-Bypass**; der Betreiber-Notfallweg ist in [Mailbox-Recovery](docs/RECOVERY_MAILBOX.md) beschrieben.

## Geschützte Backupverwaltung (Entwicklungsstand)

Private SQL-Backups können jetzt über die Administratoransicht mit Metadaten aufgelistet, anhand eines privaten Prüfsummen-Manifests nachgeprüft und nach erneuter Passwort-/E-Mail-Bestätigung heruntergeladen werden. Die sichere Betreiberablage muss **außerhalb des Apache-Webroots** liegen. SQL-Upload, Web-Restore und Wiederherstellung in produktive Datenbanken bleiben verboten. [Betriebs-/Sicherheitsdetails](docs/BACKUP_ADMIN_R1.md).

## Paketmonitor, Stationskarte und Metadaten-Herkunft (20.10.2026)

Neue [Filter, Herkunftsregeln und Export-Semantik](docs/FUNKTIONEN_DATENHERKUNFT_R1.md) für den lokal betriebenen Paketmonitor und die Stationskarte. Empfangsereignisse können kombiniert nach Zeit, Typ, Herkunft und Kennung gefiltert und sortiert werden. JSON/CSV enthalten nur die sichtbare Ansicht. Die Karte zeigt tatsächliche Kontaktquellen, Details und trennt geplante Routen von eindeutig zugeordneten lokalen Trace-Antworten. Alte JSON-Aufzeichnungen werden nach erneutem Import ausdrücklich als **nicht live verifiziert** behandelt. [CI 39426892084](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39426892084) bestätigt 64 Unit-Tests, 34 Browserprüfungen und erfolgreiche Go/MariaDB-Tests; die zusätzliche Routing-Herkunftszählung ist danach entstanden.
