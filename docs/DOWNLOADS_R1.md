# MeshCore Hessen Analyzer R1 – Download und Installation

**Technischer Releasekandidat – externe Zielsystemabnahme weiterhin erforderlich.** Die GitHub-Funktion Code → Download ZIP liefert den **Quellcode**, nicht die fertigen XAMPP-Dateien. Die gebauten Dateien im dist-Ordner sind bewusst nicht im Quellcode eingecheckt.

## Aktuelle geprüfte Vorabpakete – 31.12.2026

**Aktuelle geprüfte Vorabpakete (31.12.2026):** Quellcommit `03373a72f3fab774b479a6b576cddd3080ff8683`. [Paketworkflow 52950846196](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52950846196) erfolgreich: Linux- und Windows-Backend, KeyHelp-Frontend sowie beide XAMPP-Varianten; alle fünf ZIP-Dateien einschließlich SHA-256-Prüfung. [Installationspakete herunterladen](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52950846196/artifacts/18322724537) (befristetes GitHub-Artefakt, verfügbar bis 14.01.2027, 11:55 Uhr MEZ). Kein produktiv freigegebenes Gateway und keine externe Abnahme.

## Historischer Integrations-Pre-Release (24.11.2026)

Der neueste vollständig integrierte Quellstand wird auf dem Entwicklungsbranch
über einen eigenen Release-Gate gebaut. **Nur wenn der vollständige GitHub-Lauf
erfolgreich ist und die fünf Assets unter dem Tag verfügbar sind**, ist
[der neue Integrationskandidat `r1-rc-20261124-vollintegration`](https://github.com/theonix77/meshcore-hessen_analizer/releases/tag/r1-rc-20261124-vollintegration)
die bevorzugte Downloadquelle. Die Herkunft jedes Archivs steht in
`BITTE-LESEN.txt`; `SHA256SUMS.txt` enthält die tatsächlich geprüften Hashes.
Vor erfolgreichem Release-Gate auf **keinen Fall** einen Download oder eine
vollständige externe Abnahme behaupten. Ältere Tags bleiben erhalten.

## Historische Pakete von GitHub laden

1. [GitHub-Pre-Release `r1-rc-20261027-r1-audit`](https://github.com/theonix77/meshcore-hessen_analizer/releases/tag/r1-rc-20261027-r1-audit) öffnen. Der ältere Kandidat `r1-rc-20261026-bdf33f9` bleibt unverändert und dient nur der historischen Nachvollziehbarkeit.
2. Unter **Assets** das zur Plattform passende Frontend- und gegebenenfalls Backend-ZIP sowie `SHA256SUMS.txt` und `BITTE-LESEN.txt` herunterladen.
3. Die SHA-256-Prüfsumme vor dem Entpacken kontrollieren.
4. Genau die passende XAMPP- oder KeyHelp-Variante installieren; die Varianten nicht miteinander vermischen.

Der historische Pre-Release vom 27.10.2026 zeigt auf Paketquellstand `17904bc53ab6654e48bae26a47c38595b19416ea` und enthält ausschließlich daraus neu gebaute Pakete. Der ältere Satz stammt aus `bdf33f9d54b8351b623980f74634cb0da38c3963`; seine fünf ZIPs wurden am 27.10.2026 unabhängig gegen Manifest und GitHub-Digests bestätigt. Der neue Stand in Draft-PR #7 besteht die GitHub-CI vollständig (Lauf #41429276799 vom 02.11.2026); die historischen Releasepakete gehören weiterhin zu ihrem jeweiligen älteren Quellcommit. Ein neuer PR-#7-Paketbau wird separat geprüft, bevor daraus ein Release werden kann. Das ersetzt keine reale USB-/BLE-, Funk-, SMTP- oder Hostingabnahme.

## Eine Anwendung – zielabhängige Installationsvarianten

**Es wird nur ein MeshCore Hessen Analyzer installiert und unter genau einer Webadresse geöffnet.** Die folgenden Archive sind **alternative Builds derselben Anwendung**, keine getrennten Websites oder Funktionspakete.

- **XAMPP:** Genau **eine** der beiden Frontend-Ordner-Varianten auswählen, passend zum vorhandenen tatsächlichen Ordner. Niemals beide XAMPP-Archive parallel installieren, um unterschiedliche Analyzer-Funktionen zu erhalten.
- **KeyHelp:** Statt eines XAMPP-Frontends das KeyHelp-Frontend für den Stamm einer eigenen HTTPS-Subdomain verwenden.
- **Go-Backend:** Nur bei benötigter Backend-/Adminfunktion zusätzlich **ein** zur Serverplattform passendes Go-Binary außerhalb des Webroots einsetzen. Das Backend ist ein technischer Dienst derselben Anwendung, keine zweite Website.
- **MariaDB/MySQL:** Eigene Datenbank für die Backend-/Adminfunktionen; niemals die KeyHelp-interne Datenbank oder einen öffentlichen Webroot dafür benutzen.

Die Zahl der erzeugten ZIP-Varianten ist weder eine Produktanforderung noch eine Zahl gleichzeitig benötigter Installationen. Der veröffentlichte Satz enthält fünf geprüfte Archive desselben Quellstands. Für den korrigierten Kandidaten ist der Go-Race-Test unter Windows mit GCC 15.2.0 und CGO tatsächlich bestanden; das Release-Gate verweigert Backendpakete, wenn GCC oder der Race-Test fehlt.

## Paketübersicht

| Paket | Installation |
| --- | --- |
| MeshCore-Analyzer-XAMPP-Standard.zip | Nach C:\xampp\htdocs entpacken: Ordner meshcore-analyzer mit index.html und assets. Adresse http://localhost/meshcore-analyzer/ |
| MeshCore-Analyzer-XAMPP-Bestehender-Ordner.zip | Nach C:\xampp\htdocs entpacken: Ordner MeshCore Hessen Analizer mit index.html und assets. Adresse http://localhost/MeshCore%20Hessen%20Analizer/ |
| MeshCore-Analyzer-KeyHelp-Frontend.zip | Nur den Archivinhalt (index.html und assets) in den Webroot einer eigenen Analyzer-Subdomain entpacken |
| MeshCore-Analyzer-Backend-Linux-amd64.zip | Eigenständiger Go-Dienst, ausschließlich außerhalb des Webroots verwenden |
| MeshCore-Analyzer-Backend-Windows-amd64.zip | Eigenständiger Go-Dienst, ausschließlich außerhalb von htdocs verwenden |
| SHA256SUMS.txt | Hashwerte der erzeugten ZIPs |
| BITTE-LESEN.txt | Herkunftscommit, Zuordnung und Einschränkungen |

**XAMPP:** Beide Frontend-ZIPs enthalten `htaccess.fullmode.example` und `XAMPP-HINWEISE.txt` im jeweiligen Analyzer-Verzeichnis. Die Proxyvorlage ist **absichtlich inaktiv**. Für Backend/API/WebSocket und Administration muss der Betreiber nach Prüfung der Apache-Module und `AllowOverride FileInfo` diese Datei **nur innerhalb des betreffenden Analyzer-Ordners** als `.htaccess` aktivieren und den Go-Dienst mit `-origin http://localhost` außerhalb von `htdocs` starten. Niemals in `htdocs` global aktivieren. Es sind bewusst zwei verschiedene Frontend-Builds, weil die Asset-Pfade fest auf den jeweiligen Apache-Unterordner zeigen. Unter einer LAN-IP per HTTP stehen Web Serial/Bluetooth nicht zuverlässig zur Verfügung; für den lokalen Node localhost beziehungsweise HTTPS verwenden.

**Backend:** Für Admin/REST/WebSocket sind zusätzlich Go-Prozess, eigene MariaDB/MySQL-Datenbank, private Umgebungsvariablen, SMTP für E-Mail-OTP und die passende Proxykonfiguration nötig. Apache oder eine ZIP-Datei ersetzen den Go-Dienst nicht. Kein Backend in den öffentlich erreichbaren Webroot legen.

**KeyHelp:** Das Frontend ist für den Stamm einer eigenständigen Subdomain gebaut. Noch keine Produktivänderungen! Die KeyHelp-Betriebsanleitung ist unter deploy/keyhelp/README.md dokumentiert; Rechte, HTTPS, Reverse Proxy und das Go-Backend müssen getrennt abgenommen werden.

## Alternativ auf Windows selbst Vorabpakete bauen

Voraussetzung: vollständiger GitHub-Quellstand, **Node.js 24 mit npm**, die projektgebundenen npm-Abhängigkeiten sowie das passende **Playwright-Chromium**. Der lokale Paketbauer führt vor dem Archivieren jetzt die vorhandene Vitest- und Playwright-Browsertestmatrix aus. Für Backendpakete werden außerdem Go 1.26.12, die originalen Go-Tests und `go vet` vorausgesetzt; erforderliche MariaDB-Testbedingungen müssen erfüllt sein. Bei einem fehlgeschlagenen Test wird kein neuer Archivsatz veröffentlicht.

Den Testbrowser nach `npm ci` einmalig mit `npx playwright install chromium` installieren (offizielle Dokumentation: https://playwright.dev/docs/browsers).

Im Stammordner des Projekts in PowerShell ausführen:

    powershell -ExecutionPolicy Bypass -File .\deploy\downloads\build-packages.ps1 -FrontendOnly

Bei einem Git-Checkout muss der Arbeitsbaum sauber sein; eine angegebene `-SourceCommit` muss mit dem tatsächlichen HEAD übereinstimmen. Bei einer ZIP ohne `.git` ist die vollständige 40-stellige Commit-ID im entpackten Ordnernamen oder ausdrücklich als `-SourceCommit <SHA>` erforderlich. Ohne nachverfolgbare Herkunft verweigert das Skript den Paketbau; bei reinen ZIPs ist die SHA-Angabe durch den Betreiber anhand von GitHub zu bestätigen.

Der Befehl erstellt nach erfolgreichem npm-Installations- und Frontend-Build die drei Frontend-ZIPs im neuen Ordner release-assets. Für Backendpakete zusätzlich Go 1.26.12 installieren und den Schalter -FrontendOnly weglassen.

Die Paketnamen bezeichnen **nicht** automatisch eine bestandene Qualitäts-, Sicherheits- oder Hardwareabnahme. Der vorhandene GitHub-Eintrag ist deshalb ausdrücklich ein **Pre-Release**. PR #4 wurde nach ausdrücklicher Freigabe in `main` gemergt; reale Hardware-, SMTP- und Hostingprüfungen bleiben getrennt nachzuweisen.


## Unabhaengiger vollstaendiger lokaler R1-Build (Windows und Linux)

**Ausgangspunkt:** Vollstaendiger sauberer Git-Checkout des **konkreten Release-Tags bzw. des angezeigten 40-stelligen Commit-SHA**; niemals ein ungeprueftes Quellcode-ZIP mit erfundener Commit-Kennung versehen. Installiere Node.js **24**, Go **1.26.12**, PowerShell 7 (`pwsh` auf Linux), Chromium fuer Playwright und eine **isolierte MariaDB-Testinstanz** mit eigener Datenbank `analyzer_test` und einem eigens dafuer berechtigten Benutzer. Niemals die produktive KeyHelp-Datenbank verwenden. Docker ist weder fuer den Paketbau noch fuer den Livebetrieb erforderlich; die Compose-TLS-Integration ist lediglich ein separater optionaler Entwicklungstest.

**Windows 11 / PowerShell**, im Wurzelverzeichnis des sauberen Checkouts:

```powershell
node --version
go version
npm ci
npx playwright install chromium
$env:DB_HOST = '127.0.0.1'
$env:DB_NAME = 'analyzer_test'
$env:DB_USER = '<TESTDATENBANK_BENUTZER>'
$env:DB_PASSWORD = '<TESTDATENBANK_PASSWORT>'
$env:DB_TLS_MODE = 'disabled'
powershell -ExecutionPolicy Bypass -File .\deploy\downloads\build-packages.ps1
```

Die Platzhalter werden durch **eigene** Testzugangsdaten ersetzt; keine Geheimnisse in Git, Logs oder Tickets speichern. Zusätzlich muss `gcc` für CGO im `PATH` liegen. Der Paketbauer verlangt vor dem Archivieren `npm ci`, alle Vitest-Tests, 118 vorhandene Desktop-/Mobil-Playwright-Prüfungen, `npm audit --audit-level=high`, Vite/TypeScript-Build sowie bei den Backendvarianten Go 1.26.12, `go mod verify`, `go test -count=1 ./...`, `go vet ./...` und separat `go test -race -count=1 ./...`. `DB_NAME` muss auf `_test` enden und der Host Loopback sein. Jeder Befehl und Exitcode wird ausgegeben; ein fehlerhafter oder nicht ausführbarer Pflichtlauf erzeugt keinen neuen vollständigen Paketsatz.

**Isoliertes Linux mit PowerShell 7**, im gleichen Checkout nach Installation der Toolchains und des Playwright-Browsers:

```bash
npm ci
npx playwright install chromium
export DB_HOST=127.0.0.1 DB_NAME=analyzer_test DB_USER='<TESTDATENBANK_BENUTZER>'
export DB_PASSWORD='<TESTDATENBANK_PASSWORT>' DB_TLS_MODE=disabled
bash deploy/downloads/build-local-linux.sh
```

`build-local-linux.sh` verweigert falsche Node-/Go-Version, unsauberen oder falschen Git-Branch, fehlende Testdatenbank-Einstellungen und ruft **denselben vorhandenen Paketbauer** auf. Anschliessend prueft es `SHA256SUMS.txt` mit `sha256sum -c`. Auf beiden Systemen ist jede generierte ZIP ein alternatives Installationsziel desselben Analyzers, keine zweite Anwendung.

**Nachweise statt Behauptungen:** Der Korrekturstand wurde mit Frontendtests, Browsertests, Produktionsbuilds, npm-Audit, wiederholten nativen MariaDB-Go-Tests, Go-Vet, echtem Go-Race-Detector, beiden Backendbuilds, realem Dump/Restore, Archiven und SHA-256-Pruefsummen lokal geprüft. Browser-Hardware-, echte Funk-/SMTP-, nativer Linuxstart und KeyHelp-Zielsystemabnahme bleiben offen und werden nicht als erfolgreich dargestellt.
