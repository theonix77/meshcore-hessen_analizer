# MeshCore Hessen Analyzer R1 – Download und Installation

**Entwicklungsstand – keine produktive Freigabe.** Die GitHub-Funktion Code → Download ZIP liefert den **Quellcode**, nicht die fertigen XAMPP-Dateien. Die gebauten Dateien im dist-Ordner sind bewusst nicht im Quellcode eingecheckt.

## Fertige Pakete von GitHub laden

1. [Actions → R1-Vorabpakete zum Herunterladen](https://github.com/theonix77/meshcore-hessen_analizer/actions/workflows/build-packages.yml) öffnen.
2. Einen erfolgreich abgeschlossenen Workflowlauf auf dem Branch dev/modernisierung-mariadb-admin-20261019 auswählen.
3. Unter Artifacts die Datei MeshCore-Analyzer-R1-Vorabpakete herunterladen.
4. Das heruntergeladene Sammelarchiv entpacken und das passende ZIP für XAMPP oder KeyHelp wählen.

**Wenn die GitHub-Actions-Jobs vor dem ersten Schritt scheitern, gibt es noch kein automatisch erzeugtes Downloadpaket.** Der Workflow hängt von funktionierenden GitHub-Runnern ab. Ein grüner Paketbuild ersetzt keine reale USB-/BLE-, Funk-, MariaDB-/TLS-, SMTP-, Browser- oder Hostingabnahme.

## Eine Anwendung – zielabhängige Installationsvarianten

**Es wird nur ein MeshCore Hessen Analyzer installiert und unter genau einer Webadresse geöffnet.** Die folgenden Archive sind **alternative Builds derselben Anwendung**, keine getrennten Websites oder Funktionspakete.

- **XAMPP:** Genau **eine** der beiden Frontend-Ordner-Varianten auswählen, passend zum vorhandenen tatsächlichen Ordner. Niemals beide XAMPP-Archive parallel installieren, um unterschiedliche Analyzer-Funktionen zu erhalten.
- **KeyHelp:** Statt eines XAMPP-Frontends das KeyHelp-Frontend für den Stamm einer eigenen HTTPS-Subdomain verwenden.
- **Go-Backend:** Nur bei benötigter Backend-/Adminfunktion zusätzlich **ein** zur Serverplattform passendes Go-Binary außerhalb des Webroots einsetzen. Das Backend ist ein technischer Dienst derselben Anwendung, keine zweite Website.
- **MariaDB/MySQL:** Eigene Datenbank für die Backend-/Adminfunktionen; niemals die KeyHelp-interne Datenbank oder einen öffentlichen Webroot dafür benutzen.

Die Zahl der erzeugten ZIP-Varianten ist weder eine Produktanforderung noch eine Zahl gleichzeitig benötigter Installationen. Die Archive entstehen nur, wenn die vorgeschriebenen Tests und Builds erfolgreich sind. Aktuell ist kein vollständiger nativer Paketbau nachgewiesen.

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

Voraussetzung: vollständiger GitHub-Quellstand, **Node.js 24 mit npm**, die projektgebundenen npm-Abhängigkeiten sowie das passende **Playwright-Chromium**. Der lokale Paketbauer führt vor dem Archivieren jetzt die vorhandene Vitest- und Playwright-Browsertestmatrix aus. Für Backendpakete werden außerdem Go 1.26.9, die originalen Go-Tests und `go vet` vorausgesetzt; erforderliche MariaDB-Testbedingungen müssen erfüllt sein. Bei einem fehlgeschlagenen Test wird kein neuer Archivsatz veröffentlicht.

Den Testbrowser nach `npm ci` einmalig mit `npx playwright install chromium` installieren (offizielle Dokumentation: https://playwright.dev/docs/browsers).

Im Stammordner des Projekts in PowerShell ausführen:

    powershell -ExecutionPolicy Bypass -File .\deploy\downloads\build-packages.ps1 -FrontendOnly

Bei einem Git-Checkout muss der Arbeitsbaum sauber sein; eine angegebene `-SourceCommit` muss mit dem tatsächlichen HEAD übereinstimmen. Bei einer ZIP ohne `.git` ist die vollständige 40-stellige Commit-ID im entpackten Ordnernamen oder ausdrücklich als `-SourceCommit <SHA>` erforderlich. Ohne nachverfolgbare Herkunft verweigert das Skript den Paketbau; bei reinen ZIPs ist die SHA-Angabe durch den Betreiber anhand von GitHub zu bestätigen.

Der Befehl erstellt nach erfolgreichem npm-Installations- und Frontend-Build die drei Frontend-ZIPs im neuen Ordner release-assets. Für Backendpakete zusätzlich Go 1.26.9 installieren und den Schalter -FrontendOnly weglassen.

Die Paketnamen bezeichnen **nicht** automatisch eine bestandene Qualitäts-, Sicherheits- oder Hardwareabnahme. Ein offizielles GitHub Release erst nach Abschluss aller Pflichtprüfungen und ausdrücklicher Freigabe. Bis dahin bleibt PR #4 Draft und main unverändert.


## Unabhaengiger vollstaendiger lokaler R1-Build (Windows und Linux)

**Ausgangspunkt:** Vollstaendiger sauberer Git-Checkout des aktuellen Entwicklungsbranches; niemals ein ungeprueftes Quellcode-ZIP mit erfundener Commit-Kennung versehen. Installiere Node.js **24**, Go **1.26.9**, PowerShell 7 (`pwsh` auf Linux), Chromium fuer Playwright und eine **isolierte MariaDB-11.4-Testinstanz** mit eigener Datenbank `analyzer_test` und einem eigens dafuer berechtigten Benutzer. Niemals die produktive KeyHelp-Datenbank verwenden. Die Docker-Compose-TLS-Integration ist ein separater Originaltest (`bash deploy/compose/ci-tls-test.sh`) und wird durch diese Paketerstellung nicht als bestanden behauptet.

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

Die Platzhalter werden durch **eigene** Testzugangsdaten ersetzt; keine Geheimnisse in Git, Logs oder Tickets speichern. Der bestehende Paketbauer verlangt nun vor dem Archivieren `npm ci`, alle Vitest- und Playwright-Tests, `npm audit --audit-level=high`, Vite/TypeScript-Build sowie bei den Backendvarianten `go mod verify`, `go test -race ./...` und `go vet ./...`. Die Tests benötigen die im Repository vorgesehene Testdatenbank. Ein fehlerhafter Lauf erzeugt keinen **neuen** vollständigen Paketsatz.

**Isoliertes Linux mit PowerShell 7**, im gleichen Checkout nach Installation der Toolchains und des Playwright-Browsers:

```bash
npm ci
npx playwright install chromium
export DB_HOST=127.0.0.1 DB_NAME=analyzer_test DB_USER='<TESTDATENBANK_BENUTZER>'
export DB_PASSWORD='<TESTDATENBANK_PASSWORT>' DB_TLS_MODE=disabled
bash deploy/downloads/build-local-linux.sh
```

`build-local-linux.sh` verweigert falsche Node-/Go-Version, unsauberen oder falschen Git-Branch, fehlende Testdatenbank-Einstellungen und ruft **denselben vorhandenen Paketbauer** auf. Anschliessend prueft es `SHA256SUMS.txt` mit `sha256sum -c`. Auf beiden Systemen ist jede generierte ZIP ein alternatives Installationsziel desselben Analyzers, keine zweite Anwendung.

**Nachweise statt Behauptungen:** Die genannten Befehle sind reproduzierbare auszufuehrende Verfahren, **keine in dieser Entwicklungsumgebung erfolgreich nachgewiesenen Gesamtbuilds**. Ein echter Freigabenachweis benoetigt das unveraenderte Commit, die vollstaendigen Testlogs, die lokal erzeugten Archive, deren SHA256 und die gesonderten MariaDB-/Restore-, Browser-Hardware-, SMTP- und KeyHelp-Abnahmen. Ohne diese Nachweise keine R1-Produktivfreigabe.
