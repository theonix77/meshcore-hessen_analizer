# MeshCore Hessen Analyzer – vollständige lokale R1-Prüfung (ohne GitHub Actions)

**Stand 21.10.2026, Arbeitsanleitung – kein ausgeführter Abnahmenachweis.**
Diese Anleitung dient einem **isolierten Rechner mit berechtigtem Zugriff** auf das private Repository. Sie verwendet keinen Produktionsserver, keinen Raspberry Pi, keine reale Funkhardware und keine gemeinsam genutzte MariaDB. Ergebnisse und vollständige Protokolle getrennt dokumentieren.

## 1. Originalstand unverfälscht auschecken

Voraussetzungen: Git mit berechtigtem GitHub-Zugriff für das private Repo, Node.js **24**, Go **1.26.9**, Docker mit MariaDB-Image **11.4**, ein Chromium-Browser für Playwright sowie Internetzugang zu npm, Go-Modulservern und dem Go-Sicherheitswerkzeug. Für `go test -race` sind je nach Betriebssystem CGO und ein geeigneter C-Compiler nötig. Eine Linux-/WSL2-Testumgebung entsprechend dem GitHub-Workflow ist zu bevorzugen.

```sh
git clone --single-branch --branch dev/modernisierung-mariadb-admin-20261019 \
  https://github.com/theonix77/meshcore-hessen_analizer.git analyzer-r1-isolated
cd analyzer-r1-isolated
git status --short
git rev-parse HEAD
node --version
go version
```

**Wichtig:** Den exakt angezeigten HEAD zusammen mit den Testergebnissen notieren. Während der Prüfungen keine neuen Commits oder Branchwechsel; `git status --short` muss vor und nach der Prüfung erwartbar sauber sein (Ausnahme: explizite lokale Artefakte). Keine Zugriffs-Tokens als Kommandozeilenargumente übergeben oder in Logs speichern. Kein Mischstand verschiedener ZIPs oder Branches.

## Alternative, falls ausschließlich ein privates GitHub-ZIP verfügbar ist

Wenn ein authentifizierter Git-Checkout auf dem **eigenen Testrechner** ebenfalls scheitert, darf der berechtigte Eigentümer ein GitHub-Quellarchiv zum **exakten 40-stelligen Commit-SHA** herunterladen und als private Datei in der isolierten Testumgebung bereitstellen. GitHub **Branch-ZIP ohne festen Commit** ist nicht ausreichend, wenn die geprüfte Version später eindeutig nachvollziehbar sein soll.

Wichtig: Ein GitHub-Quell-ZIP enthält normalerweise **kein `.git`-Verzeichnis**. Deshalb funktionieren `git status`, `git rev-parse`, `git diff --exit-code` damit nicht. SHA und Herunterladeadresse zusammen mit dem Originaldateinamen dokumentieren; das ZIP als Ganzes mit SHA-256 hashieren. Den exakten Repository-HEAD vorher über die GitHub-Weboberfläche ablesen, nicht aus einem geratenen Dateinamen ableiten.

Die Frontendkommandos aus Abschnitt 2 funktionieren im vollständig extrahierten Projektordner. Im Backend bei Prüfung auf unveränderte Moduldateien vor `go mod tidy` die SHA-256-Hashes von `backend/go.mod` und `backend/go.sum` festhalten und nach dem Befehl vergleichen, statt einen scheinbar erfolgreichen `git diff`-Nachweis anzugeben. Browserabhängigkeiten, vollständiges `package-lock.json` und sämtliche `backend`-Dateien müssen wirklich aus demselben Quellarchiv stammen. Die Datenbank bleibt isoliert und wird niemals mit Produktivdaten befüllt.

**Hier wurde noch kein solches ZIP hochgeladen oder ausgeführt.** Weder der GitHub-Connector noch ein direkter Git-Checkout stellen derzeit eine vollständige lokale Arbeitskopie bereit.

## 2. Frontend und Browser komplett prüfen

Aus dem Repository-Hauptverzeichnis:

```sh
npm ci
npm run build
npm run build -- --mode xampp
npm test
npm audit --audit-level=high
npx playwright install chromium
npm run test:e2e
```

`npm ci` verwendet das vorhandene `package-lock.json`. Playwright prüft laut `playwright.config.ts` **Desktop 1440×1000** und **Mobil 390×844** mit lokalem Vite-Testserver. Auf Ubuntu ohne vorhandene Browser-Systembibliotheken kann `npx playwright install --with-deps chromium` erforderlich sein. Für die zweite XAMPP-Ordnerkonfiguration zusätzlich wie im CI:

```sh
ANALYZER_XAMPP_FOLDER='MeshCore Hessen Analizer' npm run build -- --mode xampp
grep -q 'src="/MeshCore Hessen Analizer/assets/' dist/index.html
grep -q 'href="/MeshCore Hessen Analizer/assets/' dist/index.html
```

Auf Windows kann die Umgebungsvariable stattdessen in PowerShell gesetzt werden: `$env:ANALYZER_XAMPP_FOLDER='MeshCore Hessen Analizer'`; anschließend den oben genannten `npm run build -- --mode xampp` ausführen. Keine echten Nutzer- oder Funkdaten für die synthetischen Browsertests verwenden.

## 3. Go-/MariaDB-Integration – ausschließlich temporäre Datenbank

Der folgende Linux-/WSL2-Ablauf erzeugt einen **neuen, nur an 127.0.0.1:13306 gebundenen Container ohne Datenvolume**. Zuvor verifizieren, dass dieser Name und Port nicht bereits in Gebrauch sind. Niemals eine bestehende Datenbank oder einen produktiven Docker-Container verwenden. Hierfür sind `docker` und `openssl` nötig.

```sh
export R1_DB_TEST_PASSWORD="$(openssl rand -hex 24)"
docker run --detach --rm \
  --name meshcore-analyzer-r1-db-test \
  --publish 127.0.0.1:13306:3306 \
  --env "MARIADB_ROOT_PASSWORD=$R1_DB_TEST_PASSWORD" \
  --env MARIADB_DATABASE=analyzer_test \
  mariadb:11.4

for attempt in $(seq 1 40); do
  if docker exec meshcore-analyzer-r1-db-test \
      healthcheck.sh --connect --innodb_initialized; then break; fi
  sleep 2
done

export DB_HOST=127.0.0.1 DB_PORT=13306 DB_NAME=analyzer_test
export DB_USER=root DB_PASSWORD="$R1_DB_TEST_PASSWORD" DB_TLS_MODE=disabled
cd backend
go mod tidy
git diff --exit-code -- go.mod go.sum
go test -race ./...
go vet ./...
go run golang.org/x/vuln/cmd/govulncheck@v1.9.0 ./...
go build -trimpath -o analyzer .
cd ..
```

`DB_TLS_MODE=disabled` ist hier **ausschließlich für die lokale isolierte Loopback-Testinstanz** vorgesehen, nicht als Hostingempfehlung. Go-Tests dürfen **nicht** gegen bestehende XAMPP-/KeyHelp-/Pi-Datenbanken ausgeführt werden.

Wegen der Abhängigkeit von `mariadb-dump` und `mariadb` muss die vollständige Backup-/Restore-Abnahme zusätzlich unter den identischen Bedingungen aus `.github/workflows/ci.yml` erfolgen: neue, getrennte DB `analyzer_restore`, eigener auf diese DB begrenzter Restore-User, Prüfung der Datenbankschema-Version und Tabellenzahl, **keine Wiederherstellung in eine produktive Datenbank**. Ohne installierte MariaDB-Clientprogramme diese Prüfung als `nicht ausgeführt` kennzeichnen; nicht als bestanden deklarieren.

Am Ende **nur den eigens erstellten Testcontainer** stoppen:

```sh
docker stop meshcore-analyzer-r1-db-test
unset R1_DB_TEST_PASSWORD DB_PASSWORD DB_HOST DB_PORT DB_NAME DB_USER DB_TLS_MODE
git status --short
git rev-parse HEAD
```

## 4. Bericht und Freigabegrenzen

Jede Prüfung getrennt protokollieren: Datum, unveränderten HEAD, Toolversionen, ausgeführten Befehl, Rückgabecode, Testanzahl, Fehlermeldung, Log-/Screenshotpfad. `npm test` allein bedeutet **keine** End-to-End-Abnahme. Kein `go test`-Erfolg ohne isolierte MariaDB beweist die DB-Integration. Für UI-05, NODE-03/05, HOP-07, ROUTE-01/02 und RX-06 sind die kombinierten Suiten und Browserprüfungen maßgeblich. Danach bleiben physischer PC-Companion (USB/BLE), echte Funkantwort/SNR, SMTP, XAMPP/Apache, KeyHelp und betrieblicher Restore ausdrücklich separat offen.

## 5. GitHub-Runner: eine benötigte Betreiberinformation

Auch [Actions 39579158050](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39579158050) endete mit zwei fehlgeschlagenen Jobs **vor Testschritt 1**. Die GitHub-Verbindung erlaubt das Auslesen der Check-Run-Annotationen unter `/check-runs/{id}/annotations` nicht. Der Eigentümer muss die **beiden Fehlerannotationen im GitHub-Webinterface** des letzten Laufs öffnen und deren exakten Wortlaut bereitstellen. Nur daraus beziehungsweise aus den persönlichen Actions/Billing-Einstellungen ist zwischen Abrechnung, Berechtigung oder Runner-Bereitstellung zuverlässig zu unterscheiden. Keine Rerun-Schleife, kein unnötiges Erweitern der Workflow-Rechte und keine Deaktivierung von Sicherheitsprüfungen.

## Compose-TLS-Prüfung ohne Produktivsysteme (22.10.2026)

Die alternative isolierte Docker-Entwicklungsumgebung ist in [`deploy/compose/README.md`](../deploy/compose/README.md) dokumentiert. Dort vor dem Start zuerst per OpenSSL eine **nur lokale** CA und ein Zertifikat für `db` erzeugen. Dann `docker compose -p meshcore-r1-local up --build -d` und für tatsächliche TLS-/Zertifikatsnegativtests `docker compose -p meshcore-r1-local --profile tls-test run --rm tls-test` verwenden. Das vollständige Go-/MariaDB-Testprogramm und die realen Hardware-/SMTP-/XAMPP-/KeyHelp-Abnahmen bleiben zusätzlich erforderlich. Dieses Compose-Profil wurde in der aktuellen Umgebung mangels Docker **nicht ausgeführt**. Nie ein vorhandenes DB-Volume löschen, um Tests zu erzwingen.

## Zusätzlicher CI-Nachweis für Docker-TLS

Seit 22.10.2026 existiert der dritte Job `compose-tls` mit echter MariaDB-11.4-
Prüfung und separaten, kurzlebigen Compose-Ressourcen. Er kontrolliert den
realen Backendstart sowie TLS-Cipher, erzwungenes TLS, Zertifikatsablehnung,
Migrationsversion und effektive Datenbankrechte. Der GitHub-Actions-Runner muss
hierfür tatsächlich starten. Solange alle Jobs bereits vor Schritt 1 scheitern,
ist ein Job-Failure **kein** Integrationsnachweis. Die lokal nachprüfbare
Anleitung in `deploy/compose/README.md` bleibt maßgeblich; niemals
Produktivvolumes für die Prüfung verwenden.
