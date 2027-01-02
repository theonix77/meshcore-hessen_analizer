# R1 – aktuelle Test- und Abnahmeprotokolle

## 28.10.2026 – zusammengeführte Open-Source- und Adminintegration

Geprüft wurde der Arbeitsbranch `codex/r1-open-source-integration` nach Zusammenführung von Draft-PR #6 mit der MariaDB-Adminverwaltung. Der lokale Test verwendete ausschließlich das isolierte XAMPP-Schema `analyzer_codex_test`; Produktivdaten, Raspberry Pi und Hessen-TestBot wurden nicht berührt.

| Gruppe | Ergebnis |
| --- | --- |
| TypeScript/Vite | Produktionsbuild erfolgreich, 77 Module transformiert |
| Vitest | **34 Dateien, 236/236 Tests bestanden** |
| Playwright | **76/76 Tests bestanden**, Chromium Desktop und Mobil, stabil begrenzt auf 2 Worker |
| Go/MariaDB | vollständige Suite gegen MariaDB/MySQL bestanden |
| MQTT-Laufzeit | echter lokaler TLS-Broker: CONNECT, SUBSCRIBE/SUBACK und PUBLISH über den produktiven Paho-v1.5.1-Adapter bestanden |

Der Browsertest speichert MQTT-/Observer-Konfiguration erst nach Adminlogin und frischem Passwort-plus-E-Mail-Code-Step-up und prüft, dass das Geheimnisformular danach verschwindet. Der Backendtest prüft zusätzlich TLS-Zertifikatsvertrauen und tatsächlichen Nachrichteneingang. Nicht dadurch ersetzt werden die externen Betreiberabnahmen mit echtem SMTP-Konto, echtem Broker, KeyHelp/Apache und MeshCore-Funkhardware. Alle folgenden Abschnitte dokumentieren frühere Stände und bleiben als Historie erhalten.

## 27.10.2026 – unabhängige R1-Abschlussprüfung und Korrekturlauf

**Geprüfte Stände:** Ausgangs-`main` `8a4fb6a696a5282ed41a100178b011e636416b73`; historischer Releasequellstand `bdf33f9d54b8351b623980f74634cb0da38c3963`; Korrekturbranch `codex/r1-release-abnahme-20261027`. PR #4 ist seit 26.10.2026 gemergt. Alle nachfolgenden Prüfungen liefen unter Windows 11 in isolierten Arbeits- und Datenbankverzeichnissen; keine produktive Datenbank, kein Pi und kein Observer/MQTT-Dienst wurde verwendet.

**Finaler Paketlauf:** Commit `17904bc53ab6654e48bae26a47c38595b19416ea`, 27.10.2026 ab 17:09 Uhr Europe/Berlin. Sämtliche vom Paketbauer ausgegebenen Gate-Exitcodes waren 0. Die fünf finalen ZIP-SHA-256 sind `d8edf78a…382d` (Linux), `875df6ca…f60f` (Windows), `c75a5b21…ee41` (KeyHelp), `0b21f697…0fea` (XAMPP Bestandsordner) und `785268ea…e77b` (XAMPP Standard); die vollständigen Werte stehen im veröffentlichten `SHA256SUMS.txt`. Die erneute ZIP-Sicherheitsprüfung fand keine absoluten/traversierenden Pfade und keine leeren Produktionsdateien. Das Windows-Binary startete mit `-h` (Exit 0); beide Binärdateien enthalten `vcs.revision=17904bc…`, `vcs.modified=false`, Go 1.26.9 und das richtige GOOS/GOARCH.

| Gruppe | Tatsächlicher Befehl / Umfang | Ergebnis |
| --- | --- | --- |
| Installation | Node 24.22.1, npm 8.19.4: `npm ci --include=optional --ignore-scripts` | Exit 0, 58 Pakete, 0 Schwachstellen |
| Frontend | `npm run build`; XAMPP-Build für `meshcore-analyzer` und `MeshCore Hessen Analizer` | alle Exit 0; erwartete Root-, Unterordner- und `%20`-Assetpfade |
| Vitest | Node 24: `vitest run` | Exit 0, 28 Dateien, **210 bestanden**, 0 fehlgeschlagen |
| Browser | `playwright test --workers=1` mit Chromium | Exit 0, **68 bestanden**, 0 fehlgeschlagen; Desktop- und Mobilansichten enthalten |
| npm-Sicherheit | `npm audit --audit-level=high` | Exit 0, 0 Schwachstellen |
| Go | Go 1.26.9: `go mod verify`, `go test -count=1 ./...`, Wiederholung desselben Laufs, `go vet ./...` | alle Exit 0; beide vollständigen MariaDB-Läufe bestanden |
| Race Detector | GCC 15.2.0, `CGO_ENABLED=1 go test -race -count=1 ./...` | Exit 0; 145 Test-/Untertest-Passereignisse, 0 Fail; `TestComposeDatabaseTLSLive` und `TestComposeApplicationCRUD` bewusst übersprungen, Paket `internal/future` ohne Tests |
| Backendbuild | `CGO_ENABLED=0` für Windows amd64 und Linux amd64 | beide Exit 0; Windows PE und Linux ELF64; Go-Buildinfo mit korrektem Commit/GOOS/GOARCH |
| Backup/Restore | Backend-CLI `-backup-db`, danach `-restore-db ... -confirm-test-restore` gegen getrennte, eingeschränkt berechtigte MariaDB-Testdatenbank | Exit 0; 48.026-Byte-Dump, SHA-256-Manifest, Restore mit Schema-Version 5 und drei verifizierten Kerntabellen |

**MariaDB:** native XAMPP-MariaDB 10.4.32 auf ausschließlich lokalem Testport, eigene Datenbanken mit `_test`/`_restore`, synthetische SMTP-Zustellung. Die Gesamtsuite deckt Migrationen 001–005, CRUD, Passwort/OTP, Sessions, Rate-Limits, Logout, Rollen, Step-up, DB-Ausfall und TLS-Negativfälle ab. Die vier zuvor fest kodierten Testkonten wurden mit kryptographisch zufälligen Testsuffixen versehen; danach bestanden zwei normale Läufe und der Race-Lauf nacheinander auf derselben Datenbank.

**Browser-Anlauf:** Ein erster paralleler Playwright-Lauf hatte beim Kaltstart 10 `page.goto`-Timeouts und 58 Erfolge. Der unveränderte vollständige Lauf mit einem Worker bestand 68/68. Der Release-Gate verwendet deshalb für reproduzierbare kleine Buildhosts ausdrücklich `--workers=1`; Tests wurden nicht entfernt oder abgeschwächt.

**Release-Gate-Anlauf:** Der erste Lauf des korrigierten Skripts unter Windows PowerShell 5 endete mit Exit 1 noch vor den Tests, weil die bestehende UTF-8-Datei ohne BOM nicht-ASCII-Zeichen enthielt und dadurch falsch geparst wurde. Das Skript ist nun vollständig ASCII-kompatibel; dieser Fehllauf wird nicht als Testfehler oder Erfolg umetikettiert.

Ein anschließender sauberer Gate-Lauf bestand 210/210 Vitest-Prüfungen, brach jedoch mit **65/68** Playwright-Prüfungen ab: Drei erste Desktop-Navigationen warteten beim frisch installierten Vite-Entwicklungskaltstart jeweils exakt 30 Sekunden; dieselben Mobilfälle und alle folgenden Fälle bestanden. Der Release-Gate baut nun zuerst die Produktionsdateien und lässt Playwright seriell gegen `vite preview` laufen. Dadurch wird der tatsächlich auszuliefernde statische Build geprüft und kein Timeout erhöht, kein Test entfernt und kein Fehler ignoriert.

**Alter Pre-Release:** Alle sieben offiziellen Assets von `r1-rc-20261026-bdf33f9` wurden erneut heruntergeladen. Die fünf ZIP-Hashes stimmen jeweils dreifach überein (lokale Berechnung, `SHA256SUMS.txt`, GitHub-Digest); das Manifest enthält genau fünf eindeutige ZIPs. Keine ZIP-Slip-/Absolutpfade, leeren Produktionsdateien oder eingebetteten Geheimnisse gefunden. Windows-Binary: PE64, `-h` Exit 0, fehlende DB-Konfiguration Exit 1 mit sachlicher Meldung. Linux-Binary: ELF64 und korrekte Go-Buildmetadaten; mangels unabhängiger Linux-Laufzeit nicht nativ gestartet. Der damalige genaue Paketbaubefehl ist nicht rekonstruierbar: Das zugehörige unveränderte Skript verlangte Race, während der Bericht Race als nicht ausführbar ausweist. Daher ist nur ein abweichender/manueller Buildpfad belegbar, nicht dessen genaue Befehlsfolge.

**Nicht ausgeführt / externe Abnahme:** Docker-/Compose-Live-TLS (für den No-Docker-Release nicht erforderlich), reales USB/BLE, echter Funk-/Hop-Trace, echte SMTP-Mailbox, produktives KeyHelp/Apache/HTTPS/WebSocket/MariaDB und nativer Start des Linux-Releasebinarys. GitHub Actions startet weiterhin keine eigentlichen Jobschritte und ist deshalb kein positiver oder negativer Anwendungsnachweis. Die folgenden Abschnitte sind ausdrücklich **historische Teilprotokolle** und nicht der aktuelle Projektstatus.

## 25.10.2026 – Echte Open-Source-Integration liteScope (Paketbyteabschnitte)

**Upstream:** `RikoDEV/litescope@f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9`, `frontend/src/components/PacketDetailPanel.tsx::parseHexSections`; Copyright (c) 2026 riko.dev, MIT. Lizenztext: `third_party/litescope/LICENSE.md`, Attribution: `THIRD_PARTY_NOTICES.md`.

**Produktintegration:** `30c3d546` (Adapter/Tests/Lizenz), `ab6bdf0e` (Anbindung an `src/protocol.ts`), `6ac2c4ea` (Anzeige in `src/MonitorPanel.tsx`), `70416b5c` (Third-Party-Notice). Der Go-Decoder von liteScope wurde wegen seines CoreScope-Portierungsvermerks nicht übernommen; CoreScope-GPL, Beacon-AGPL und nicht nachweislich lizenzierter Mesh-Health-Check-Code wurden ebenfalls nicht kopiert.

**Nachträglicher Gegencheck gegen Upstream und offizielle MeshCore-Paketspezifikation:** `c210cdac` / `059b62ab` lassen abgeschnittene ADVERT-Erweiterungen opak, statt nachfolgende Bytes fälschlich als Namen zu markieren. `ab4e20f6` / `273ff86e` korrigieren die maximale gültige Gesamtpaketlänge von 253 auf **254 Byte** (1 Header + 4 Transport + 1 Pfadheader + 64 Pfad + 184 Payload) und ergänzen den Grenzwerttest. Aktueller Adapter-Blob: `4903760d644ca8627fe516cab71fb0bf3cbe0eb8`; aktueller Test-Blob: `be9ca361e1d273e62f986d227d87813b07b59a52`.

**Tatsächlich ausgeführte Prüfung der letzten Korrektur:** aktueller Adapter isoliert mit TypeScript 5.8.3 `--strict` kompiliert und unter Node.js 22.16.0 ausgeführt. **4/4 gezielte Assertions PASS**: gültiges 254-Byte-Maximalpaket, Reject bei 255 Byte, gültige 254-Byte-Metadaten in `safePacketSections`, abgeschnittene Location+Name-ADVERT-Erweiterung bleibt opak. Die früher dokumentierten 15/15 + 8/8 sowie 17/17 isolierten Prüfungen beziehen sich auf die jeweils dort genannten älteren Adapter-Blobs und werden nicht als Test des neuen 254-Byte-Deltas umetikettiert.

**Noch offen:** nativer `src/litescopePacketSections.test.ts`-Vitest-Lauf, Node 24 / TypeScript 5.9.3 / Vite-Produktionsbuild, Playwright-Browserprüfung und reale PC-Node-Hardware. GitHub Actions startet weiterhin keine Jobschritte; keine R1-Gesamtfreigabe. Observer/MQTT bleiben deaktiviert.

## 25.10.2026 – R1-Integrationskorrekturen: SQL-/OTP-Sicherheit, Rollenentzug, Companion/Historie

**Geprüfter GitHub-Code-HEAD:** `0e95fe170bb0871b030344d1855ea825837e4182`. Codecommits dieses Durchgangs: `2eb2df4f`, `c02e368c`, `7315844a`, `2472025d`, `61babf2f`, `78bdef96`, `1a7ae9cd`, `0003ef14`, `0e95fe17`. Parallel auf demselben Branch entstandene Dokumentationscommits wurden nicht überschrieben.

**Backend:** Sechs Go-Endpunktdateien unterscheiden nun `sql.ErrNoRows` (fehlende Sitzung/Challenge/Rolle) von tatsächlichen SQL-Fehlern für Step-up-OTP, E-Mail-Code, Einladungsaktivierung, erneute Berechtigungsprüfung und CSRF-Sitzungsrotation. Bei Datenbank-, Treiber-, Timeout- und Transaktionsfehlern 503 (fail closed) statt falschem 401/403/409. Rechte/CSRF/OTP bleiben aktiv. Regression in `backend/admin_db_errors_test.go` um Treiberfehler, Transaktionsabbruch und Deadline erweitert.

**Frontend:** `src/adminApi.ts` wirft bisherige privilegierte Ansichten bei explizitem 403-Rollenentzug (`Nicht berechtigt`, `Administrationsberechtigung nicht mehr vorhanden`, `Keine Administrationsberechtigung`) weg, aber nicht bei CSRF-/Step-up-403. Vitest-Regressionsfälle in `src/adminApi.test.ts` ergänzt.

**Tatsächlich ausgeführt in isolierter lokaler Umgebung:**
- `GO111MODULE=off go test -race -count=1 -v admin_db_errors.go admin_db_errors_test.go`: **9/9 Untertests PASS**, `GO111MODULE=off go vet admin_db_errors.go admin_db_errors_test.go`: **PASS**. Neue Testdatei Git-Blob `53aa3ddf21b8cf3ee784b53e79b3168166e07962` und Klassifikator-Blob `8494c5dfcd3979c3ac2da302b924102dc7036185` exakt bestätigt; Go 1.23.2 – kein Go-1.26.9-Gesamtbuild.
- `src/adminApi.ts` Git-Blob `5903428aab985d283c1db4b6bbff86f67a95079d`, TypeScript 5.8.3 nach JS transpiliert und isoliert mit künstlichen HTTP-Responses ausgeführt: **8/8 Assertions PASS** (3 unterschiedliche Rollenentzüge, CSRF, Step-up, invalid proof, 503, verspätete Antwort nach Logout). Neue Vitest-Datei geschrieben, **nicht** nativ ausgeführt.
- `NodeClient`, `hopEvidence`, `traceComparison` und `storage` exakt aus ZIP `267b0ad4` + GitHub-Patches rekonstruiert; vollständige Git-Blob-SHAs mit dem aktuellen Quellstand abgeglichen (`d00e8d95`, `261c9cf1`, `e15af691`, `09ea7d77`). Mit synthetischem Companion wurde der **15/15** erfolgreiche zusammenhängende Ablauf aus APP_START, Geräte-Info, Kontakt, ACK, fremdem Tag, passendem Trace, SNR, Historie, Export/Import, Kollisionsfall, Abbruch und verspäteter Antwort tatsächlich ausgeführt. Kein realer Funk-, USB-/BLE- oder Vitest-/Playwright-Test.
- Erneuter belegter Build-Block: `npm ci --offline` → `ENOTCACHED` für `why-is-node-running@2.3.0` bei leerem npm-Cache; `npm run build` → TS2688 fehlende `vite/client`, `w3c-web-serial`, `web-bluetooth`; `GOTOOLCHAIN=local go test ./...` → Go 1.26.9 erforderlich, Go 1.23.2 vorhanden; Node 22.16 statt vorgeschriebenem Node 24. DNS für GitHub/Registry nicht verfügbar, keine Docker-/MariaDB-11.4-/PowerShell-7-Instanz. Keine Dependencies entfernt oder Tests deaktiviert.
- GitHub Actions `40184895336` (Frontend/Backend/Compose) und `40184891509` (Pakete) jeweils **failure, 0 ausgeführte Jobs-Schritte**. Kein positiver CI-Beleg; Ursache noch unbewiesen.

**Offen und ausdrücklich NICHT bestanden:** vollständiger aktueller TypeScript-/Vite-/Vitest-/Playwright-Lauf, Go-1.26.9-Gesamtbuild/Race/Vet, MariaDB-Migrationen und reale OTP-/Sessions-/Restore-Integration, fünf echte ZIP-Pakete, KeyHelp/XAMPP/SMTP- sowie physische PC-Companion-/Funk-Abnahme. R1 bleibt Draft, kein Release, `main` unverändert, Pi/Observer/MQTT und andere Projekte nicht berührt.

## R1 – Session-/MariaDB-Fehler, Hop-Historie und Rate-Limits (24.10.2026)

**Code-Commits:** [`cfe77767`](https://github.com/theonix77/meshcore-hessen_analizer/commit/cfe77767b4239574d571c7e712ffe30f73fe4303), [`2c368d54`](https://github.com/theonix77/meshcore-hessen_analizer/commit/2c368d54716acccd12a8db5bfc0ccfb83af2927a), [`3d726853`](https://github.com/theonix77/meshcore-hessen_analizer/commit/3d72685309bedd978f8fba4b80fe487567c5ceb0), [`1a3c6902`](https://github.com/theonix77/meshcore-hessen_analizer/commit/1a3c6902afd8da4d4c36575461cd480489a339ea), [`6e46c824`](https://github.com/theonix77/meshcore-hessen_analizer/commit/6e46c824fef8d729e62a49937087693b696c045f).

**Backend-Integration:** Die geschützte Sessionprüfung meldet bei `sql.ErrNoRows` weiterhin 401, aber bei MariaDB-Query-/Refreshfehlern **503** statt irreführender Sitzungswiderrufe. Passwort-Login und OTP-Abfrage behandeln DB-Lesefehler ebenfalls als 503. Ein neuer standardbibliotheksbasierter Klassifikator `admin_db_errors.go` ist in den drei Abläufen integriert. Die MariaDB-basierten Rate-Limit-Prüfungen von Login/OTP, Step-up, Konto-, Rollen-, Einladung- und Backup-Endpunkten geben **429 nur bei einem tatsächlichen Grenzwertverstoß** und **503 bei SQL-/Limiterfehlern** zurück; Autorisierung und Rate-Limits wurden nicht gelockert. `admin_rate_limit.go` wird von sieben Endpunktdateien genutzt.

**Trace-/History-Integration:** `storage.ts::safeReply` übernimmt bei historischen Aufzeichnungen mit doppelten Repeatern oder mehr als 16 Repeatern keine Hop-SNR-Werte mehr in JSON, CSV, Import und persistierte Historie. Ergänzte Regression in `storage.test.ts` sowie durchgängiger synthetischer Companion-ACK → Trace-Antwort → Export/Import/Hop-Evidence-Test in `node_connection.test.ts`. Zusätzliche Frontend-/Browser-Regressionen unterscheiden DB-503 von echtem Sitzungswiderruf, ohne gespeicherte Rechte zu entfernen.

**Tatsächlich ausgeführt (lokale isolierte Originaldateien mit überprüften Git-Blob-SHAs, nicht komplette Test-Suites):**
- `GO111MODULE=off go test -race -count=1 -v admin_db_errors.go admin_db_errors_test.go` – **5/5 Untertests PASS**; `go vet` PASS.
- `GO111MODULE=off go test -race -count=1 -v admin_rate_limit.go admin_rate_limit_test.go` – **4/4 Untertests PASS**; `go vet` PASS.
- Sieben angepasste Go-Endpunktdateien, einschließlich `auth.go`, per `git hash-object` gegen aktuelle GitHub-Blobs verifiziert; `gofmt -e` **keine Go-Parserfehler**. Das ist keine vollständige Backendkompilierung.
- `storage.ts` und `traceComparison.ts` bytegleich zum GitHub-Stand, mit globalem TypeScript 5.8.3 nach CommonJS transpiliert und tatsächlich ausgeführt: **6/6** abgegrenzte History-/SNR-/Import-/Export-Assertions PASS.
- Unverändertes `adminApi.ts` bytegleich zum GitHub-Stand: **4** isolierte Assertions für 503 → 200 (Sitzung bleibt aktiv, Folgeanfrage möglich) PASS.

**Nicht ausgeführt / noch offen:** aktuelle gesamte Vitest-/Playwright-Suite inklusive neuem Companion-/Browser-Test, Node.js 24/npm-Abhängigkeiten, vollständige TypeScript-/Vite- und Go-1.26.9-Builds, echte MariaDB-11.4-Testdatenbank inklusive Migrations-, OTP-/Session-, Backup-/Restore-Prüfungen, KeyHelp/XAMPP, SMTP und Funkhardware. **Fünf Installationsarchive nicht erstellt.** GitHub Actions [40105901518](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/40105901518) (3 Jobs) und [40105897428](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/40105897428) (Paketjob) erneut `failure` mit **0 Jobschritten**; konkrete Ursache nicht ermittelt. Keine spekulativen Workflowänderungen, keine R1-Freigabe.

## R1 – Admin-Sessions, Backend-Listen und Hop-Historie (24.10.2026)

**Codecommits:** [`befde812`](https://github.com/theonix77/meshcore-hessen_analizer/commit/befde812e74b66b013b196b0763b755a81217609), [`848a4cd8`](https://github.com/theonix77/meshcore-hessen_analizer/commit/848a4cd80e4214dd11ff350cb198fb26722bc0b2), [`a26d868d`](https://github.com/theonix77/meshcore-hessen_analizer/commit/a26d868de1f3802ab2ea2491415afa99c1a6e2dd), [`16d33bb7`](https://github.com/theonix77/meshcore-hessen_analizer/commit/16d33bb7b3b158736dfa91182f9fbfd4ad44b150), [`4358a09f`](https://github.com/theonix77/meshcore-hessen_analizer/commit/4358a09fd1b6d20b4d6dce4fbe406ab6bd31b767).

**Admin:** `src/adminApi.ts` zentralisiert JSON- und Backup-Blob-Anfragen, trennt authentifizierte Operationen von Login/OTP und erkennt gültige 401-Ablehnungen eines Step-up-/E-Mail-Codes an den expliziten Backend-Antworten. Sessionwechsel invalidieren ältere Antworten und spätere Fetch-/Parse-Fehler, sodass sie keine Privilegien- oder Backupdaten wieder einblenden. `src/Admin.tsx` räumt alle sensitiven Zustände bei Widerruf/Logout auf; unmittelbare Fehlerhandler sind nicht rekursiv. `src/adminApi.test.ts` ergänzt 9 Unit-Tests (einschließlich drei parametrisierten Step-up-Fällen; nicht mit Vitest ausgeführt).

**Backend:** `backend/auth.go` prüft bei Audit- und Kontenabfragen jetzt Fehler **nach** `rows.Next()` durch `readAdminAuditRows` / `readAdminAccountRows`, statt bei DB-Leseabbruch unvollständige Daten als komplette Listen zu liefern. `backend/admin_rows.go` und `backend/admin_rows_test.go` ergänzen sichere Scanner und drei Standardbibliotheks-Regressionstests. Tatsächlich ausgeführt: `GO111MODULE=off go test -race -count=1 -v admin_rows.go admin_rows_test.go` – **3/3 PASS**; `GO111MODULE=off go vet admin_rows.go admin_rows_test.go` – **PASS**. Go-Parser für bytegleichen committeten `backend/auth.go`: PASS. Alle drei Go-Dateien bytegleich mit GitHub-Blobs.

**Hop:** `src/hopEvidence.ts` prüft historische lokale Trace-Belege jetzt mit der bestehenden `planTrace`-Routevalidierung. `src/traceComparison.ts` lehnt doppelte Hinweg-Repeater beim SNR-Vergleich ebenfalls ab. Zwei Regressionen in den vorhandenen Tests ergänzt. Tatsächlich ausgeführt: **5/5 isolierte Laufzeit-Assertions** an bytegleichen committeten TS-Modulen (gültige Route bleibt gültig, doppelte Route weder historisch bestätigt noch vergleichbar); TS-Transpilation von fünf Originalmodulen ohne Syntaxdiagnostik.

**Zusätzliche isolierte Admin-API-Prüfung:** `src/adminApi.ts` von GitHub SHA-identisch rekonstruiert und tatsächlich mit TypeScript 5.8.3/Node 22 ausgeführt: **12/12 Assertions PASS** (geschützte 401 mit ungültigem Step-up-Passwort/-Code, echte 401-Widerrufe, 403/CSRF, nach Logout verspätete JSON-/Blob-Antwort, Netzwerk- und Parsingfehler). Dies ist keine vollständige Vitest- oder React-/Playwright-Prüfung.

**Offen:** Node 24, npm-Dependencies, vollständiger TypeScript/Vite-Build, `npm test`, Playwright, Go 1.26.9-Gesamtbuild, isolierte echte MariaDB 11.4 inkl. OTP, Admin-Session und Restore, echte Hardware/SMTP/KeyHelp/XAMPP und fünf vollständige ZIP-Archive. Letzte CI [40102013063](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/40102013063) (drei Jobs) und [40102010068](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/40102010068) (Paketbau) mit **0 ausgeführten Jobs-Schritten** und Failure; Job-Log-Download liefert `BlobNotFound` (404), Ursache unbekannt. Keine spekulativen CI-Änderungen, keine R1-Freigabe.

## R1 – Trace-Antworten, Backend-WebSocket und Sitzungswiderruf (24.10.2026)

**Vier Code-/Testcommits nach `db52bc53`:**
- [`264671a3`](https://github.com/theonix77/meshcore-hessen_analizer/commit/264671a3440ff0e93f9bcdcff461dce5997e745f): `tests/backend-status.spec.ts` prüft ausschließlich Analyzer-WebSockets `/ws/status` (nicht Vite HMR), wartet auf den tatsächlich verzögerten HTTP-Reply-Versuch statt auf einen festen 200-ms-Schlaf und kontrolliert den Status nach Disconnect.
- [`4c729659`](https://github.com/theonix77/meshcore-hessen_analizer/commit/4c7296597860354e72edb7ecae5804bbef896539): `src/node.ts` validiert beim Eingang der korrelierten Trace-Antwort die live bekannte Repeaterroute erneut, damit neu hinzugekommene Hashkollisionen nicht fälschlich als erfolgreiche Funkroute bestätigt werden. Gezielte Regression in `src/node_connection.test.ts`.
- [`4e951c3d`](https://github.com/theonix77/meshcore-hessen_analizer/commit/4e951c3d231dc173236055621c74a2d58a7f369b): `src/Admin.tsx` leert nach geschützter REST-401-Antwort die angezeigten Sitzungsdaten/CSRF und kehrt zur Anmeldung zurück; 401 bei Login/OTP-Validierung wird davon ausgenommen. `tests/admin-session-expiry.spec.ts` ergänzt.
- [`b1d5c0e8`](https://github.com/theonix77/meshcore-hessen_analizer/commit/b1d5c0e895b47d04fd76e2a436b2dba218d0a7ea): Meldung für widerrufene Sessions bleibt auch nach asynchroner Fehlerbehandlung eindeutig, ohne legitime falsche Login-/OTP-Eingaben als Sitzungswiderruf einzuordnen.

**Lokal tatsächlich ausgeführt:** Die bestehenden Originalmodule `src/node.ts`, `src/protocol.ts`, `src/routeValidation.ts`, `src/deviceInfo.ts` und `src/Admin.tsx` wurden in einer isolierten Arbeitskopie der älteren Original-ZIP anhand der commitgebundenen Patches rekonstruiert und danach mit `git hash-object` gegen die aktuellen GitHub-Blobs byteidentisch nachgewiesen. Node 22.16.0/TypeScript 5.8.3 transpilierten diese und zugehörige existierende Tests ohne Syntaxfehler. Fünf isolierte, **tatsächlich ausgeführte** NodeClient-Prüfungen mit synthetischem Companion bestanden: Verbindung, Geräte-ACK ohne Funkbeweis, Hashkollision während Test, valide Antwort, Auth-Ungültigkeit. Diese Fälle sind **keine reale Funkmessung** und kein vollständiger Vitest-Lauf.

Sechs bereits vorhandene Standardbibliotheks-basierte Go-Testgruppen aus dem ursprünglichen Projekt-ZIP `267b0ad4` – `app_grants`, `db_transport_policy`, `restore_client_args`, `restore_hash`, `manifest_json`, `backup_dir_permissions` – erneut mit `GO111MODULE=off go test -race -count=1` sowie `go vet` **bestanden**; sie ersetzen keinen Go-Gesamtbuild. `GOTOOLCHAIN=local go test ./...` scheitert tatsächlich an `go.mod requires go >= 1.26.9 (running go 1.23.2)`. Einmaliger Netzversuch `git ls-remote` scheitert an DNS. Das verfügbare Original-ZIP ist weiterhin auf `267b0ad4`, neuere Änderungen wurden nur für die bezeichneten Module exakt rekonstruiert.

**Offen:** npm-24-/TypeScript-5.9.3-Gesamtbuild, Vitest/Playwright einschließlich beider neuer Browsertests, Go-1.26.9-Gesamtbuild/Vet, MariaDB-11.4-/OTP-/Session-/Restore-Integration, echte USB/BLE/Funkhardware, SMTP/KeyHelp/XAMPP und fünf Installationsarchive. `node_modules` ist nicht vorhanden; npm-Paketversorgung war zuvor wiederholt blockiert und wurde nicht erneut auf Verdacht geändert.

**CI am neuesten Codecommit:** [40094687936](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/40094687936) – Frontend/Backend/Compose-TLS je `failure` bei 0 Schritten; [40094683604](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/40094683604) – Paketjob `failure` bei 0 Schritten. Ursache nicht nachgewiesen, keine spekulativen Workflowänderungen. PR #4 bleibt Draft, `main` unverändert, keine Produktiv-/Pi-/Observer-/MQTT-Eingriffe und **keine R1-Freigabe**.

## R1 – Node-Initialisierung und Empfangsdiagramm (24.10.2026)

**Zwei Codecommits auf dem aktuellen Entwicklungsbranch:**
- [`cd1f6753`](https://github.com/theonix77/meshcore-hessen_analizer/commit/cd1f6753425540a4edb3fe9db063c3f305da2773) – `NodeClient.connect`: Fehler-Cleanup nur noch für die eigene, aktive Verbindungsgeneration. Ein manueller Disconnect während APP_START führte zuvor nach `disconnect()` zu einem zweiten Trennereignis und überschriebenem Fehlerstatus. `node_connection.test.ts` um gezielte Regression ergänzt.
- [`d9677a8c`](https://github.com/theonix77/meshcore-hessen_analizer/commit/d9677a8c08feec36f8bdb2a5635939971054aec1) – `activityStats` zählt Ereignisse genau am rechten Stundenfensterrand jetzt auch in Diagrammbalken 12; `Activity` aktualisiert das relative Zeitfenster ohne neue Funkdaten. Zwei Regressionstests in `activityStats.test.ts` ergänzt. Der Zeitgrenzen-Timer ist an den bestehenden `nextMonitorRefreshDelay` gekoppelt.

**Tatsächlich lokal ausgeführt (gezielte Tests, nicht vollständige Vitest-/Browser-Suite):** Synthetischer `openSerial`-Transport am originalen TypeScript-`NodeClient` nach Transpilation: Fehler reproduziert (zweifacher Disconnect, falscher Fehlerstatus), nach Änderung nur ein manueller Disconnect; drei gezielte Laufzeit-Assertions-Gruppen für Node und Aktivitätsstatistik **PASS**. Die finalen Quelldateien `node.ts`, `activityStats.ts` und `Activity.tsx` sind mit den auf GitHub erzeugten Git-Blob-SHAs bytegleich. TS-Transpilation der drei geänderten Module und zugehöriger Tests: **keine Syntaxdiagnostik**. Keine Typprüfung mit TS 5.9.3, kein voller Vite-Build.

**Go-Teilprüfung aus unverändertem Backend-Originalstand (nicht vollständiger Build):** `GO111MODULE=off go test -race -count=1` und `go vet` für `restore_client_args.go + _test.go`, `app_grants.go + _test.go` und `db_transport_policy.go + _test.go`: **alle drei Gruppen bestanden** mit Go 1.23.2. MariaDB nicht gestartet.

**Umgebung weiterhin blockiert:** `npm ci --offline --ignore-scripts --no-audit --no-fund` → `ENOTCACHED` für `why-is-node-running@2.3.0`; `npm test` → `vitest: not found`. Node 22.16.0 statt 24, Go 1.23.2 statt 1.26.9, Docker/MariaDB und PowerShell 7 nicht verfügbar. Aus dem alten Quell-ZIP `267b0ad4` wurde keine vollständige neue Projektkopie des HEAD erstellt; die gezielt geänderten Originalmodule wurden SHA-geprüft. **Keine fünf installierbaren R1-ZIPs erzeugt.**

GitHub Actions [40089364534](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/40089364534) (Frontend/Backend/Compose-TLS) und [40089360962](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/40089360962) (Pakete) jeweils `failure` **vor dem ersten Schritt**. Genaues Runnerproblem unbekannt. Keine Workflow-/Sicherheitsabschwächung. `main` unverändert, PR #4 Draft, kein Merge, keine Funk-/Hardware-/Produktiv-Abnahme.

## RX-02 – Paketmonitor: Zeitfenster laufen ohne neue Frames ab (24.10.2026)

**Codecommit:** [`23303d116350638b4856ae0814a1213392593ee0`](https://github.com/theonix77/meshcore-hessen_analizer/commit/23303d116350638b4856ae0814a1213392593ee0). Bisher berechnete `MonitorPanel` relative Empfangs-Zeitfilter nur bei einer React-Neudarstellung; bei ausbleibenden RX-Daten blieben abgelaufene Kontakte/Ereignisse sichtbar. `nextMonitorRefreshDelay` plant jetzt den nächsten Zeitgrenzübertritt (bis zu 60 s ohne Grenzübertritt), auch für zuvor zukünftige Zeitstempel, und der Monitor aktualisiert sich selbst. Zwei Regressionstests für Stunde/Tag/Woche, Zukunft, deaktivierte Timer und ungültige Zeitstempel ergänzt. Drei geänderte TS-/TSX-Dateien mit den auf GitHub gespeicherten Git-Blob-SHAs bytegleich abgeglichen.

**Tatsächlich hier ausgeführt:** Node.js 22.16.0, globales TypeScript 5.8.3. Die importierte Originalfunktion `filterMonitorEvents` samt neuem `nextMonitorRefreshDelay` wurde mit TypeScript-Transpilation des tatsächlich committeten Moduls ausgeführt: **13 von 13 Grenzwert-Assertions PASS**. Syntax-Transpilation aller 45 vorhandenen `src/*.ts(x)` des bereitgestellten Original-ZIPs einschließlich bytegleicher Änderung: keine Transpilationsdiagnostik. **Kein** vollständiger Typcheck oder Vitest-Beleg des aktuellen Commits.

Aus Original-ZIP (`267b0ad4`, also **älterer HEAD**), nur zuvor geprüfte unveränderte Go-Quelldateien: `GO111MODULE=off go test -race -count=1 -v app_grants.go app_grants_test.go` (**15 Tests PASS**), `GO111MODULE=off go test -race -count=1 -v db_transport_policy.go db_transport_policy_test.go` (**14 Tests PASS**), zugehöriges `go vet` für beide Gruppen (**PASS**). **Kein vollständiger Go-Build**, keine DB-Abnahme.

**Tatsächliche, nicht bestandene/technisch blockierte Original-ZIP-Befehle:** `npm ci --offline --ignore-scripts --no-audit --no-fund` → `ENOTCACHED` (`why-is-node-running@2.3.0`); `npm test` → `vitest: not found`; `npm run build` und `npm run build -- --mode xampp` → TS2688 fehlende `vite/client`, `w3c-web-serial`, `web-bluetooth`; `npm run test:e2e` → kein projektspezifischer Playwright-Test-Runner (`unknown command 'test'`); `GOTOOLCHAIN=local go test -race ./...`, `go vet ./...`, `go build ./...` → go.mod fordert Go 1.26.9, Umgebung hat 1.23.2. Das verfügbare ZIP stammt von `267b0ad4`; neuere Dateien wurden gezielt vom aktuellen GitHub-Branch gelesen, kein gesamter Checkout von `23303d11` behauptet.

**GitHub Actions am Codecommit:** [Verifikation 40083912152](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/40083912152) (3 Jobs, jeweils 0 Schritte fehlgeschlagen), [Paketbau 40083908812](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/40083908812) (1 Job, 0 Schritte fehlgeschlagen). Kein Runner-Fehlergrund belegt, keine Workflowänderung. Vollständiges Vitest/Playwright, Node 24, Go 1.26.9, MariaDB 11.4, reale Hardware/SMTP/XAMPP/KeyHelp und fünf fertige Downloadpakete **offen**.

## Session-RBAC: Rollenwechsel zwischen Lesen und Aktualisieren (22.10.2026)

**Ausgangs-HEAD:** `5fcd6a0de48477fb58e1e462e1bdda1bf7ca5e1f`; **Codefix:** [`bfdea4a3`](https://github.com/theonix77/meshcore-hessen_analizer/commit/bfdea4a3afb7ddf35394f54c47a4b41b97c371f7). In `backend/auth.go::session` las der erste SELECT die Adminrolle. Der folgende atomare Session-UPDATE prüfte Aktivstatus und Zeitlimits, **nicht aber, ob die gelesene Rolle noch aktuell war**; nach einem dazwischenliegenden Rollenwechsel konnte damit ein veralteter Rollenwert für den aktuellen geschützten Aufruf zurückgegeben werden. `refreshAdminSessionWithRole` fügt für denselben UPDATE `AND a.role=?` mit dem zuvor aus der Datenbank gelesenen Rollenwert hinzu. Ein zwischen SELECT und UPDATE bereits abgeschlossener Rollenwechsel führt dadurch zu einer abgelehnten Sitzung, nicht zur alten Berechtigung. Bestehende CSRF-, RBAC-, Logout- und Step-up-Regeln bleiben unverändert.

**Regression:** `backend/auth_test.go::TestSessionRefreshRejectsStaleAdminRole` prüft mit echter Fixture-Datenbank (ausstehende Ausführung): regulärer Admin-Refresh, Ablehnung einer zuvor gültigen Adminrolle nach Wechsel auf `auditor`, weitere Nutzung der aktuellen Auditorrolle und Ablehnung nach Kontodeaktivierung. Der atomare UPDATE begrenzt das **konkret identifizierte** Zeitfenster; ein Rollenwechsel erst nach erfolgreicher Sessionaktualisierung und vor Ende der HTTP-Verarbeitung bleibt Gegenstand der noch ausstehenden Parallelitäts-/RBAC-Gesamtprüfung.

**Tatsächlich lokal ausgeführt:** `backend/session_refresh.go` als bytegenaue Kopie des Git-Blobs `c9e65e08572a22e186406eb2b2c5768b8159ec8f` mit einem *separaten, synthetischen* `database/sql/driver`-Fixture für Rollenbindung unter lokalem Go **1.23.2**: `GO111MODULE=off go test -race -count=1 -v session_refresh.go session_refresh_local_test.go` **PASS** (aktuelle Rolle akzeptiert, veraltete Rolle verweigert); `GO111MODULE=off go vet` **PASS**. Dieser lokale Fake-Driver ist **kein** MariaDB-Integrationstest und wurde **nicht** als Produktionscode eingecheckt.

**Nicht ausgeführt:** vollständiger Go-1.26.9-Build, Backend-`go test -race ./...`, echter MariaDB-Rollenwechsel, OTP-Parallelität, Backup-/Restore- und Docker-TLS-Integration. Die verbundene GitHub-App lässt den authentifizierten ZIP-Archiv-Endpunkt nicht zu, und die lokale Umgebung hat weder die vollständigen Quellen noch Go 1.26.9, Moduldownload oder Docker. [GitHub Actions 39824569660](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39824569660) scheiterte für Frontend, Backend und Compose-TLS erneut mit jeweils **null ausgeführten Schritten**; Check-Run-Annotationen bleiben über die App unzugänglich. Ursache der Runner-Blockade **unbekannt**. `main` unverändert, PR #4 weiterhin Draft, keine Produktivänderungen, **R1 nicht freigegeben**.

## R1 Offline-Restore und Admin-Session-Sicherheit – 22.10.2026

**Ausgangspunkt:** Entwicklungs-HEAD `4c30d1fb24780507cc140e8b753c2bcbe0d86873`. **Codecommits:** [`8ae7f934`](https://github.com/theonix77/meshcore-hessen_analizer/commit/8ae7f934c0cd95b4b88a74c2f3a1a9907d8996dd), [`e5470f19`](https://github.com/theonix77/meshcore-hessen_analizer/commit/e5470f1986afdbc638f5130d97f24833c6a2d2e4), [`661ab7c9`](https://github.com/theonix77/meshcore-hessen_analizer/commit/661ab7c91c4b1f39102c02dab5e024caf6dbddff).

**Restore-CLI:** `backend/database_cli.go` übergab einen SHA256-geprüften SQL-Dump ohne `--binary-mode` an den nichtinteraktiven MariaDB-Client. Der Client kann ohne diesen Schalter zusätzliche Kommandos wie `source` oder `system` im Eingabestream auswerten (vgl. offizielle MariaDB-CLI-Dokumentation). Der Restore ruft jetzt `restoreMariaDBArgs` mit `--defaults-file` an erster Stelle und `--binary-mode` auf; `DELIMITER` und Zeichensatzdirektiven bleiben möglich. **Keine** Änderung der Restore-Zielregeln, DB-Rechte, Manifest-/Snapshot-/SHA256-Prüfungen. `backend/restore_client_args.go` und `_test.go` prüfen die Argumente ohne MariaDB-Abhängigkeit. **Getestet:** Go 1.23.2, `GO111MODULE=off go test -race -count=1 -v` **PASS** und `go vet` **PASS**; Git-Blobs `25454d020609d2a023e691cf969b921a72ad3235` / `bc7b0616a6fa2c2012affc814d496a7706193232` stimmen bytegenau. Die tatsächliche MariaDB-11.4-CLI-Ausführung bleibt offen.

**OTP-Parallelitätsregression:** `backend/auth_test.go` enthält jetzt `TestConcurrentOTPVerificationSingleSession`. Acht gleichzeitig gestartete Verifikationen derselben gültigen Challenge müssen **genau eine** erfolgreiche Antwort und **genau eine** Adminsession ergeben; anschließend darf keine nutzbare Challenge existieren. Die vorhandene atomare OTP-Verifikation wurde **nicht** umgeschrieben. Der Test ist **noch nicht ausgeführt**; dafür fehlen die echte MariaDB-Testdatenbank, vollständiger privater Checkout und vorgeschriebene Go-Version.

**Logout-Fehler:** `backend/auth.go` ignorierte den SQL-Fehler bei `DELETE FROM admin_sessions` und gab trotzdem `logged_out` zurück. Bei einem Fehler zwischen der vorangehenden Sessionprüfung und dem DELETE konnte der Token serverseitig weiter gültig bleiben. Jetzt wird in diesem Fall **503** statt falschem Erfolg ausgegeben. `backend/logout_session.go` und `_test.go` prüfen fünf Fälle (normale Löschung, bereits widerrufen, DB-Ausfall, nil-Resultat, RowsAffected-Fehler). **Getestet:** Go 1.23.2, `go test -race` und `go vet` **PASS**, Git-Blobs `fe33867430aad91829366dde1261a04a0b5fb0f9` / `0171963bc30581e9337a0bf37f37b9da37f86e47` byteidentisch.

**Abnahmegrenzen und CI:** Kein vollständiger Go-1.26.9-Build oder `go test -race ./...`; kein Docker/MariaDB 11.4; keine echte OTP-Parallelitätsprüfung, Restore-Syntax-/CLI-Integration oder KeyHelp-/XAMPP-/Hardwareabnahme. Lokale Testumgebung Go 1.23.2, Node 22, kein kompletter privater Checkout, Netzwerkauflösung für GitHub/Go-Module nicht möglich. [GitHub-Actions 39819950502](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39819950502): `frontend`, `backend`, `compose-tls` scheiterten jeweils **vor Schritt 1**; Annotationstexte nicht verfügbar, Ursache unbekannt. Keine Runner-Neustarts, Tests abgeschaltet oder Produktivsysteme verändert. `main` unverändert, PR #4 Draft; **R1 nicht freigegeben**.

## R1 MariaDB-Anwendungsrechte / reale CRUD-Abnahme vorbereitet – 22.10.2026

**Ausgangs-HEAD:** `9179862a3194da3912a0f84fa53383d9795dc839`; bestehende MariaDB-TLS-, Compose-, Admin-/Backup-/Restore-Korrekturen unverändert erhalten.

**Nachweisbarer Fehler in der bestehenden Testprüfung:** `backend/compose_tls_live_test.go` prüfte `SHOW GRANTS` bislang anhand einiger Teilstrings. Selbst zusätzliche Schema-Rechte wie `EXECUTE` und `TRIGGER` wurden damit nicht zuverlässig zurückgewiesen, außerdem war das Vorhandensein aller für die Anwendung nötigen Rechte nicht gewährleistet. **Commit [`7667345a`](https://github.com/theonix77/meshcore-hessen_analizer/commit/7667345ab918ec55e43c2169829b1a746e2d0016):** `backend/app_grants.go` validiert jetzt die effektiven Grants streng gegen **SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES** im Schema `analyzer`. Harmloses globales `USAGE` ist gestattet, fehlende benötigte oder zusätzliche Rechte, Rollen, andere Schemata, `DROP`, `ALL PRIVILEGES` und `GRANT OPTION` werden abgewiesen. `backend/compose_tls_live_test.go` benutzt diese Funktion direkt nach `SHOW GRANTS`. Die produktive Rechtevergabe und laufende DB werden dadurch **nicht verändert**, es ist eine schärfere Abnahmekontrolle.

**Tatsächlich ausgeführt:** Exakte committed Quell- und Testblobs `backend/app_grants.go=32b349bbb1ee804c9f8f5bb2cd15c926bd6bed55` und `backend/app_grants_test.go=3e66e3ad2206a82523779cf41daa0305a3aa4683` mit **Go 1.23.2** als isoliertes Modul: `GO111MODULE=off go test -race -count=1 -v app_grants.go app_grants_test.go` **15 Tabellenfälle PASS**, `GO111MODULE=off go vet app_grants.go app_grants_test.go` **PASS**. Beide Quelldateien stimmen bytegenau mit den Git-Blob-SHAs überein.

**Noch fehlender Pflichtnachweis – Commit [`7dad3d40`](https://github.com/theonix77/meshcore-hessen_analizer/commit/7dad3d40f15cfd43392673943e4fd49d6b210ca7):** `TestComposeApplicationCRUD` im bereits vorhandenen `backend/compose_tls_live_test.go` prüft die **tatsächlichen** Rechte für INSERT → SELECT → UPDATE → DELETE am vorhandenen `service_events`-Schema über den verifizierten TLS-Connector. Alle Schreibvorgänge erfolgen in **einer ausdrücklich zurückgerollten Transaktion**. Der Test ist ausschließlich im isolierten `ANALYZER_COMPOSE_TLS_TEST=1`-Profil aktiv, nicht in produktiven Systemen. Er ist im Repository vorhanden, wurde aber **mangels Docker, MariaDB 11.4, vollständigem Checkout und Go 1.26.9 noch nicht ausgeführt**. Der bloße Go-Pure-Test ersetzt ihn nicht.

**Umgebung und CI:** Lokal nur Go 1.23.2/Node 22; `GOTOOLCHAIN=go1.26.9` konnte wegen nicht auflösbarem `proxy.golang.org` nicht heruntergeladen werden. `git ls-remote github.com` scheiterte an DNS, kein vollständiger privater Checkout, Docker/Podman fehlen. [Actions 39806146681](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39806146681) und [Actions 39806518518](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39806518518) schlugen erneut mit **null Steps in frontend/backend/compose-tls** fehl. Der Job-Log-Abruf liefert `BlobNotFound` (404); die Check-Run-Annotations-API ist über die GitHub-App nicht verfügbar (400). **Ursache nicht nachgewiesen.** Keine Workflowänderungen, keine Reruns, keine erweiterten Zugriffsrechte.

**Abnahmegrenzen:** Original-Backend-Build, `go mod download`, `go test -race ./...`, Go Vet/Build unter Go 1.26.9, echte MariaDB-/TLS-/Migration-/CRUD-/Restore-/OTP-Tests sowie Frontend/Playwright/XAMPP/KeyHelp/Hardware bleiben offen. PR #4 bleibt Draft, `main` unverändert. **Keine R1-Freigabe.**

## R1 – Restore-Timeout gilt jetzt auch für die SHA256-Snapshot-Kopie (22.10.2026)

**Ausgangs-HEAD:** `da27fe0f4f930afa242a35a6cb478dd73504641d`. **Fix-Commit:** [`3e81d3c9`](https://github.com/theonix77/meshcore-hessen_analizer/commit/3e81d3c9e7a2f63ca419b61ce79be4eb37cb8897). Der bestehende fünfminütige `databaseTool`-Kontext begrenzte zwar den externen `mariadb`-Prozess, aber die davor ausgeführte `copyVerifiedRestoreSnapshot`-Kopie ignorierte Abbruch und Deadline. Bei großen/langsamen lokalen Dumps konnte die aufwendige Kopie trotz abgelaufenem Restore-Limit weiterlaufen.

**Korrektur:** `backend/restore_hash.go` akzeptiert über `copyVerifiedRestoreSnapshotContext` den existierenden `context.Context` und überprüft Abbruch vor dem Beginn, vor/nach Dateileseschritten sowie nach der Kopie. Länge und SHA256 bleiben unverändert zwingend; kein teilweise kopierter Snapshot wird zur Ausführung freigegeben. Die bestehende Kontext-unabhängige Hilfsfunktion wird für Altaufrufe/Testkompatibilität erhalten. `backend/restore_snapshot.go` reicht den Kontext durch die Snapshot-Erstellung; `backend/database_cli.go` verwendet dafür denselben fünfminütigen Restore-Kontext wie die Datenbankoperation. Ein abgebrochener Kopierversuch durchläuft weiterhin die bestehende temporäre Datei-/Verzeichnisbereinigung. Die Prüfung ist kooperativ zwischen I/O-Leseoperationen; ein innerhalb des Betriebssystems blockierender Leseaufruf kann dadurch nicht unmittelbar unterbrochen werden.

**Nachweis:** `backend/restore_hash_test.go` ergänzt drei Fälle: **vor Start abgebrochen**, **während Lesezugriff abgebrochen** und **größere intakte Snapshot-Kopie**. Die sechs bisherigen Hash-/Längen-Negativ-/Positivfälle bleiben erhalten; zusätzlich besteht der Lesefehlerfall. Aus den neuen Commit-Blobs `backend/restore_hash.go=b1b556d921160403f129372d19439452138fb682` und `backend/restore_hash_test.go=1ac1b6eb4fa1fd934fe747e4937cc5eee71b9c88` wurden **byteidentische lokale Kopien** mit `GO111MODULE=off go test -race -count=1 -v restore_hash.go restore_hash_test.go` geprüft: alle **9 Tabellen- und Abbruchfälle plus Fehlerfall PASS**. `GO111MODULE=off go vet` für beide Dateien PASS. Go **1.23.2**, nicht 1.26.9. Geänderte `restore_snapshot.go`/Test-Aufrufstellen mit `gofmt -e -d` syntaktisch geprüft, **nicht** vollständig als Go-1.26.9-Backend kompiliert oder an echter MariaDB 11.4 ausgeführt. Container hat keinen Docker und keinen kompletten privaten Git-Checkout; HTTPS-Git-Zugriff scheitert an DNS.

**GitHub Actions:** [Lauf 39801449744](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39801449744) für diesen Codecommit: `frontend`, `backend`, `compose-tls` erneut jeweils `failure` bei **null ausgeführten Schritten**; je zwei Check-Run-Fehlerannotationen, deren konkreter Inhalt über den vorhandenen GitHub-Connector nicht auslesbar ist. Infrastrukturursache weiterhin unbekannt, keine Reruns/Workflow-Umgehungen.

**Offene Freigabe:** vollständiger Go-1.26.9-Build, Race/Vet und Sicherheitstests aller Backendmodule; echter Restore-Snapshot-/OTP-Parallelitätstest an MariaDB 11.4; Frontend/Vitest/Playwright/XAMPP/KeyHelp/USB/BLE/Funk. `main` unverändert, PR #4 Draft, kein Merge/Produktiveingriff und keine R1-Freigabe.

## R1 – Restore-Snapshot und Login-OTP-TOCTOU: Code- und Teststand 22.10.2026

**Geprüfter Ausgangs-HEAD:** `c82784976106808809a474b550926a87cd524fc6` (entfernte unbenutzte `allowedScope`-Variable aus früherer Restore-Korrektur). **Aktuelle Codecommits:** [`8cd2f958`](https://github.com/theonix77/meshcore-hessen_analizer/commit/8cd2f95850a79cbb9e72605f1445d0aa635b612b) und [`d467ffb9`](https://github.com/theonix77/meshcore-hessen_analizer/commit/d467ffb971479918489f3e82ebb76dd1f44c4573). `main` bleibt unberührt; PR #4 Draft.

**Reproduzierbarer Restore-Integritätsfehler:** Die vorhandene `databaseTool("restore", ...)` öffnete eine beliebige absolute SQL-Datei und übergab sie dem externen `mariadb`-Client, ohne das bereits von der Backup-Erstellung erzeugte `.meta.json`-Manifest und dessen SHA256-Wert zu kontrollieren. Eine nachträglich manipulierte Dump-Datei wäre trotz eingeschränkter Ziel-DB-Rechte nicht vor der SQL-Ausführung abgewiesen worden. Jetzt verlangt `backend/restore_snapshot.go` eine reguläre private SQL-Datei im ausdrücklich konfigurierten Backupverzeichnis, ein gültiges Manifest, passende Dateidentität/Rechte und SHA256 über **die exakt kopierten Bytes**. Für die Ausführung wird eine temporäre SQL-Snapshotdatei in einem neuen privaten Verzeichnis angelegt; nach der Kopie sind Änderungen am ursprünglichen Dateipfad wirkungslos. Die Aufräumroutine schließt die Datei und löscht nur den eigenen Snapshot. Die vorhandenen `*_test`/`*_restore`-Zielregeln sowie MariaDB-`SHOW GRANTS`-Restriktionen bleiben erhalten. Die CLI führt SQL erst nach erfolgreicher vollständiger Snapshot-Prüfung aus.

**Kompatibilitätsgrenze:** **Ältere SQL-Dumps ohne gültiges privates `.meta.json` dürfen nicht mehr direkt restauriert werden**, auch wenn der Dateiname passend ist. Kein automatisches Nachsignieren, Ausführen oder Erzeugen eines Manifests für unbekannte oder ungeprüfte Altdumps. Bestehende alte Backups werden nicht gelöscht. Eine später gewünschte Legacy-Migration erfordert eine getrennte, dokumentierte manuelle Betreiberprüfung und sichere Herkunftskontrolle. Die SHA256-Sidecar-Datei bleibt eine **Integritätsprüfung, keine digitale Authentizitätssignatur und keine SQL-Syntaxprüfung**.

**Reproduzierbarer OTP-TOCTOU-Fall:** `backend/auth.go::login` prüfte ein Passwort vor der DB-Transaktion gegen `password_hash`, sperrte die zugehörige Admin-Zeile anschließend jedoch nur per `SELECT id ... FOR UPDATE`. Zwischen den beiden Operationen konnte eine Passwort-/E-Mail-Änderung committen; der Login hätte dann eine *neue* OTP-Challenge aus dem früher geprüften Kontostand angelegt. Jetzt werden `email`, `password_hash` und `active` in der **gesperrten** Zeile erneut abgeglichen; Stale-Login-Kontext oder deaktiviertes Konto -> generische Login-Ablehnung, **keine OTP-Challenge und keine Adminsession**. Die vorhandenen Argon2id-, HMAC-, OTP-Versuchs-/Ablauf-, Session- und Rechtekontrollen bleiben bestehen. `backend/login_snapshot_test.go` enthält Positiv-/Negativfälle zu Konto-/Hash-/Mailwechsel.

**Tatsächlich ausgeführt in diesem Entwicklungsabschnitt:** `backend/restore_hash.go` (Git-Blob `8267e7649fd490a4891a3edf26203149f132d4c5`) und `backend/restore_hash_test.go` (`8ce051489ea7997afec7b339ba3670b31f9c5575`) wurden als **byteidentische Originaldateien** mit lokalem Go **1.23.2** über `GO111MODULE=off go test -race -count=1 -v` ausgeführt: **6 subtests PASS plus I/O-Fehlerfall PASS**, `go vet` PASS. `backend/login_snapshot.go` (`5d64314052be089c3bf2f8751b5083a4d71f8f94`) und `backend/login_snapshot_test.go` (`55fa49a12ff5f3f27f92155d83d6ad9536b7843d`): **6 subtests PASS**, Race Detector/Vet PASS. `backend/restore_snapshot.go` (`9898df51f49b2913c8d28ae6d7cf5c8635f5a583`) und zugehöriger Integrationstest (`81f184edb0a7bea1300990aade3bfe750aaff33d`) wurden bytegenau kopiert und mit `gofmt -e -d` **syntaktisch geparst**. **Nicht ausgeführt:** echter `os.OpenRoot`-Test (lokales Go 1.23.2 hat `os.OpenRoot` nicht), vollständiger Go-1.26.9-Build, MariaDB-/Docker-Integration, tatsächlicher SQL-Restore, Login-/OTP-Datenbank-Parallelitätstest, npm-/Playwright-Suite oder reale Funk-/Server-Abnahmen.

**CI-/Testumgebungsgrenze:** Voriger GitHub-Lauf [39790679888](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39790679888) (Ausgangscommit) scheiterte in `frontend`, `backend` und `compose-tls` vor Schritt 1. Keine vollständige private Arbeitskopie oder Go 1.26.9 in der isolierten Containerumgebung; HTTPS-Checkout scheitert an DNS. Die CI-Läufe für die neuen Codecommits müssen auf ihren tatsächlichen Endstatus geprüft werden. Check-Run-Annotationen über die verbundene GitHub-App nicht zugänglich; keine Fehlerursache ohne Betreiberbeleg behaupten, keine Reruns oder Workflow-Umgehungen.

**Abnahme:** Echtzeit-Zugriffe, transaktionale MariaDB-/OTP-/Restore-Wiederherstellungs- und vollständige UI-/Backendmatrix offen. Keine Produktivänderung, kein Merge, keine MQTT-/Observer-/Pi-Aktivierung. **R1 nicht freigegeben**.

## R1 Backup-Integrität und Restore-Rechte – 22.10.2026

**Verifizierter Ausgangspunkt:** `37bdd790902d2ac203a7ccf4c42bffbdafd2ef4f`. Bestehende Sicherheitsmechanismen für private Dateien, Symlink-Prüfung, SHA256, Auth/RBAC/Step-up, dedizierte Restore-Datenbank und MariaDB-TLS bleiben erhalten. **Codecommits:** [`d870db54`](https://github.com/theonix77/meshcore-hessen_analizer/commit/d870db54cb2df29a28f0464fe066eca646a87385) und [`c264a02a`](https://github.com/theonix77/meshcore-hessen_analizer/commit/c264a02ab56766279eafa51183ae425c58d97fd2).

**Nachgewiesene Abweichung 1 – unvollständig geprüftes JSON-Manifest:** `backend/backup_manifest.go::parseBackupManifest` verwendete ein einzelnes `json.Decoder.Decode(&meta)`. Ein gültiges JSON-Manifest mit anschließendem **zweiten JSON-Objekt oder beliebigem Text** wurde bereits als gültiger Manifestwert akzeptiert; das Verhalten wurde lokal anhand der gleichen Standardbibliothek tatsächlich reproduziert. `backend/manifest_json.go` erzwingt jetzt **genau einen vollständigen JSON-Wert**, optional nur JSON-Whitespace danach. Ein zusätzlicher Decode-Aufruf muss EOF liefern. `backend/backup_manifest_test.go` enthält eine Integrationstest-Erweiterung, die eine zunächst gültige, dann um Fremddaten erweiterte Sidecar-Datei ablehnt und das Original anschließend weiterhin akzeptiert.

**Nachgewiesene Abweichung 2 – zu breite Restore-Berechtigungen:** `backend/database_cli.go::verifyRestorePrivileges` prüfte bisher im Wesentlichen nur, ob ein `SHOW GRANTS`-Eintrag auf die passende `*_test`-/`*_restore`-Datenbank zeigte. Damit passierte selbst `GRANT ALL PRIVILEGES ON \`analyzer_restore\`.*` (ohne GRANT OPTION) diese Sicherheitsgrenze. Die bisherige Bool-Bedingung wurde mit repräsentativen GRANT-Zeilen reproduziert. `backend/database_restore_grants.go` erlaubt jetzt nur `USAGE` global und **explizit benannte, bekannte** SELECT/INSERT/UPDATE/DELETE/CREATE/ALTER/INDEX/REFERENCES/DROP/LOCK TABLES-Rechte auf dem genau angegebenen isolierten Schema. `ALL PRIVILEGES`, EXECUTE, TRIGGER, FILE, globale oder fremdschematische Rechte, Rollen und GRANT OPTION werden abgewiesen. Das bestehende Restore-Ziel- und Bestätigungsmodell bleibt unverändert. Mit strengeren Grants sind abweichende MariaDB-Installationen separat zu prüfen; keine automatischen Privilegienerweiterungen.

**Tatsächlich ausgeführt und mit GitHub-Blobs verifiziert:** `manifest_json.go` `3c0564c35521efe9dd6c1eff733cd9e52f7bddde` + `manifest_json_test.go` `a67e6d32c3b2d8084932d457aa73c16fc1233a03`, `GO111MODULE=off go test -count=1 -race -v`: **7 Fälle PASS**, `go vet` PASS. `database_restore_grants.go` `0f8531eeea2ceccbbe586c26ebe6dfdcf651bf57` + `database_restore_grants_test.go` `2a401edc63aa4c2f2c3ab3780c94312816209a9d`: **12 Fälle PASS**, `go test -race` und `go vet` PASS. Laufzeit Go **1.23.2**, nicht die Projekt-Go-1.26.9-Version. **Nicht ausgeführt:** das umgebende `backup_manifest.go`/die vollständige `backup_manifest_test.go`-Integration mit `os.OpenRoot`, `database_cli.go` mit echter MariaDB-11.4-Verbindung und die vollständige Frontend-/Backend-/Browser-Testmatrix. Keine echte Datenbank-/Restore-Ausführung durch diesen Isolattest, kein Go-1.26.9-Abnahmenachweis.

**CI:** Code-Fix-Lauf [39783219707](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39783219707): Frontend, Backend und `compose-tls` jeweils `failure` bei **0 ausgeführten Testschritten**; vorheriger Lauf [39782471538](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39782471538) ebenfalls jeweils 0 Schritte. Check-Run-Annotationen für den aktuellen Lauf bleiben über den autorisierten Connector unzugänglich; die Ursache ist **unbekannt**. Keine Rerun-Schleifen, Workflow-Abschwächungen oder erweiterten Repositoryrechte. Für vollständige Abnahme sind die exakten Annotationstexte und eine mit den vorgeschriebenen Versionen ausgestattete vollständige Arbeitskopie erforderlich.

**Abnahmegrenzen:** Ein SHA256-Sidecar bleibt **keine** digitale Signatur oder SQL-Syntaxprüfung. Ein SQLite-/MariaDB-freier Unit-Test kann weder Restore-Ausführbarkeit noch Rechtevergabe auf dem tatsächlichen DB-Server beweisen. Sicherheitsprüfung von Symlink-/TOCTOU-Risiken, Windows-ACLs, echten Backup-/Restore-Zyklen und KeyHelp-/XAMPP-/SMTP-/Funkbetrieb weiterhin getrennt offen. Keine Produktivsysteme, Webseiten, Observer/MQTT/Pi, bestehende Docker-Volumes oder `main` verändert; PR #4 bleibt Draft, **R1 nicht freigegeben**.

## R1 Backup-Verzeichnisrechte – verifizierter Fix vom 22.10.2026

**Ausgangs-HEAD:** `55d74ca70ea0412d6671cbb959ce3a412c0b2522`. **Codecommit:** [`748f35fe`](https://github.com/theonix77/meshcore-hessen_analizer/commit/748f35feb97b1f034f7924fb0897b6a8983d51e9).

**Reproduzierter Befund:** `backend/admin_backups.go::privateBackupRoot` kontrollierte die Unix-Berechtigungen des Backup-Verzeichnisses zuvor mit `mode & 0027`. Diese Maske lässt das **Gruppen-Lesebit `0040`** unbemerkt zu, weshalb das Verzeichnis mit `0740` akzeptiert wurde; Gruppenmitglieder können darin bereits Dateinamen auflisten. Das widerspricht einer privaten Betreiberablage. `0750` wurde ebenfalls zu Unrecht von der ursprünglichen Maske akzeptiert, obwohl die Gruppe Zugriff erhalten kann.

**Korrektur:** `privateBackupRoot` verwendet `privateBackupDirModeAllowed`, die auf Unix **alle** Gruppen-/Fremdrechte per `mode.Perm()&0077==0` ablehnt. `backend/backup_dir_permissions.go` und `backend/backup_dir_permissions_test.go` enthalten eine bewusst isoliert ausführbare Sicherheitsregel mit neun Testfällen. `backend/admin_backups_test.go` prüft außerdem, dass die tatsächliche Backup-Katalog-API `0740`, `0750` und `0755` zurückweist; die vorhandenen Pfad-, Manifest-, CSRF- und Download-Tests bleiben unverändert erhalten. Für Windows gelten weiterhin separate Betriebssystem-/ACL-Abnahmegrenzen, nicht die Unix-Modemaske.

**Tatsächlich ausgeführt:** Die zwei isolierten Dateien wurden lokal **vor dem Commit** mit `GO111MODULE=off go test -race -v -count=1 backup_dir_permissions.go backup_dir_permissions_test.go` und `GO111MODULE=off go vet backup_dir_permissions.go backup_dir_permissions_test.go` unter Go **1.23.2** ausgeführt: **9 positive/negative Tabellenfälle bestanden**, Race Detector und Vet ohne Fehler. Git-Blobs sind mit dem Commit byteidentisch: `c46a721996c1981313112d6b83266909464569bf` und `13951d61d2f6055f26c5853c202cd6533f35dc44`. **Nicht ausgeführt:** die vollständige `admin_backups_test.go`-Integration mit Go 1.26.9, MariaDB 11.4, Go-/Frontend-/Browser-Gesamtsuite sowie reale Server- und Backup-/Restore-Abnahmen.

**CI:** [39773496898](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39773496898), `frontend`, `backend`, `compose-tls` erneut je `failure` bei **0 Schritten**. Fehlerannotationen via GitHub-App nicht auslesbar; **kein fachlicher Test gestartet, Ursache unbekannt**. Keine Workflows deaktiviert, keine Rechte aufgeweicht, keine Rerun-Schleife. `main` und Draft-PR #4 unverändert; **R1 nicht freigegeben**.

## R1 Compose-TLS-Funktionsprüfung und separate GitHub-CI (22.10.2026)

**Verifizierter Ausgangs-HEAD:** `16dcdd3746eddf6c3ed4c2998af576183e9974c6` (Draft PR #4, `main` unverändert). Vorhandene TLS-Implementierung, Zertifikatsgenerator, minimaler MariaDB-User und opt-in-Compose-Test bleiben unverändert.

**Ergänzte Regressionen – Commit [`981b4ab9`](https://github.com/theonix77/meshcore-hessen_analizer/commit/981b4ab979618544b22069b50127c934f834ef19):** `backend/compose_tls_live_test.go` muss im echten `mariadb:11.4`-Container neben gültigem TLS-Cipher, untrusted CA, falschem DNS-Host und `SHOW GRANTS` nun (1) `SHOW GLOBAL VARIABLES LIKE 'require_secure_transport'` mit `ON` nachweisen, (2) unverschlüsseltes TCP **aktiv abweisen** und (3) `schema_version=5` mit dem eingeschränkten `analyzer`-Account nach Backend-Migration kontrollieren. `backend/db_tls_test.go` testet außerdem **abgelaufene** CA-signierte Serverzertifikate; die bisherigen positiven sowie negativen Zertifikatstests bleiben bestehen.

**Separater CI-Nachweis – Commit [`f6b4cb24`](https://github.com/theonix77/meshcore-hessen_analizer/commit/f6b4cb2428b7ad680447cadfb34f3d26cc3aa45f):** `.github/workflows/ci.yml` hat jetzt einen unabhängigen Job `compose-tls`, zusätzlich zu den unveränderten Jobs `frontend` und `backend`. `deploy/compose/ci-tls-test.sh` verlangt einen GitHub-Actions-Runner, generiert **ausschließlich zufällige eigene Testpasswörter und eine private 30-Tage-CA**, prüft `openssl verify -verify_hostname db`, startet nur ein zuvor nicht existierendes, mit Run-ID und Attempt eindeutig bezeichnetes Compose-Projekt, testet `/api/health` sowie `docker compose --profile tls-test run --rm tls-test`. Ein Exit-Trap entfernt ausschließlich dieses frisch erzeugte Compose-Projekt mitsamt seinen temporären Volumes und CA-Dateien. Ein möglicherweise bereits existierendes gleichnamiges Projekt wird **nicht überschrieben oder gelöscht**. Keine produktiven Secrets, kein zusätzlicher GitHub-Token-Scope, keine Deaktivierung bestehender Tests.

**Tatsächlich ausgeführt:** Die Go-Quelldateien `backend/db_tls.go` und `backend/db_tls_test.go` wurden als **byteidentische Git-Blob-Kopien** verifiziert (`07ca6609a89308b239acd1096952877cfefafcc8`, `15216eba7a872f10897eef35e4f6d434e80fc0a9`). `GO111MODULE=off go test -race -count=1 -v db_tls.go db_tls_test.go`: **2 Testfunktionen PASS** (gültiger TLS-Handshake, fremde CA, falscher DNS-Host, ungültiger/fehlender CA-Pfad, abgelaufenes Zertifikat). `GO111MODULE=off go vet db_tls.go db_tls_test.go`: **PASS**. Go-Version der lokalen Umgebung **1.23.2**, nicht 1.26.9. Der neue Live-Test `compose_tls_live_test.go` wurde ebenfalls bytegenau aus GitHub übernommen (Blob `f44c26c90db6f213a22f46f208c325e24e9c93df`), mit `gofmt -e -d` **syntaktisch geparst**, aber **nicht gegen den MySQL-Treiber oder MariaDB ausgeführt**. Das byteidentisch kopierte CI-Skript `ci-tls-test.sh` (Blob `c27e3be1eb8b73082109f0de44ee1700b312316a`) hat `bash -n` **bestanden**. Diese Einzelprüfungen ersetzen weder einen Docker-Start noch die vollständige Go-/MariaDB-/Frontend-/Browser-Testmatrix.

**Unveränderte reale Blockade:** In der Testumgebung keine Docker-/Podman-Installation, kein vollständiger privater Checkout, kein MariaDB-11.4-Container, Go nur 1.23.2, Node nur 22. [Actions-Run 39768481677](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39768481677): **alle drei Jobs** `frontend`, `backend`, `compose-tls` scheitern **vor Schritt 1** (je 0 Steps, je 2 unbekannte Check-Run-Annotationen). Diese CI-Ausgänge belegen ausdrücklich **keinen** fehlgeschlagenen fachlichen TLS-Test. Der berechtigte Betreiber muss die genauen Annotationstexte im GitHub-Webinterface liefern; kein Rerun ohne Ursachenkenntnis.

**R1-Freigabegrenze:** Docker-Compose-Start, TLS-Cipher/Transportzwang/CA-Negativprüfung an echter MariaDB, eingeschränkte Grants/Migrationen, Admin/OTP/RBAC, Restore, Frontend, XAMPP, KeyHelp, SMTP und reale Funk-/USB-/BLE-Abnahme bleiben offen. Keine Produktivänderung, kein Merge, PR #4 bleibt Draft. **R1 nicht freigegeben.**

**Zusätzlicher Entwicklungscommit [`a8a2d3c2`](https://github.com/theonix77/meshcore-hessen_analizer/commit/a8a2d3c22baf0662fb87d2c8eb39f9b8f8631bb1):** Der opt-in Compose-TLS-Test prüft mit `SHOW GRANTS` jetzt auch die **tatsächlichen** Privilegien des angemeldeten MariaDB-Users. Globale Rechte, `ALL PRIVILEGES`, `DROP`, `GRANT OPTION` und Fremdschemata führen zum Fehlschlag. Damit werden falsch konfigurierte persistente Altvolumes nicht stillschweigend als sicher akzeptiert. **Dieser Test wurde mangels Docker nicht ausgeführt**; die Prüfung im laufenden Container und von MariaDB 11.4 steht ausdrücklich aus.

**CI-Nachweis zum Codecommit:** [39764419511](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39764419511), Frontend `119776204593` und Backend `119776204917` sind `failure` mit jeweils **0 Testschritten**. Keine belastbare Runner-Ursache feststellbar.

## R1 Docker Compose / MariaDB-TLS – Korrektur 22.10.2026

**Beginn:** `440f69c3208f4b9a65544724723b8e506f9f29ca`. Nachgewiesener Konflikt: `compose.yaml` enthielt `DB_HOST=db`, `DB_TLS_MODE=disabled`, `ANALYZER_CONTAINER_BIND=1`. Seit Fix `461ea37b` verbietet `mysqlConfig` unverschlüsseltes Netzwerk-TCP zu `db` zurecht. Der bisherige Compose-Start war mit dem neuen Code daher nicht möglich.

**Umsetzung auf dem Entwicklungsbranch:** `backend/store.go` übernimmt über `DB_TLS_CA_FILE` ein streng verifiziertes `tls.Config` (Chain + `ServerName=DB_HOST`, TLS >=1.2, niemals `InsecureSkipVerify`) und eröffnet die MySQL-Verbindung direkt mit `mysql.NewConnector(cfg)`, damit die individuelle CA nicht beim `FormatDSN`-Umweg verloren geht. `DB_TLS_MODE=disabled` bleibt ausschließlich für Loopback und verwirft gleichzeitig gesetzte CA-Datei. Fehlende, relative oder ungültige CA-Dateien erzeugen eine verständliche Fehlermeldung ohne Klartext-Fallback. `backend/db_tls.go` und `backend/db_tls_test.go` testen den Validierungsweg. `backend/store_security_test.go` prüft reale `mysqlConfig`-Konfigurationen einschließlich `ANALYZER_CONTAINER_BIND=1`.

**Neue Compose-Lösung:** `compose.yaml` verwendet `DB_TLS_MODE=required` und `DB_TLS_CA_FILE=/run/meshcore-db-tls/ca.crt`, Server `mariadbd --require-secure-transport=ON`, eigene lokale 30-Tage-CA mit DNS-SAN `db`, keine deaktivierte Hostnamenprüfung. `deploy/compose/generate-tls.sh` erzeugt diese Materialien **nur lokal**; die private CA-Signierschlüsseldatei bleibt außerhalb sämtlicher Container. `deploy/compose/db-entrypoint.sh` kopiert ausschließlich die drei benötigten DB-Zertifikatsdateien in einen eigentümergeschützten Laufzeitordner. `.local-compose-tls/` wird durch `.gitignore` sowie `.dockerignore` vom Repository und Docker-Build-Kontext ausgeschlossen; das Backend bindet nur die öffentliche CA ein. MariaDB hat nur das interne Netz, ohne öffentlichen Hostport; Backend hat zusätzlich ein getrenntes Ausgangsnetz (SMTP). `deploy/compose/least-privilege.sql` reduziert bei **neuem, leerem Volume** die MariaDB-User-Rechte auf das Analyzer-Schema und die für Migration/CRUD nötigen Operationen; bestehende Volumes müssen separat überprüft werden. `backend/compose_security_test.go` enthält statische Schutzbedingungen. Eine opt-in Testservice-Konfiguration `tls-test` und `backend/compose_tls_live_test.go` prüfen im **tatsächlichen Docker-Netz** einen nichtleeren `Ssl_cipher`, korrekten Hostnamen und fremde CAs – sie wurden noch nicht ausgeführt. Anleitung: `deploy/compose/README.md`.

**Tatsächlich ausgeführt in isolierter lokaler Umgebung:** Go **1.23.2** (nicht die Projekt-Go-1.26.9-Version), eigenständiger Standardbibliotheks-CA/TLS-Handshake-Test `GO111MODULE=off go test -race -count=1` und `go vet` **bestanden**, einschließlich korrekter Zertifikatskette, falschem DNS-Namen, fremder CA sowie fehlender/ungültiger CA-Datei. Die lokalen Testkopien bilden das neue Verfahren ab; sie sind **kein** vollständiger, byteidentisch ausgecheckter Repository-Test. Außerdem wurden Zertifikate mit OpenSSL nach denselben signierenden Befehlen wie im neuen Skript erstellt: `openssl verify -CAfile ... -verify_hostname db` **bestanden**; falscher Host und untrusted root **abgelehnt**. **Nicht ausgeführt:** der komplette committed Go-Testbaum, echte Docker-/MariaDB-11.4-Container, `tls-test`-Service, MariaDB-Grant-Überprüfung, migration/OTP/RBAC/Backup/Restore, Node-24-/Vitest-/Playwright-Tests, XAMPP/KeyHelp/SMTP/PC-Node/realer Funk. **Keine vollständige CI-/R1-Abnahme**.

**Commits:** `305aaf8d` (CA-gebundener Go-Client), `e42bc5e1` (TLS-Compose und Grants), `ddc4fa08` (SMTP-Netz), `95009d43` (CA/TLS-Regressionen), `6e5a0242` (Compose-Anleitung und statische Regression), `127e1a79` (opt-in Live-TLS-Test), `75b729f2` (sicherer Docker-Build-Kontext).

**CI-Status:** [Run 39763871299](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39763871299) ist fehlgeschlagen: Backend `119774391286`, Frontend `119774391730`, je **0 ausgeführte Schritte**. Annotationsursache über den vorhandenen GitHub-Zugriff unbekannt. Keine Workflow-Abschwächungen, Rerun-Schleifen, Rechteausweitungen oder produktiven Änderungen. **R1 bleibt Draft und nicht freigegeben.**

## R1 – DB-TLS-Transportgrenze / Admin-Sicherheitsprüfung (22.10.2026)

**Code-HEAD:** [`461ea37bd495a60ca98bf8debcdb6d1a3ca8281f`](https://github.com/theonix77/meshcore-hessen_analizer/commit/461ea37bd495a60ca98bf8debcdb6d1a3ca8281f). `main` und das Draft-Stadium von PR #4 bleiben unverändert.

**Nachgewiesener Konfigurationsfehler:** `backend/store.go::mysqlConfig` erlaubte vorher `DB_TLS_MODE=disabled` auch für einen *entfernten* `DB_HOST`, sofern die **davon unabhängige HTTP-Listen-Option** `ANALYZER_CONTAINER_BIND=1` gesetzt war. Damit konnte der Go-MySQL-Client Zugangsdaten über unverschlüsseltes TCP zu einem externen Datenbankhost senden. `ANALYZER_CONTAINER_BIND` ist keine Sicherheitsprüfung für die DB-Verbindung. Der Code erlaubte z. B. `DB_HOST=192.0.2.25`, `DB_TLS_MODE=disabled` und `ANALYZER_CONTAINER_BIND=1`.

**Korrektur:** `mysqlConfig` akzeptiert `disabled` nur noch mit dem strikt geprüften Host `localhost` oder einer tatsächlichen IP-Loopback-Adresse. Die neue Hilfsfunktion `unencryptedDatabaseHostAllowed` in `backend/db_transport_policy.go` ist unabhängig von der HTTP-Bind-Option und prüft mit `net.ParseIP(host).IsLoopback()`. Ferne Adressen und Docker-Netzwerk-Hostnamen benötigen weiterhin `DB_TLS_MODE=required` mit dem bestehenden MySQL-Treiber-TLS-Check. Für isolierte lokale XAMPP-/MariaDB-Tests bleibt `127.0.0.1` mit `disabled` zugelassen. Produktivkonfigurationen **nicht** automatisch verändern; vor dem Deployment die reale TLS-DB-Verbindung überprüfen.

**Testdateien:** `backend/db_transport_policy_test.go` (14 Tabellenfälle einschließlich IPv4/IPv6, entfernten Netzen, gefährlichen Namensvarianten) sowie `backend/store_security_test.go` (direkte `mysqlConfig`-Regression mit `ANALYZER_CONTAINER_BIND=1`, externem Host und den erlaubten TLS-/Loopback-Fällen). Der bisherige Login/OTP-/Session-/RBAC-/Backupcode wurde nicht verändert.

**Tatsächlich ausgeführt:** Die *exakten committed Dateien* `backend/db_transport_policy.go` und `backend/db_transport_policy_test.go` wurden mit lokal installiertem **Go 1.23.2** per `GO111MODULE=off go test -count=1`, `go test -race -count=1` und `go vet` getestet: **14 Testfälle bestanden; Race-Test und Vet bestanden.** Git-Blob-Hashes der beiden Dateien `249596bf8aec88e6a58194c905f7ca72819abd23` und `00736f023b02220faf7f69739f1cefea7ba722ea`. Nicht ausgeführt: `backend/store_security_test.go` mit echtem `mysqlConfig`, die vollständige Go-1.26.9-Matrix, MariaDB 11.4, Migrationen, RBAC-/SMTP-/Restore-Integration, Node 24/Vitest/Playwright und KeyHelp-/XAMPP-Abnahme.

**CI:** [Actions 39752572777](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39752572777) scheiterte für den Codecommit in **beiden Jobs vor Schritt 1** (je 0 Schritte, je 2 Annotationen; Grund nicht auslesbar). Ein **vollständiger privater commitgebundener Checkout** ist in dieser Umgebung weiterhin nicht lokal testbar. Keine Tests abgeschaltet, kein Rerun, keine Produktivänderung. **R1 bleibt Draft, nicht freigegeben.**

## R1-Sicherheitsprüfung ROUTE-02 / RX-06 – 21.10.2026: Empfangssignal-Kodierung

**Code-HEAD:** [`ef6cd4bbaaad00323d06fd23e7f0c010c6545575`](https://github.com/theonix77/meshcore-hessen_analizer/commit/ef6cd4bbaaad00323d06fd23e7f0c010c6545575) (Commits `5f34ae3d`, `ef6cd4bb`). Ausgangs-HEAD `7f4ef59761e55c21a79969df673b573bcbe9dfcc` wurde vor der Bearbeitung verifiziert. Der bestehende Hash-/Hashbyte-Grenzen-Fix bleibt unverändert: 63 Hashes, max. 64 Pfadbytes, 1/2/3 Byte gewöhnliche Paket-Hashes; Trace-Antworten sind ein *anderes* Protokoll.

**Reproduzierter Fehler:** Im offiziellen [MeshCore-Companion `MyMesh.cpp::logRxRaw`](https://github.com/meshcore-dev/MeshCore/blob/main/examples/companion_radio/MyMesh.cpp) werden `snr * 4` und `rssi` jeweils als `int8_t` übermittelt. `src/node.ts` und `src/recordings.ts` dekodieren SNR folglich nur in **0,25-dB-Schritten**, RSSI als **Ganzzahl**. Der bestehende JSON-Reimport und der öffentliche Metadaten-Export akzeptierten dagegen Werte **innerhalb** ihrer Min-/Max-Grenzen wie `snr=-9.1` und `rssi=-90.5`, obwohl diese aus den dokumentierten Bytes nicht entstehen können. Der vorherige Original-Export wurde mit exaktem GitHub-Blob `80c4c18b36bc8592b22b26cb508f4137727cb3ce` kompiliert; `snr=-9.1` und `rssi=-90.5` wurden tatsächlich unverändert ausgegeben.

**Gezielte Korrektur:** `src/privacy.ts` exportiert SNR nur bei `Number.isInteger(snr*4)` und RSSI nur bei `Number.isInteger(rssi)`; `src/recordings.ts` verwirft unzulässige JSON-Empfangsmesswerte beim Reimport. Die bisherigen physikalischen Grenzwerte bleiben bestehen; gültige alte Viertel-dB-/Ganzzahl-Messungen bleiben kompatibel. `src/privacy.test.ts` und `src/recordings.test.ts` enthalten zusätzliche positive und negative Regressionen. Freitexte und private Paketpayloads bleiben auf den bestehenden Allowlisten ausgeschlossen. Keine Änderung an aktivem Funk-/Companion-Transport, Trace-Tag-Korrelation oder Routing-Hashgrenzen.

**Tatsächlich isoliert ausgeführt:** Die zwei kopierten vollständigen Originalmodule wurden nach Patch mit **exakt** den GitHub-Blobs verglichen: `privacy.ts=6178a66cd4025f92477f4894d54390b546f3b2dc`, `recordings.ts=fc4f54a7d1a3f2ae051dc277b274d9760a211994`. TypeScript **`tsc --strict --target es2022` bestanden** (lokale `node.ts`-Typstubs und für den `recordings.ts`-Import nur minimale `protocol.ts`-Abhängigkeitsstubs). Danach **21 isolierte Export-Assertions** und **91 isolierte Import-/Export-Assertions** bestanden. Die neuen Vitest-Tests im eigentlichen Projekt wurden **nicht** ausgeführt. Die beiden isolierten Ausführungen sind **keine** vollständige Frontend-, Browser-, Node-/Funk- oder Go/MariaDB-Abnahme.

**CI-/Umgebungsblocker:** Auf dem Code-HEAD endet [GitHub Actions 39633582196](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39633582196) mit **Frontend und Backend je 0 Schritten** (Fehler; unbekannte Check-Run-Annotationen). Keine Voll-Vitest-, Playwright-, npm-audit-, Produktions-/XAMPP-Build- oder Go-/MariaDB-Matrix möglich. Weiterhin kein komplettes privat berechtigtes Quell-ZIP für isolierte Gesamtprüfung. `docs/LOKALE_R1_GESAMTPRUEFUNG.md` bleibt die Anleitung. Fehlerannotationen müssen vom Betreiber aus dem GitHub-Webinterface bereitgestellt werden. Keine Workflow-Abschwächung, kein Rerun, keine Produktivdaten.

**Freigabegrenzen:** `main` unberührt, Draft-PR #4 ohne Merge, Observer/MQTT/Pi/Testbot und alle Produktivsysteme unverändert. Reale USB/BLE/Funk-, SMTP-, XAMPP/KeyHelp- und Restore-Abnahme ausstehend. **R1 nicht freigegeben.**

## R1-Regressionsbehebung 21.10.2026 – numerischer Trace-Tag auch bei Archivdaten

**Verifizierter Code-HEAD vor diesem Dokumentationscommit:** `2e5f309a32a02344dc3d36d6408294adbaf0d1db` ([Änderung](https://github.com/theonix77/meshcore-hessen_analizer/commit/2e5f309a32a02344dc3d36d6408294adbaf0d1db)).

**Nachweis am exakten Originalmodul:** Die vor der Korrektur kopierten `src/traceComparison.ts` und `src/provenance.ts` wurden mit `git hash-object` gegen die GitHub-Blobs `404d146415eb1c6b17dce80642280f1fc5e9a451` und `f616fb899e976d8fae5cbf6d15eb243ae082d92d` geprüft. Eine importierte historische Trace-Aufzeichnung mit numerischer Test-ID `17` und abweichendem `reply.tag=18` wurde unzulässig von `structurallyValidTrace` als gültig anerkannt; `compareTraces` meldete sogar `comparable:true`. **Dies ist ein reproduzierter Fehler**, kein hypothetischer Sicherheitsverdacht.

**Korrektur:** `src/traceComparison.ts` prüft nun Tag-Korrelation für **jede numerische Test-ID**, unabhängig von `provenance`; `src/storage.ts` unterdrückt beim Import, Export und Speichern abweichende SNR-Antworten bereits in `safeReply`. Zulässige ältere importierte Archivkennungen ohne numerische Tag-ID bleiben lesbar, mit ausdrücklicher Herkunftswarnung; keine Umwandlung in Live-Bestätigungen. Die Regressionstests in `src/storage.test.ts` und `src/traceComparison.test.ts` enthalten die Negativfälle (Import-ID 17, Tag 18), gültige Tags, Export/Reimport sowie historischen Text-ID-Fallback. Der bereits implementierte Playwright-Fall in `tests/browser.spec.ts` deckt ebenfalls die Darstellung dieser Manipulation ab.

**Tatsächlich ausgeführt:** Geändertes `src/traceComparison.ts` (Git-Blob `ec9079231a17111202026e65417b5e703d3e563d`) und unverändertes `src/provenance.ts`, mit minimalen Stub-*Typdefinitionen* für `Test` und `Station`, durch `tsc --strict --target es2022` kompiliert; **12 gezielte Node.js-Laufzeit-Assertions bestanden**. Diese Tests werden als *isoliert geprüfte echte Originalmodule* eingestuft. **Nicht ausgeführt:** vollständige Original-Vitest-Suite, Playwright, npm ci/Build, Go 1.26.9, Go-Race/Vet/Vulnerability, MariaDB 11.4, Produktiv-/Hardwaretests. Der volle private Checkout war hier weiterhin wegen DNS-Ausfall nicht verfügbar; commitgebundenes Privat-ZIP wurde nicht bereitgestellt.

**CI:** bisheriger Lauf [39611139137](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39611139137) war bei beiden Jobs `failure` ohne jeden Testschritt. `fetch_workflow_job_logs` ergab 404 BlobNotFound und der Check-Run-Annotierungs-Endpunkt ist nicht für den verbundenen GitHub-Zugriff freigegeben. Ein neuer Joblauf kann sich noch in der Queue befinden; dessen Status muss separat am endgültigen Commit verifiziert werden. Keine Vermutung zu Billing oder Runner als bestätigte Fehlerursache. **R1 nicht freigegeben**; PR #4 bleibt Draft, `main` sowie Observer/MQTT/Pi- und Produktivsysteme unberührt.

## Maßgebliche neue R1-Regressionslage – 21.10.2026, Code-HEAD `4f1206273a4de35cbdd27235a797f00b9451d57a`

**Fachliche Ursache:** `NodeClient.receive` gab bislang für jedes korrekt dekodierte `0x89`-Paket ohne Unterscheidung ein `Trace`-Ereignis mit `lastSnr` aus. Das ist als beobachteter RX-SNR legitim, aber **kein Routennachweis**. Unabhängig davon zählte `activityStats.traceCounts` jeden lokal etikettierten Status `Antwort empfangen` mit vorhandenem `reply` als bestätigt, selbst bei falschem Tag/Auth, ungültiger Hashbreite oder unvollständiger SNR-Reihe. Die Historienoberfläche konnte dabei unvalidierte Hop-SNR-Arrays anzeigen.

**Programmierte Korrekturen:** `src/node.ts` ordnet eingehende Trace-Rahmen nun ausschließlich anhand aktiver Anfrage, Tag, Auth, Flag/Hashbreite und geordnetem vollständigem Antwortpfad als `matched`, `unmatched`, `invalid-auth`, `path-mismatch` oder `unsupported-width` ein. Ein dekodierbarer unaufgeforderter 8-Byte-Trace bleibt ein beobachteter Rahmen mit *Empfangs-SNR*, jedoch niemals automatisch ein aktiver Test. Die tatsächlich passenden 1-/2-/4-Byte-Routen können unverändert bestätigt werden. Bei Auth-Fehler bleibt die Anfrage bis zu einer gültigen Antwort oder dem Timeout offen; bei passendem Tag mit abweichendem Pfad endet sie als Protokollfehler. `src/activityStats.ts` nutzt jetzt die vorhandene strukturelle Trace-Validierung `src/traceComparison.ts` für den Dashboard-Zähler. `src/main.tsx` zeigt keine unvalidierten Hop-SNR-Reihen in der Historie und kennzeichnet fragliche importierte Statusangaben ausdrücklich. `src/MonitorPanel.tsx`, `src/privacy.ts`, `src/Activity.tsx` geben nur einen kontrollierten Trace-Zuordnungscode weiter und erläutern ausdrücklich, dass Empfangs-SNR **nicht** Hop-SNR bedeutet.

**Dateien:** `src/node.ts`, `src/node_connection.test.ts`, `src/traceComparison.ts`, `src/activityStats.ts`, `src/activityStats.test.ts`, `src/main.tsx`, `src/MonitorPanel.tsx`, `src/privacy.ts`, `src/privacy.test.ts`, `src/Activity.tsx`, `tests/browser.spec.ts`. Commits `25d50346`, `3fc486a1`, `7d2cb44a`, `4a140a2c`, `af44389b`, `4f120627`. Vorhandener 8-Byte-`traceReply`-Decoder und gesperrter 8-Byte-Sender sind **unverändert**.

**Regressionen vorhanden, aber nicht ausgeführt:** `src/node_connection.test.ts` prüft unangeforderte 8-Byte-Rahmen, Fremd-Tags, ungültige Auth-Werte, abweichende Pfade, 1-/2-/4-Byte-Erfolge und abgeschnittene Frames. `src/activityStats.test.ts` prüft ein echtes gültiges Trace-Testfixture gegen acht manipulierte Antworten und die Beobachtungs-SNR-Trennung. `src/privacy.test.ts` prüft die Zuordnungs-Whitelist. `tests/browser.spec.ts` prüft Dashboard, historische Fehlmarkierung und die Beschriftung der Empfangs-SNR-Anzeige. **Die früher genannten isolierten Assertions gelten nicht als Prüfung dieser neuen Änderungen.**

**CI auf Code-HEAD:** [39610810327](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39610810327), Frontend und Backend jeweils `failure` bei **0 ausgeführten Schritten**; kein tatsächlicher Vitest-, Playwright-, Frontend-, Go-, MariaDB- oder Security-Test gestartet. Die Fehlerannotationen sind mit dem autorisierten Connector weiterhin nicht erreichbar; die konkrete Runner-Ursache ist nicht festgestellt. Das private Originalprojekt ist in dieser Umgebung mangels DNS-Checkout und fehlendem vollständigem privatem ZIP nicht als kompletter Checkout testbar. Reale USB-/BLE-/Funk-, SMTP-, XAMPP-/KeyHelp- und Restore-Prüfungen stehen eigenständig aus. **R1 nicht freigegeben.**

### Vorherige historische Nachweise (nur für die jeweils bezeichneten Commits)

## Aktueller R1-Stand – 21.10.2026: Trace-Decoder nach offizieller Firmware abgeglichen

**Code-HEAD für diesen Abschnitt:** `129650d87f396d9347d4e8ce64a5dfea3718bd58` ([Commit](https://github.com/theonix77/meshcore-hessen_analizer/commit/129650d87f396d9347d4e8ce64a5dfea3718bd58)). Das Trace-Push-Format `0x89` stammt direkt aus der [Companion-Firmware MyMesh.cpp](https://github.com/meshcore-dev/MeshCore/blob/main/examples/companion_radio/MyMesh.cpp), Funktion `onTraceRecv`: `path_sz = flags & 0x03`, gefolgt von `path_len` Roh-Hashbytes und `path_len >> path_sz` SNR-Bytes. Die [offizielle Python-Anbindung reader.py](https://github.com/meshcore-dev/meshcore_py/blob/main/src/meshcore/reader.py) dekodiert diese Hashbreite mit `1 << (flags & 3)`. **Damit ist die Dekodierung empfangener 8-Byte-Hashantworten (Flags 3) vom Firmwareformat gedeckt.** Die Produktentscheidung zur *ausgehenden* Sendefreigabe ist eine **andere** Frage: `planTrace`, `traceCommand`, `TraceCapabilities` und der Node-Trace-Sender bleiben auf 1, 2 und 4 Byte begrenzt, bis die Sende-Kompatibilität separat belegt ist. Die allgemeinen Packet-Path-Hashgrößen aus `docs/packet_format.md` dürfen nicht mit Trace-Flags gleichgesetzt werden.

**Konkret geändert:** `src/protocol.ts` lehnt nicht zugehörige Rahmenkennungen bei `traceReply` ab und erhält die erlaubte 8-Byte-Push-Dekodierung; `src/deviceInfo.ts` und `src/node.ts` verwenden im *ausgehenden Capability-Typ* nur 1/2/4 Byte. `src/protocol.test.ts` enthält echte synthetische Push-Byte-Fälle (8 Byte lesen, Flags/Tag/Hash/SNR, ungültige Längen/Flags/Rahmentyp, 8 Byte Senden verboten und kein bestätigter Node-Test). `src/storage.test.ts` prüft den Legacy-8-Byte-Historienimport: `hashWidth:8` bleibt zur Einordnung lesbar, die SNR-Antwort wird nicht als bestätigte Messreihe übernommen. `src/storage.ts`, `src/hopEvidence.ts` und `src/traceComparison.ts` wurden auf die Trennung geprüft: 8 Byte historische Metadaten kompatibel; Antwortvalidierung und historischer Hop-/SNR-Nachweis nur 1/2/4. Keine zusätzlichen R2-Funktionen aktiviert.

**Erfolgreich isoliert geprüft:** der relevante echte Quelltext aus `src/protocol.ts` (Trace-Decoder plus notwendige Originalhilfsfunktionen) wurde separat mit `tsc --strict` kompiliert; **11** gezielte Node.js-Assertions bestanden. Dieser kleine reproduzierte Modulausschnitt ist **kein** vollständiger Checkout, kein Vitest, kein Playwright und keine Hardware-Abnahme. Der vollständige Originalcode konnte mangels privatem Repo-ZIP oder auscheckbarer Git-Verbindung nicht als gesamtes Projekt installiert werden.

**GitHub-CI beim Codecommit:** [39603815198](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39603815198), beide Jobs `failure` bei **0 ausgeführten Schritten**. Die GitHub-App kann die Check-Run-Fehlerannotationen nicht abrufen (Endpoint nicht freigegeben); genaue Ursache ungesichert, keine Diagnose aus bloßer Billing-Vermutung. Vollständige Testmatrix, reale Companion-/Funk-, SMTP-, KeyHelp-/XAMPP- und Wiederherstellungsprüfungen **offen**. **R1 nicht freigegeben.**

## 21.10.2026 – neuer HEAD nach NODE-05-Trace-Korrektur

**Aktueller Code-HEAD:** `e25ec4f81749d765f8f2acac3bb6f65429185f57`. [Commit](https://github.com/theonix77/meshcore-hessen_analizer/commit/e25ec4f81749d765f8f2acac3bb6f65429185f57). Eine konkrete Versionsinkonsistenz wurde im bytegenau mit GitHub übereinstimmenden Originalmodul `src/routeValidation.ts` reproduziert: Ein einzelner 8-Byte-Trace wurde trotz ausschließlich dokumentierter 1-/2-/4-Byte-Unterstützung `valid:true` bewertet. Der Routenplaner und `traceCommand` lehnen 8 Byte jetzt ab; die zwei vorhandenen Testdateien enthalten neue Negativ- und Kompatibilitätsfälle. Lokales `tsc --strict` und **9 gezielte Assertions** für das Originalmodul nach der Änderung erfolgreich; geändertes Git-Blob `b7e735cdece6e5f0f8dab8c03caf60cd9a1d6231` bytegenau gegengeprüft.

**GitHub Actions [39598950087](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39598950087):** Frontend und Backend erneut **failure, 0 ausgeführte Schritte**. Direkte Joblogs und die zwei Annotationen pro Job mit der verfügbaren GitHub-App nicht abrufbar. Der Betreiber muss die beiden exakten Fehlermeldungen im GitHub-Webinterface bereitstellen. Ursache bislang nicht gesichert; insbesondere Billing bleibt Hypothese, nicht Ergebnis.

**Abnahme:** kein `npm ci`, kein kompletter Vite-Build, Vitest, Playwright, Go 1.26.9, MariaDB 11.4, npm/go Sicherheitscheck oder produktive Realprüfung dieses Commits ausgeführt. Die zuvor berichteten 24 isolierten Prüfungen gelten für frühere Blobs. Ein privates SHA-gepinntes Vollquellarchiv wurde nicht bereitgestellt; `git clone` scheitert weiterhin an DNS in dieser Umgebung. R1 **nicht freigegeben**; `main`, Pi, Funkhardware, Observer und MQTT unverändert.

## Neuester R1-Befund – 21.10.2026, nach `6b832c4f`

**Codeänderungen gegenüber `f3a7bc9f`:**
- [4884a493](https://github.com/theonix77/meshcore-hessen_analizer/commit/4884a493c9aaca41a419176445cea781e3e86638): die veraltete CSV-Protokollassertion mit dem neuen RX-06-Status-Whitelist-Verhalten vereinbart. Sicherheitsziel erhöht, nicht entfernt: Statusformeln nicht exportieren; `csvField`-Schutz separat prüfen.
- [43fb3185](https://github.com/theonix77/meshcore-hessen_analizer/commit/43fb3185b6e13f54483334a92250d0b935e1fe8a): Historienimport darf niemals die gespeicherte `reply.auth` zu `0` erfinden; nur mit Tag, Status, Hashbreite, vollständiger Route, Flags und SNR korrelierte Antworten bleiben als SNR im Export/Replay. Nicht passende Antworten verlieren das `reply`-Feld, **nicht** den historischen Testdatensatz.
- [8683771c](https://github.com/theonix77/meshcore-hessen_analizer/commit/8683771c75217481e3790ea2c6f8f94eab006af6): importierte Detail-/Status-/Firmware-/Unsicherheitstexte vor Anzeige und lokaler Persistenz bereinigt. Alte akzeptierte Historien bleiben lesbar; freie Diagnosemeldungen sind bewusst nicht mehr im eingelesenen Datensatz enthalten.
- [5e662cdf](https://github.com/theonix77/meshcore-hessen_analizer/commit/5e662cdf8c26a3dce6e00d0f67ed1255b21636dd): gemeinsamer Vitest-Regressionsfall `Import → Whitelist → localStorage → Reload → JSON/CSV/TXT → SNR-Vergleich`, ACK-only als negativer Gegenfall.
- [6b832c4f](https://github.com/theonix77/meshcore-hessen_analizer/commit/6b832c4faadd482736186eefff7876275bfc05be): importierte Empfangswerte nur innerhalb der realen Byte-Repräsentation des Companion-RX_LOG (SNR −32 bis 31,75 dB, RSSI −128 bis 127); Negativtests für manipulierte Werte.

**Testergebnis auf aktuellem HEAD:** **KEINE vollständige CI, KEIN Original-Vitest-/Playwright-/Go-/MariaDB-Gesamttest.** Die früher dokumentierten 24 isolierten Assertions gehören zu *älteren* Modulständen und können diesen neueren Änderungen **keinen grünen Status** verleihen. Tests für die neuen Änderungen sind im Repository vorhanden, aber noch nicht vollständig ausgeführt.

**Neuester Lauf vor diesem Dokumentationscommit:** [39594060596](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39594060596) – Frontend und Backend jeweils `failure`, **null Jobschritte**, keine verwertbaren Testlogs. Die **2 Check-Run-Fehlerannotationen pro Job** sind durch den vorhandenen Connector nicht abrufbar; deren genauen Wortlaut muss der Repository-Eigentümer aus GitHub Actions im Browser bereitstellen. **Die Runner-Blockadeursache ist nicht verifiziert.** Kein Rerun ausgelöst.

**Freigabe:** R1 **nicht freigegeben**. Echte USB/BLE-/Funk-/SMTP-/XAMPP-/KeyHelp-/Backup-Restore-Abnahmen stehen separat aus. `main` unverändert, PR #4 Draft, Observer/MQTT/Pi weiterhin unberührt.

### Ältere Abnahme- und Testvermerke – nur für ihre jeweils genannten Commits

## Aktueller Testnachweis — HEAD `b9211c16e2fe8083a2495e95be53e9e76935534a` (21.10.2026)

Die vollständige CI-Abnahme ist **nicht erfolgt**: [Actions 39590751574](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39590751574) endete bei beiden Jobs vor Schritt 1. Die älteste grüne Pipeline [39432217056](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39432217056) gilt ausschließlich für `81978caa`.

**Tatsächlich ausgeführt:** `src/privacy.ts` aus Git-Blob `07be564ce38e64029a61dcf262eb4fb3d8825652` wurde byteidentisch kopiert (Git-Hash gegen Repository geprüft), mit dem lokal vorhandenen TypeScript-Compiler `tsc --strict` gegen eine *isolierte Typdeklaration* kompiliert und mit Node.js in **12** gezielten Assertions erfolgreich geprüft. Das war **kein vollständiger Repository-Build und kein Vitest**.

**Neu implementierte Regressionen:** `src/privacy.test.ts`: Feldwertvalidierung in Routing/Scope/Hashbreite, SNR, Provenienz und Zeitbasis. `src/recordings.test.ts`: unbekannte Routingnamen, ungültige Hashbreiten/Scope-Anzahlen sowie Bereinigung importierter technischer Freitexte. `tests/browser.spec.ts`: bestehende Import-/Filter-/Exportfolge beibehalten; synthetische Flood-Fixture korrigiert (2-Byte-Hash, `width:2`, `scopes:[]`) und zusätzliche Herkunfts-/Metadatenassertions ergänzt. Die Testdateien wurden nicht deaktiviert.

**Nicht ausgeführt:** `npm ci`, beide Vite-Builds, `npm test`, Browser-E2E, `npm audit`, `go test -race`, `go vet`, `govulncheck`, Go-Build, MariaDB 11.4 und Backup-/Restore-Abnahme. Die reproduzierbare Originalprojekt-Testanleitung liegt in [LOKALE_R1_GESAMTPRUEFUNG.md](LOKALE_R1_GESAMTPRUEFUNG.md). CI-Ursache nur mit den beiden nicht abrufbaren GitHub-Jobannotationen eindeutig klärbar.

### Historische Protokolle (gelten nur für den jeweils dokumentierten Commit)

**Stand 20.10.2026.** Aktuelle Auswertung der tatsächlich abgeschlossenen GitHub-Pipeline statt einer Kette historischer Zwischenstände.

## Zusätzliche ROUTE-02-/RX-06-Regressionen (20.10.2026)

- `src/protocol.test.ts`: Trace-Pfadkennungen sind **keine** SNR-Messwerte, insbesondere kein aus Hashbytes errechneter dB-Wert.
- `src/privacy.test.ts`: JSON-Metadaten-Whitelist verhindert Export von dynamischen internen Zusatzfeldern, Inhalt privater Nachrichten und Schlüsselfeldern; fehlende Signalwerte bleiben undefiniert.
- `src/MonitorPanel.tsx`: JSON-Export und technische Detailansicht verwenden die Whitelist, CSV exportiert keine freien Nachrichtentexte.
- [GitHub Actions 39494406150](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39494406150) hatte keine Runner-Zuteilung (**0 Schritte je Job**). Die Tests sind noch **nicht ausgeführt**.

## CI-Abgrenzung: UI-05, NODE-03 und NODE-05 (20.10.2026, aktuell)

| Zustand | GitHub-Lauf / Datei | Verifizierte Aussage |
|---|---|---|
| Erfolgreich getestet | [39432217056](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39432217056), `81978caa` | Letzter grüner Ausgangsstand ohne neue UI-05/NODE-03/NODE-05-Änderungen |
| Echte Testfehlermeldung | [39432777303](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39432777303) | Zwei Playwright-Locators mehrdeutig, späterer Testfix `632ef335` |
| Runner-Start fehlgeschlagen | [39434203209](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39434203209), drei Versuche | Beide Jobs **null ausgeführte Schritte**, daher keine fachliche Aussage zur Anwendung |
| Runner-Start fehlgeschlagen | [39493838165](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39493838165) | Neue Testdateien vorhanden, **aber nicht ausgeführt** |
| Neue Regressionstests | `src/deviceInfo.test.ts`, `src/node_connection.test.ts`, `tests/browser.spec.ts` | Geräteformat/Firmware-Capabilities, multibyte Trace gesperrt bei unbekannter Version, Demo ohne Änderung gespeicherter Messungen oder Exporte; **CI offen** |

Es erfolgte **keine** Runner-Neustart-Schleife und **keine** Deaktivierung von Prüfungen. GitHub Actions-Kontingent/Billing und die Zuordnung von Hosted-Runnern lassen sich mit der GitHub-App ohne administrative Kontoeinsicht nicht eindeutig feststellen. Das Workflow-YAML selbst bleibt unverändert mit `ubuntu-latest`, `npm audit`, Go-Race-Tests, MariaDB und Chromium.

**Keine lokale Komplettabnahme:** Das verbundene GitHub-Repository kann in der vorliegenden Ausführungsumgebung nicht über Git/Netzwerk ausgecheckt werden. Ein vorhandener lokaler Node/TypeScript-Interpreter ersetzt nicht die fehlenden Projektabhängigkeiten und Playwright-Browserprüfungen. Erfolg wird erst nach tatsächlichem Testlauf dokumentiert.

## Bestätigte aktuelle GitHub-Prüfung

- **Commit:** `240be4a2022c1515b874daa0946f64ed83dbd939`
- **Lauf:** [GitHub Actions 39411216745](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39411216745)
- **Ergebnis:** Frontend und Go/MariaDB-Backend jeweils **success**.
- **Frontend:** TypeScript-Produktionsbuild, XAMPP-Unterordner-Assets, `npm audit` (keine gemeldeten Schwachstellen), **47 Unit-Tests in 8 Testdateien**, **30 Chromium-Browserprüfungen** erfolgreich.
- **Backend:** MariaDB-Integration, Go-Tests einschließlich Race Detector, `go vet`, Go-Build, `govulncheck`, SQL-Dump und Restore in isolierte Testdatenbank erfolgreich (Details im CI-Job).
- **Beobachtung:** Einzelne Playwright-Seiten melden im Vite-Test-Webserver `ECONNREFUSED 127.0.0.1:8081`; das Frontend läuft dort **ohne real gestartetes Go-Backend**. Die Browserprüfungen testen UI-/Mock- und Fehlerzustände, **keine** durchgängige Browser-Authentifizierung gegen einen tatsächlich gestarteten Go-HTTP-Dienst. Nicht als produktive End-to-End-Abnahme interpretieren.

## Aktuelle Node- und Hop-Regressionstests

| Prüfung | Datei | Festgestellte Aussage / Grenze |
|---|---|---|
| APP_START, Geräteversion, Kontakte | `src/node_connection.test.ts`; `src/protocol.test.ts` | Simulierte Companion-Pakete und Reihenfolge, keine echte Firmware |
| USB-/BLE-Transport, Browserrechte, Reader/Writer | `src/transport.test.ts` | API-Mocks, keine reale PC-Geräteöffnung |
| Veraltete Disconnects / verspätete alte Empfangspakete | `src/node_connection.test.ts` | Neue Verbindung bleibt trotz altem Callback bestehen |
| Trace mit richtigem/falschem Tag und Pfad | `src/node_connection.test.ts` | Nur korrelierende Antwort zählt als bestätigter Trace |
| Zustand `Vorbereitet` → `An Gerät übergeben` | `src/node_connection.test.ts` | Geräte-ACK vom tatsächlich empfangenen Response-Mock erforderlich |
| Kein Geräte-ACK, 8-s-Timeout | `src/node_connection.test.ts` | Fehler statt erfolgreicher Funkantwort, keine erfundenen SNR-Werte |
| Pfad/Hashbreiten-Kollisionen | `src/routeValidation.test.ts` | Statische Repeater- und Pfadvalidierung |
| SNR-Historienvergleich | `src/traceComparison.test.ts` | Fehlende Antworten sind **kein 0-dB-Wert**; nur passende Routen vergleichbar |
| Decoder / malformed frames | `src/protocol.test.ts` | Unvollständige Pakete, lange ungültige Rahmen und Pufferverhalten |

## Admin, MariaDB und Backup

Relevante Integrationstests sind `backend/*_test.go` und die synthetischen Admin-Browsertests unter `tests/browser.spec.ts`: Argon2id, Zwei-Schritt-Login, OTP-Verfall/-Wiederverwendung, Rate-Limits, CSRF, RBAC mit Auditor-Sperren, Rollenwechsel, Step-up, Einladung, Passwort- und E-Mail-Änderung, Backup-Manifest, kontrollierter Download, Dateirechte/Symlinks und SQL-Restore **ausschließlich** im isolierten Testschema. Details und Rechte-Matrix stehen in `docs/RBAC_ADMIN_R1.md` und `docs/BACKUP_ADMIN_R1.md`.

## Reproduzierbare lokale Prüfkommandos

```sh
npm ci
npm run build
npm test
npx playwright install chromium
npm run test:e2e
cd backend
go mod tidy
go test -race ./...
go vet ./...
go build -trimpath -o analyzer .
```

Backend-Integrationstests erfordern **eine eigene**, nie produktive MariaDB-Testdatenbank. Voraussetzungen und Umgebungsvariablen stehen in `backend/.env.example`; die CI nutzt eine isolierte MariaDB-Serviceinstanz. Keine beliebigen Restore-Dateien auf Produktion anwenden.

## Zwingend offene reale Abnahmen

- Physischer Windows-PC-Node: Web Serial/BLE, der ursprüngliche Browser-Portfehler, tatsächlicher Firmware-Handshake und Reconnect.
- Echte Funk-Hops, SNR und Rückantwort aus mehreren Repeatern; fehlende Antwort begründet **keine** Fehlerursache.
- Echte SMTP-Zustellung und Sicherheitsalarme.
- XAMPP/Apache und KeyHelp/HTTPS/Reverse-Proxy mit den tatsächlichen Konfigurationen.
- Backup-Dateirechte, Schlüssel-/Aufbewahrungsregeln, Restore-Übung und Berechtigungen auf dem vorgesehenen Hosting.
- Accessibility/Browsermatrix und unabhängige Sicherheitsabnahme.

**PR #4 bleibt Draft; keine Produktivfreigabe, kein Pi-/Observer-Eingriff.**

Vorherige Ergebnisse und nachvollziehbare frühere Fehleranalysen sind in [TESTS_HISTORIE.md](TESTS_HISTORIE.md) unverändert archiviert. Maßgeblich für den aktuellen Anforderungsstatus ist [ABNAHME_R1.md](ABNAHME_R1.md).

## Zusätzlicher Schutz für lokale CSV-Exporte

Ab Commit `bd27b0bd` schützt `src/storage.ts` den Inhalt jeder CSV-Zelle auch bei Formeleinleitungen nach führendem Leerraum/Steuerzeichen und häufigen Vollbreiten-Varianten. `src/main.tsx` verwendet denselben gemeinsamen Escaper sowohl für Testhistorie als auch den Paketmonitor. `src/storage.test.ts` prüft Formelpräfixe, Anführungszeichen und Separatoren; die oben genannte CI bestätigt **47 Unit-Tests** sowie **30 Browserprüfungen**.

OWASP weist ausdrücklich darauf hin, dass CSV-Formelschutz je nach Tabellenprogramm und erneutem Speichern umgangen werden kann. Deshalb keine universelle Sicherheitsgarantie und kein automatischer CSV-Import in privilegierte Software. Quelle: https://community.owasp.org/attacks/CSV_Injection

## Lokale Kartenfilter (NET-02, automatisch geprüft)

`src/mapFilters.ts` und `src/mapFilters.test.ts` prüfen Stationstyp, Altersgrenzen (24 h/7 d), fehlende und zukünftige Zeitstempel. `src/Map.tsx` setzt die Filter browserlokal um; `tests/browser.spec.ts` prüft die Steuerung ohne vorgespielte Live-Daten. [GitHub Actions 39411216745](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39411216745): **47 Unit-Tests in 8 Dateien, 30 Chromium-Browserprüfungen und Backendjob erfolgreich**. Ein reales Stations-/Kartenfilterergebnis am Companion ist dadurch noch nicht gemessen.

## RX-02, NET-02/03, DATA-03 – aktueller CI-Nachweis

[GitHub Actions 39426892084](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39426892084), Commit `ca125555`: **64 Unit-Tests in 12 Dateien, 34 Chromium-Desktop/Mobil-Browserprüfungen und vollständiger Go-/MariaDB-Job erfolgreich.** Der geprüfte Stand enthält Zeit-/Quellenfilter, gefilterten Export, Import-Roundtrip, Kartenquellen und Stationsdetails sowie rückwärtskompatible Datenherkunft. Danach hinzugefügte Herkunftszählung im Routing-Bereich benötigt erneut einen erfolgreichen CI-Abschluss.

Fachliche Grenzen und Formate: [FUNKTIONEN_DATENHERKUNFT_R1.md](FUNKTIONEN_DATENHERKUNFT_R1.md). Browser-UI-Prüfungen verwenden synthetische Daten; keine Live-Funkmessungen.


## DATA-03 / UI-04 / UI-05 (20.10.2026)

- GitHub Actions 39430967460 (68050a47): beide Jobs erfolgreich; Importdaten nicht als aktuelle Funkantwort gezählt.
- GitHub Actions 39431580400 (dae428d6): beide Jobs erfolgreich; Metadaten und ältere JSON-Dateien geprüft.
- GitHub Actions 39432217056 (81978caa): beide Jobs erfolgreich; UI-04, Disconnect, Reconnect, Gerätezeiten.
- GitHub Actions 39432777303 (d369b35a): Go/MariaDB erfolgreich, Frontend-E2E wegen unscharfem Demotext-Locator fehlgeschlagen (40 Browserprüfungen bestanden, zwei betroffen).
- GitHub Actions 39433360469 (632ef335): zwei Ausführungsversuche; kein GitHub-Runner zugeteilt, null Schritte ausgeführt. Keine Aussage über Codequalität, UI-05 noch nicht erfolgreich abgenommen.

Reale Funkhardware, physische Browsergeräte, Server und SMTP bleiben gesonderte Abnahmepunkte.

## Runner-Störung und isolierte Lokalprüfungen am 21.10.2026

- Branch-HEAD bei Beginn: `c3f058ab4b6ec62f26a0c696b25cd9d7b6d4d5e2` (nicht den früheren HEAD überschrieben).
- GitHub Actions `39494564524`: Backend und Frontend `failure`, je **0 Schritte**, kein Runnername; Joblogs nicht verfügbar (404 BlobNotFound). Auch `39562574175` nach den neuen Änderungen: **0 ausgeführte Schritte**. **Nicht** als Ergebnis der Unit-/Browser-/MariaDB-Tests werten. Weder absichtliche Sicherheitsabschaltung noch wiederholtes CI-Rerun vorgenommen.
- UI-05: Navigationsfehler im Playwright-Test gefunden (`page.goto` setzt React-Zustand zurück); zwei interne Seitenwechsel nutzen jetzt Navigationslinks. Aktiver Demo-Reset bei hartem Neuladen wird zusätzlich abgeprüft. Noch **keine ausführbare lokale Playwright-Abnahme**: Repository-Node-Module und Browser-/Devserver sind in der Laufzeitumgebung nicht vorhanden, GitHub-Quellcode konnte aus dem Container nicht geklont werden.
- NODE-05: Isolierte TypeScript-Kopie des konkret über GitHub überprüften `deviceInfo.ts` mit globalem `tsc --strict --target es2022 --module commonjs` kompiliert. Anschließend **11 Node.js-Assertions bestanden**: 1.10.9, 1.11, 1.14, Buildmetadaten, Pre-Release, fremde Hauptversion, unbekanntes Format, abgeschnittene Response, Pfadhash-Modus, PIN-Vertraulichkeit. Das testet **nicht** die gesamte Repo-Testmatrix.
- NODE-03: `src/protocol.test.ts` enthält zusätzliche Prüfungen für Typ und UTF-8 der `SELF_INFO`-Antwort. Ein bereits widersprüchlicher Hash-Test (`[]` und zugleich `["f8","08"]`) sowie eine Firmware-freie Trace-Fixture wurden korrigiert. Diese Tests müssen noch durch das vollständige `npm test` bestätigt werden.
- RX-06: Sechs weitere isolierte Node.js-Assertions zu zulässigen Metadatentypen/Quellen/Firmwareformaten bestanden; die vollständigen Vitest-Sicherheitsregressionstests und E2E-JSON-/CSV-Exportprüfung bleiben CI-pflichtig.

**Richtiges Abnahmeprädikat:** „Code implementiert, eingeschränkt lokal geprüft, GitHub Actions nicht gestartet/Runner nicht verfügbar, vollständige Abnahme offen“. Der fehlende CI-Nachweis wird nicht mit früheren grünen Läufen gleichgesetzt.

### HOP-07 – fokussierter Compiler-/Regressionstest am 21.10.2026

`src/hopEvidence.ts` isoliert mit lokalen Typ-Platzhaltern und dem vorhandenen Provenienzvertrag kompiliert (`tsc --strict --target es2022 --module commonjs`). **6 Assertionen bestanden:** ausschließlich geplante Route, passende lokale Trace-Antwort, ausdrücklich importierte Daten, abweichender Tag, abweichende Flags und lokale Hashkollision. Die Repository-Testdatei `src/hopEvidence.test.ts` prüft dieselben Fälle ergänzend. Ein erfolgreicher Lauf der GitHub-Browser-/Unit-Testmatrix ist **nicht** nachgewiesen, da die Workflows weiterhin vor den Testschritten scheitern.


## ROUTE-01/02 – ergänzte Regressionen (21.10.2026)

- `src/protocol.test.ts`: alle v1-Typkennungen, reservierte Typen 12–14, abweichende Payload-Versionen, Header-Bytekodierung. Keine Nutzdatenentschlüsselung.
- `src/routeAnalysis.test.ts`: Herkunftszählung lokal/importiert/ungeklärt; Scope-Code 1 gegenüber reserviertem Transportcode 2; normale Flood-Pakete und ungültige Importmetadaten dürfen keine künstlichen Transport-Scope-Beobachtungen erzeugen.
- GitHub-CI-Ausführung und echte Companion-Frames **weiter offen**. Frühere grüne Läufe sind kein Nachweis für diesen neuen Stand.


### HOP-07-Kartenkonsistenz – 21.10.2026

`src/mapEvidence.test.ts` prüft nun, dass eine zufällig passende Kennung aus einer fremden Route keine historische Stationsbestätigung mehr erzeugt; ebenso werden Import, Geräte-ACK ohne Funkantwort, falscher Tag, falsche Flags, abweichende Route und falsche Hashfolge abgewiesen. `src/hopEvidence.test.ts` ergänzt fehlende Route/SNR-Reihe sowie andere Gerätearten. `src/Map.tsx` verwendet denselben Nachweis für blaue Linien. Noch kein vollständiger GitHub-/Browser-Lauf oder echter Funktrace nachgewiesen.


## RX-06 Exporthärtung Testhistorie (21.10.2026)

Im ursprünglichen `src/storage.ts` wurden `reply` (inklusive unerwarteter privater Zusatzfelder), `detail` und `uncertainty` direkt in JSON übernommen; CSV und `diagnose.txt` enthielten ebenfalls unvalidierte Freitexte. Minimalreproduktion mit synthetischem Geheimtext zeigte den Datenabfluss in allen drei Formaten. Die Abhilfe ist eine gemeinsame Allowlist mit Trace-Validierung sowie datensparsame Ausgabe in JSON/CSV/TXT/LocalStorage. Zusätzliche Regressionen in `src/storage.test.ts` prüfen unter anderem private Zusatzfelder, fehlerhafte Antwortlängen und kompatiblen Reimport. **Kein vollständiger Vitest-/Browser-/Go-Lauf im Repository wegen nicht verfügbarer Checkout-/NPM-Umgebung; CI-Abnahme offen.**


## Reale Testumgebung und CI-Blockade – 21.10.2026, Branch-Stand `9d899c42`

**Beleg:** [Actions-Lauf 39572127678](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39572127678) meldet wieder `failure` für `frontend` und `backend`, jeweils ohne Runner-Logs, ohne Step-Daten. GitHub-Check-Runs weisen je zwei Annotationen aus; deren Inhalt konnte mangels berechtigtem API-Zugriff nicht gelesen werden. Keine Ursache behaupten: Ein Kontingent-/Abrechnungsproblem ist eine Hypothese, keine bestätigte Diagnose.

**Tatsächlich vorhandene lokale Werkzeuge:** Node.js 22.16.0, npm 10.9.2, Go 1.23.2, globaler TypeScript-Compiler, Playwright/Chromium. **Nicht vorhanden:** Docker, MariaDB-Client/Server, `govulncheck`, vollständiger Repository-Checkout, `package-lock.json` und `backend/go.mod` im lokalen Arbeitsverzeichnis. Der echte Repository-Go-Modulvertrag verlangt Go **1.26.9**, der CI-Workflow verwendet Node **24** und MariaDB **11.4**. Die aktuelle lokale Umgebung ist dafür nicht ausreichend.

`git ls-remote https://github.com/theonix77/meshcore-hessen_analizer.git HEAD` wurde tatsächlich versucht und scheiterte bereits an `Could not resolve host: github.com`. Die verbundene GitHub-App erlaubt Datei- und Commit-Zugriffe, aber keinen vollständigen Checkout in diese isolierte Shell; es gibt auch keinen benutzbaren NPM-Registry-/MariaDB-Installationsweg. Deshalb **nicht ausgeführt**: `npm ci`, beide Vite-Builds, `npm test`, Playwright-E2E, `npm audit`, `go test -race`, `go vet`, `govulncheck`, Go-Build, MariaDB-Integration und Restore. Eine erfolgreiche vollständige Repo-Testmatrix ist **nicht** behauptet.

**Gezielte lokale Prüfung:** Ein separat aus dem neuesten GitHub-Code nachgebildeter TypeScript-Ausschnitt der RX-06-Sanitizer-/Exportlogik wurde mit `tsc --strict --target es2022` kompiliert und mit Node.js ausgeführt: Geheimtext in JSON/CSV/TXT nicht vorhanden, unbekanntes Reply-Feld entfernt, ungültige SNR-Länge abgewiesen, gültiger SNR-Wert erhalten. **Kein echter Vitest-Testlauf des Repositories** und keine komplette Anwendung.

**Administrative GitHub-Prüfung für den Repo-Eigentümer:**

1. [Actions-Lauf 39572127678](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39572127678) im Browser öffnen und die Job-Annotationen sowie Hinweise auf `The job was not started because recent account payments have failed...` prüfen; diese Meldung wurde von der GitHub-App **nicht** ausgelesen.
2. [Persönliche GitHub-Abrechnung](https://github.com/settings/billing) → `Budgets and alerts`: Actions-Verbrauch, verbleibende Inklusivnutzung, Budgetgrenzen, `Stop usage when budget limit is reached`, gegebenenfalls auch repositorybezogene Budgets prüfen. Vor jeder Budgeterhöhung das Kostenrisiko beachten.
3. GitHub-Account → `Settings` → Abrechnung/Zahlungsinformationen: offene oder fehlgeschlagene Zahlungen bzw. Sperrhinweise prüfen, **keine Zahlungsdaten hier teilen**.
4. Im Repository `Settings → Actions → General`: Actions aktiviert? Verwendete `actions/checkout@v4`, `setup-node@v4`, `setup-go@v5` und `upload-artifact@v4` gemäß Policy erlaubt? Eine SHA-Pinning-Policy könnte Tag-Referenzen ausschließen. Das YAML braucht nur `contents: read`; **keine großzügigeren Tokenrechte vergeben**.
5. Wenn alle Kontoprüfungen unauffällig sind, GitHub Support mit Workflow-ID, Run-IDs, zwei Job-Check-Runs mit Annotationen, Zeitpunkten und den leeren Job-Logs kontaktieren. Nicht blind neue Test-Commits/Retries erzeugen. Erst bei tatsächlich zugeteiltem Runner die vollständigen Prüfungen ausführen.

Quellen: https://docs.github.com/en/billing/how-tos/set-up-budgets und https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository .


## SNR-Vergleich: Rückantwort gegen ACK abgrenzen (21.10.2026)

Gezielter synthetischer Gegenfall zeigte die vorherige Akzeptanz eines Datenobjektes im Status `An Gerät übergeben`, sofern ein fremdes `reply`-Feld vorhanden war. `src/traceComparison.ts` prüft jetzt vollständig korrelierte Antwortdaten. Test-Fixtures verwenden für lokale Antworten den tatsächlichen numerischen Test-Tag; Regressionen erfassen ACK-only, falschen Tag, Auth/Flags, Rückpfad, SNR und fehlerhafte Route. Imported Replay-Tests bleiben mit Quellenwarnung vergleichbar. **Commit enthält Regressionen, aber keine vollständig ausgeführten Projekt-Unit-/Browser-/Go-Tests.**


### RX-06 weitere Feldfreigabe (21.10.2026)

Der neue Test `RX-06: untrusted status text cannot escape through any archive or report` kontrolliert mit einem synthetischen Privattext die drei Exportformate sowie alle sieben bekannten NodeClient-Zustände und den Reimport. Tatsächliche Vitest-Ausführung der vollständigen Suite: **offen** wegen fehlendem Checkout und nicht gestarteten GitHub-Runnern. Keine Tests übersprungen oder deaktiviert.


### HOP-07 Regression: Hashbreitenwechsel im aktiven Testplan (21.10.2026)

Synthetische lokale bestätigte Trace-Fixture mit 1 Byte wird beim gewählten 1-Byte-Plan als historisch erkannt, beim Wechsel auf 2 Byte dagegen **nur noch als geplant** markiert. `src/hopEvidence.test.ts` enthält beide Gegenfälle. Noch kein vollständiger Vitest-/Playwright-Lauf des Originalrepositories; Isolation/CI-Grenze bleibt bestehen.


## Vollständige alternative R1-Gesamtabnahme (21.10.2026)

Die reproduzierbare Anleitung für den **vollständigen Original-Checkout** samt Node 24, Go 1.26.9, npm/Vitest/Playwright, isolierter Docker-MariaDB 11.4 und Prüfprotokoll ist [LOKALE_R1_GESAMTPRUEFUNG.md](LOKALE_R1_GESAMTPRUEFUNG.md). Die Schritte wurden als Anleitung erstellt, **nicht** in dieser Umgebung als Gesamttest ausgeführt. [39579158050](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39579158050) weiterhin ohne Runner-/Jobschritte gescheitert. Die HOP-07-Hashbreitenregel wurde isoliert mit `tsc --strict` und Node.js-Assertions geprüft, kein vollständiger Repository-Vitest-Lauf.


### RX-06: exakt verifizierte Modultests (21.10.2026)

Nach den Codeänderungen wurde die originale Datei `src/recordings.ts` mit dem **Git-Blob-SHA `fe14693ae8d9783ae080e9541b6e7b1f7d2996bc`** separat kompiliert (`tsc --strict`); gemeinsam mit dem unveränderten `src/privacy.ts` (Git-Blob `07be564ce38e64029a61dcf262eb4fb3d8825652`) liefen weitere **12 Node.js-Assertions** erfolgreich. Getestet wurden gültige und ungültige Header-Metadaten, Hashbreiten/Scopes, vertrauliche Firmware-/Unsicherheits-Freitexte, Herkunftsmarkierung und Import→sicherer Export. Für die ausschließlich für den Raw-RX-LOG-Zweig benötigte `protocol.ts`-Abhängigkeit wurde ein separater, **nicht im Repository gespeicherter Teststub** benutzt; diese Prüfung umfasst **keinen echten RX-LOG-Rohrahmendecoder**. Insgesamt wurden **24 isolierte Assertions** an den zwei echten, Git-hashverifizierten Moduldateien ausgeführt. Weiterhin **kein `npm test`**, keine Playwright-Tests, kein Go-/MariaDB-Test und kein Gesamtbuild. Neuer Vitest-Integrationstest in `src/recordings.test.ts` ist im Repository vorhanden, **noch nicht mit Vitest ausgeführt**.


## 21.10.2026 – Folgeregression Historienimport, Trace-Integrität und CSV

Nach dem zuletzt dokumentierten Stand wurde die veraltete CSV-Assertion aus `src/protocol.test.ts` korrigiert: Unbekannte Status-Freitexte werden durch `Unbekannt` ersetzt, **nicht** als Formelsyntax wieder ausgegeben; `csvField` sichert weiterhin direkt zu kodierende Texte ab. In `src/storage.ts` werden SNR-Antwortreihen jetzt nur noch übernommen, wenn sie vollständig zu Status, Hashbreite, Route, Antwortpfad, Auth-/Flagwerten und bei lokal behaupteten Antworten zum Trace-Tag passen. Der historische Import setzt `reply.auth` nicht mehr unbegründet auf `0`. Nicht korrelierte Antworten werden verworfen, der alte Datensatz bleibt als **importiert** lesbar. Auch frei übernommene Status-/Firmware-/Detail-/Unsicherheitstexte werden vor der Darstellung in der Testhistorie datensparsam normalisiert. Damit gehen ältere freie Diagnosemeldungen nach Import absichtlich verloren; bekannte technische Angaben bleiben erhalten.

`src/storage.test.ts` enthält einen kombinierten Ablauf **Import → Bereinigung → Speicherung mit gemocktem localStorage → Reload → JSON/CSV/TXT → SNR-Vergleich**, inklusive ACK-only-Negativfall. Das ist ein **hinzugefügter Vitest-Test, noch nicht ausgeführt**. Die in früheren Abschnitten genannten 24 Assertions betreffen **vorherige** Originaldateiversionen; sie sind kein Nachweis für diese nachfolgenden Änderungen. CI-Jobs laufen weiterhin nicht an. Echte Vitest-/Browser-/Go-/MariaDB-Tests des aktuellen Commits bleiben ausstehend.

## Nachweis der Funktionsfortsetzung vom 28.12.2026

Quellcommit `6db7026914df8252f9106ce1866a1a0da26fff00`, [R1-Verifikation 52347065644](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52347065644): 85 Vitest-Dateien / **384 erfolgreiche Tests**, **164 erfolgreiche Desktop-/Mobil-Playwright-Prüfungen**, 4 erfolgreiche Compose-TLS-/Live-Backend-Browserprüfungen, Standard-/XAMPP-Builds, Go-Race/Vet/govulncheck, MariaDB-Sicherung und isolierter Restore auf Schema 23, npm-Audit und govulncheck ohne Befund. Der vorherige Commit `0ad0bceb` hatte 383/384 Unit-Tests bestanden und die TXT-Beschriftung falsch ausgegeben; ausschließlich nach Korrektur und erneuter tatsächlicher Prüfung ist der neue Stand freigegeben. Keine reale Funk- oder Produktivabnahme.

[Designlauf 52347065505](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52347065505): 49 Original-PNG-Dateien im [Bilderverzeichnis](images/design-20261228/README.md), einschließlich Testdatenansichten der lokalen Schnellsuche und geschützten Routingdiagnose. Designregressionen Desktop/Mobil und hell/dunkel ausgeführt. Manuelle Gesamtsichtprüfung weiterhin als eigener Abnahmepunkt geführt. [Konkrete offene Funktionslücken](RESTLUECKEN_R1.md).


### Nachprüfung der zentralen Suche und visueller Feinschliff

Der erste Prüfstand `5e9352600c7bb95daf96044e414426d32642a3c1` ([CI 52350124950](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52350124950)) bestand die Go-/MariaDB-Prüfung sowie 387/387 Unit-Tests; in zwei Browserprüfungen war der neue Paket-Link-Selektor nicht eindeutig (Paket-, Node- und Observer-Aktion enthalten dieselbe Empfangs-ID). Der gesonderte Compose-TLS-Job brach beim ersten Host-Health-GET mit einem Verbindungsreset ab. Korrektur: exakte Testauswahl, streng begrenzte Wiederholungen ausschließlich des idempotenten Health-GET; kein Überspringen der TLS-/Datenbank-/Browserprüfung. Die visuelle Stichprobe der tatsächlich gerenderten MHC-Zielauswahl und des Ersatztests zeigte zu große Formularabstände und ungünstige Wortumbrüche in der Nachweistabelle. Kompakte responsive Formulare, lesbare Tabellenüberschriften, horizontaler Überlauf nur im Tabellencontainer, korrekt ausgerichtete Einwilligungsfelder und eindeutige kompakte Aktionen sind nachgebessert. Die drei neuen Analyseansichten werden jetzt in beiden Bildschirmgrößen sowie hell/dunkel gerendert. Neue technische und visuelle Prüfung ausstehend.


**Visuelle Nachkontrolle:** Eine mobile Dunkelaufnahme zeigte den außerhalb des Viewports positionierten Sprunglink innerhalb der langformatigen Elementaufnahme; zudem brachen Katalogüberschriften Buchstaben um. Der Sprunglink ist ohne Fokus nun explizit transparent und nicht anklickbar, bleibt bei Tastaturfokus sichtbar und aktiviert weiterhin den Hauptinhalt. Der Observer-Zielkatalog erhält eine lesbare Mindesttabellenbreite und scrollt im eigenen Container. Neue Tastatur-/Fokusregression ergänzt. Erneute Design- und Gesamtprüfung erforderlich.


## Aktueller technischer Prüfstand – 28.12.2026

Quellcommit `a144806f2700c4738453034febda84ace24dc8ac`. [R1-Verifikation 52351838815](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52351838815): **387 von 387 Unit-Tests (86 Dateien), 168 von 168 Playwright-Desktop-/Mobiltests, 4 von 4 echte Compose-TLS-Backend-Browserprüfungen**. Go-Race, Vet und govulncheck ohne Befund; npm audit meldet 0 Schwachstellen. Die Compose-Prüfung bestätigte MariaDB-TLS, Migrationen, Grants, Negativfälle und echten REST-/WebSocket-Datenweg. [Designprüfung 52351838797](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52351838797) erfolgreich; 61 reale Chromium-Testaufnahmen in der [Galerie](images/design-20261228/README.md), einschließlich aller vier Desktop-/Mobil-/Hell-/Dunkel-Varianten für MHC-Zielkatalog, MHC-Ersatztest und zentrale Suche. [Paketbau 52351838880](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52351838880): läuft noch; der letzte vollständig gebaute Quellstand `13d507b7b36041134708bcbc7ead285b299eeb44` ist erfolgreich (fünf ZIP-Archive und SHA-256-Prüfsummen; [Vorabpakete](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52350830695/artifacts/18074885512)).

REST-02 und REST-03 sind im beschriebenen freigegebenen Umfang tatsächlich implementiert und technisch geprüft. Der MHC-Ersatztest bleibt eine neue Sitzung mit neuer Bestätigung; der frühere Test und dessen Empfangsbelege werden nicht automatisch gestoppt oder verändert. Die zentrale Suche verknüpft tatsächlich gespeicherte Empfangsbelege, nicht eine frei erfundene Node-/Observer-Liste. Offene Anforderungen, Daten-/Protokollvoraussetzungen und Abnahmegrenzen sind in [RESTLUECKEN_R1.md](RESTLUECKEN_R1.md) einzeln beschrieben. Keine vollständige manuelle visuelle Abnahme, reale Funkhardware-, SMTP-/Produktivlast- oder Zielserverabnahme behauptet; PR #7 bleibt Draft.

Visuelle Stichprobe nach der letzten Korrektur: MHC-Katalog Desktop hell und Mobil dunkel sowie zentrale Suche Mobil dunkel geöffnet; kein überlagerter Sprunglink, Formular und Tabellencontainer wie vorgesehen. Tabellen sind auf Mobilgeräten horizontal scrollbar. Die vollständige manuelle Einzelbildprüfung aller 61 PNGs bleibt gesondert offen.


## Fortsetzung 29.12.2026

Die [Restlücken-Dokumentation](RESTLUECKEN_R1.md) enthält die commitbezogenen Prüfungen und Korrekturen der neu integrierten Geo-, Scope-, RF- und Trace-Funktionen. R1-Lauf 52452316969: 400/400 Unit, 171/174 Browser und erfolgreiche Backend-/Compose-TLS-Jobs; alle drei Browserabweichungen wurden bearbeitet. Der Folgecommit `2a7ab816` mit zentraler Scope-Kandidatensuche bestand Go-Race/Vet/govulncheck/MariaDB und Frontend-/XAMPP-Build plus Unit-Suite. Die neue vollständige Browserprüfung und alle aktuellen Installationsarchive müssen am abschließenden Quellstand erneut erfolgreich nachgewiesen werden. Kein vollständiger visueller oder Hardware-Nachweis behauptet.


### 29.12.2026 – gemeinsamer zentraler Analysedatenkatalog

MariaDB-Migration 024 (`observer_evidence_catalog`) ergänzt die drei ausdrücklich vom Betreiber freigegebenen Referenzdatensätze Scope-Deklarationen, RF-/TX-Messintervalle und Observerstandorte. Geschützte HTTPS-API und React-Adminverwaltung mit aktueller Rolle, CSRF, einmaliger Passwort-/E-Mail-Code-Step-up, Rate-Limits, Revisionskontrolle, AES-GCM mit separatem Kontext, atomarem Audit und expliziter zeitlicher Freigabe; Ablauf und Entfernung von Daten berücksichtigt. Die Fachmodule nutzen denselben optionalen Katalog, lokale Eingaben bleiben möglich. Keine automatische Funkaktion, automatische MQTT-Statussammlung, unbestätigte Standorte oder Fremdcodekopie. Der Originalfunktionsvergleich und die tatsächlich noch fehlenden Datenquellen stehen in [RESTLUECKEN_R1.md](RESTLUECKEN_R1.md). Tests im Quellcode ergänzt; die Ergebnisse des neuen Quellstands sind gesondert nachzuweisen. Die zuvor vollständige technische Prüfung auf `56a7bdd8` ([52463078665](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52463078665)) war erfolgreich: 400/400 Units, 174/174 Browser und 4/4 Compose-TLS; Sicherheitsprüfungen erfolgreich.


### 29.12.2026 – erfolgreicher Gesamttest des integrierten Analysestands

Quellcommit `5617b3f51743a36ac37b1fd707f3356d2c5db47a`, [R1-Verifikation](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52465055175): 402/402 Unit-Tests (91 Testdateien), 176/176 Desktop-/Mobil-Browserprüfungen, 4/4 Compose-TLS-Browserprüfungen, Go-Race, Vet, MariaDB sowie Frontend-/XAMPP-Build bestanden. Go-Sicherheitsprüfung meldet keine bekannten Schwachstellen; npm-Audit meldet 0. Isolierter Backup/Restore ergab jeweils 19 Tabellen und Schema 24; die neue Katalogtabelle wurde im Restore explizit geprüft. [Designworkflow](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52465055176) erfolgreich: 61 Screenshots mit synthetischen Testdaten. Die vollständige manuelle visuelle, reale Funkhardware- und produktive Serverabnahme ist nicht nachgewiesen. Der Folgecommit erweitert nur die Dokumentation und den Designworkflow zur Aufnahme der bereits im grünen Browserlauf gerenderten RF-/Scope-/Katalog-/Geo-/Trace-Ansichten.

Der [Vorabpaket-Lauf 52465055167](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52465055167) für `5617b3f5` ist ebenfalls erfolgreich. Fünf ZIP-Archive für Linux-/Windows-Backend, KeyHelp-Frontend sowie XAMPP-Standard und bestehenden XAMPP-Ordner; alle fünf SHA-256-Prüfsummen erfolgreich verifiziert. [Installationspakete](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52465055167/artifacts/18121466699) (GitHub-Artefakt, befristet verfügbar). Kein Produktionsdeployment.


### Technischer Gesamtprüfstand des neuen Designs und der RF-/Trace-Erweiterungen, 29.12.2026

Quellcommit `5ad9ff46df2755e65f4e6307125b2cafef40fc1f`. [R1-Verifikation 52508120813](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52508120813): **404/404 Unit-Tests (92 Dateien), 176/176 Browserprüfungen und 4/4 echte Compose-TLS-Backend-Browserprüfungen**. Frontend-/XAMPP-Build, Go-Race, Vet, govulncheck sowie MariaDB-Backup und isolierter Restore (jeweils 19 Tabellen, Schema 24) erfolgreich. npm-Audit: 0 Schwachstellen; Go-Sicherheitsprüfung ohne Befund. [Designworkflow 52508120821](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52508120821) erfolgreich, 103 echte Chromium-Aufnahmen, [Galerie](images/design-20261229/README.md). Original-WebP-Logos bytegleich im Repository, Theme-Zuordnung und tatsächliche Bildladung im Designlauf geprüft. Die vollständige manuelle visuelle, produktive und reale Funk-/SMTP-/Hostingabnahme bleibt offen. REST-01/04/05 benötigen weiterhin autorisierte tatsächliche Datenquellen für automatische Erhebung; REST-06 Polyline bleibt ohne belegte Detailkodierung unsupported, REST-07 automatische Funkwiederholung nicht freigegeben. Keine vollständige Upstream-Parität behauptet. PR #7 bleibt Draft.


### 30.12.2026 – geprüfte historische Wiedergabe und mobile Korrektur

Quellcommit `af711a72a9047b5360845575fad86db2bccb17d6`: [R1-Verifikation 52821841281](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52821841281) alle drei Jobs erfolgreich, **418/418 Unit-Tests (96 Dateien), 186/186 Browserprüfungen, 4/4 Compose-TLS-Browserprüfungen**. TypeScript/Vite, XAMPP-Build, Go-Race, Vet, govulncheck, MariaDB-Backup/Restore erfolgreich. npm-Audit: 0 Schwachstellen. [Designworkflow 52821841629](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52821841629): 127 gerenderte Chromium-Aufnahmen, gezielte Wiedergabetests Desktop/Mobil und Hell/Dunkel erfolgreich. Die erste Sichtprüfung ergab zu enge mobile Tabellenspalten und eine unpassende Zeitreglerfarbe; Korrektur in `af711a72` mit mobilen Belegkarten, erneutem Test und Sichtprüfung der neun ausgewählten [Aufnahmen](images/design-20261230-replay/README.md). Nur diese neun neuen Aufnahmen wurden einzeln visuell geprüft, die übrigen sind automatisiert erzeugte Designnachweise. Keine reale Funk- oder Produktionsprüfung.

Der unabhängige [Paketlauf 52819808724](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52819808724) auf `afe4e441` war erfolgreich (418/418 Unit- und 186/186 Browserprüfungen, fünf ZIP-Dateien mit fünf bestätigten SHA-256-Prüfsummen; [Artefakt](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52819808724/artifacts/18271050085)). Der [Paketlauf für den korrigierten mobilen Quellstand af711a72](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52821841335) ist davon getrennt; auch dieser Paketlauf wurde erfolgreich abgeschlossen. 418/418 Unit- und 186/186 Browserprüfungen bestanden; alle fünf ZIP-Archive für Linux-Backend, Windows-Backend, KeyHelp, XAMPP-Standard und bestehenden XAMPP-Ordner sind tatsächlich gebaut, alle fünf SHA-256-Prüfsummen erfolgreich verifiziert. [Aktuelles Paketartefakt](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52821841335/artifacts/18269867801) (befristet bis 13.01.2027). Keine Produktivinstallation.


### 30.12.2026 – Decoder, MHC-Zielauswahl, Mehrfachbeobachterfilter und MHC-Regionsabgleich

Quellcommit `48adecc2b3ac03b0f1f3524df6ca58319a420774`, [R1-Verifikation 52857068046](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52857068046): alle drei Jobs bestanden – 431/431 Unit-Tests (98 Dateien), 190/190 Playwright-Tests, 4/4 Compose-TLS-Tests; Go-Race, Vet, govulncheck, Vite/XAMPP-Build, npm-Audit (0 Schwachstellen) und MariaDB-Backup/Restore (19 Tabellen, Schema 25 in Quelle und wiederhergestellter isolierter DB) erfolgreich. Kein realer Funk-/Produktivnachweis. Die vorherigen drei neuen Funktionen waren bereits auf `c703f6da` mit [430 Unit-/190 Browser-Tests](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52855729493) erfolgreich verifiziert. Die mobile MHC-Historie erhält anschließend eine beschriftete Belegkartenansicht statt einer breiten Tabelle; gezielte Chromium-Aufnahmen für manuelle Dekodierung, MHC-Scope-Belege und Mindestobserverfilter werden in Hell/Dunkel auf Desktop und Mobil erzeugt. Prüfung des neuen Designstands gesondert.

Der [Prüflauf 52857803039](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52857803039) auf `1e0d122a11ae7aeda92f999cb1fc428285e6fbee` bestätigte erneut 431/431 Unit-, 190/190 Playwright- und 4/4 Compose-TLS-Tests einschließlich Go-Race, Vet, govulncheck, npm-Audit und Backup/Restore von 19 Tabellen (Schema 25). Der [Designlauf 52857803034](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52857803034) erzeugte 139 Chromium-Bilder. Bei der Einzelansicht der 16 gezielten Bilder wurden zu schmale Spalten und unsaubere Wortumbrüche im mobilen Paketdecoder, in der mobilen geografischen Zielauswahl und in den Desktop-Scope-Belegen sichtbar. Deshalb wurden diese drei Ansichten korrigiert, ohne die Auswertungslogik zu ändern; erneuter Prüfstand folgt.


### 30.12.2026 – erneut geprüfte Funktions- und Designkorrekturen

Quellcommit `180433d754116a17190fbc7f6d046310dad3ce08`: [R1-Verifikation 52859475317](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52859475317) erfolgreich (431 Unit-, 190 Playwright-, 4 Compose-TLS-Tests, Go-Race/Vet/govulncheck, npm-Audit ohne Befund, 19 Tabellen Schema 25 wiederhergestellt). [Designworkflow 52859475416](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52859475416) erfolgreich; Korrekturen am mobilen Decoder, geografischer Zielliste und Scope-Belegen visuell geprüft. Noch eine mobile Beschriftung gekürzt. [Vorabpaketlauf 52859475522](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52859475522) erfolgreich mit [fünf geprüften ZIP-Archiven](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52859475522/artifacts/18286415867) und fünf bestätigten SHA-256-Prüfsummen.

Aktueller Quellcommit `d8adf13009b4c22315d2a3464755fb69c06d7a6b`: [R1-Verifikation 52860274719](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52860274719) alle drei Jobs erfolgreich, 431/431 Unit-Tests (98 Dateien), 190/190 Playwright- und 4/4 Compose-TLS-Tests, Go-Race/Vet/govulncheck, Vite/XAMPP-Build, npm-Audit ohne Befund; MariaDB-Backup/Restore bestätigt 19 Tabellen, Schema 25. [Designworkflow 52860274619](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52860274619) erzeugte 139 Original-PNGs, 16 gezielt [visuell geprüft](images/design-20261230-final/README.md); 13 bytegleich zu den bereits überprüften korrigierten Bildern, drei erneut geöffnet und geprüft. Paketdecoder, Mindestobserverfilter, MHC-Geo- und Scope-Auswertung in Hell/Dunkel und Desktop/Mobil. Synthetische Testdaten, keine echte Funk-/SMTP-/Hostingabnahme und keine umfassende manuelle Prüfung aller Ansichten.

Der [Paketworkflow 52860274615](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52860274615) für exakt denselben Quellcommit `d8adf13009b4c22315d2a3464755fb69c06d7a6b` ist erfolgreich. 431/431 Unit- und 190/190 Browserprüfungen sowie die Backend-/Sicherheitsprüfungen erneut bestanden. Fünf ZIP-Archive tatsächlich erzeugt: Linux-Backend amd64, Windows-Backend amd64, KeyHelp-Frontend, XAMPP-Standard und bestehender XAMPP-Ordner. Alle fünf SHA-256-Prüfsummen einzeln als OK bestätigt. [Paketartefakt 18286912282](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52860274615/artifacts/18286912282), verfügbar bis 13.01.2027, 23:23 UTC. Kein produktives Deployment. Dokumentations- und Bilder-Commit enthält keine Anwendungscodeänderung.

## 31.12.2026 – Referenzfixture-, Gateway-, Anwendungs- und Designprüfung

[R1-Verifikation 52950846220](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52950846220), Quellcommit `03373a72f3fab774b479a6b576cddd3080ff8683`: 447/447 Unit-Tests (101 Dateien), 211/211 ausgeführte Playwright-Tests (drei bewusst ausgelassene doppelte Mobil-Projektläufe der gezielt auf 320/390/700 px gesetzten Desktop-Viewport-Tests), 4/4 Compose-TLS- und 4/4 isolierte offizielle Python-SDK-Tests erfolgreich. TypeScript/Vite, XAMPP-Build, Go-Race, Vet, govulncheck, npm-Audit (0 Schwachstellen) und echter MariaDB-Backup/Restore (19 Tabellen, Schema 25) erfolgreich.

Quell- und Protokollnachweise: historische MIT-CoreScope-Originalvektoren, aktuelle SDK-LPP-Parität einschließlich Last und vorzeichenloser Helligkeit, realer SDK-Reader/Dispatcher-Lebenszyklus, geografischer RF-Statusvergleich und benannte Regionsdeklarationen. Der Designlauf auf `221a065e` war erfolgreich: [52950553955](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52950553955), [Galerie 163 Bilder](images/design-20261231/README.md). Automatisierte Regressionsprüfungen und Stichproben von sieben Bildern, keine vollständige manuelle Abnahme, kein echtes Funkgerät, keine produktive SMTP-/Hostingprüfung.

**Aktuelle geprüfte Vorabpakete (31.12.2026):** Quellcommit `03373a72f3fab774b479a6b576cddd3080ff8683`. [Paketworkflow 52950846196](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52950846196) erfolgreich: Linux- und Windows-Backend, KeyHelp-Frontend sowie beide XAMPP-Varianten; alle fünf ZIP-Dateien einschließlich SHA-256-Prüfung. [Installationspakete herunterladen](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52950846196/artifacts/18322724537) (befristetes GitHub-Artefakt, verfügbar bis 14.01.2027, 11:55 Uhr MEZ). Kein produktiv freigegebenes Gateway und keine externe Abnahme.


## 31.12.2026 – direkter geschützter VCR-Historienabruf

[R1-Verifikation 52957620267](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52957620267), Quellcommit `e47812994045b03327467ec4b7445e09e168a85c`: 450/450 Unit-Tests (102 Dateien), 211/211 ausgeführte Playwright-Tests (3 begründete Viewport-Doppelungen ausgelassen), 4/4 Compose-TLS- und 4/4 isolierte offizielle SDK-Tests erfolgreich. TypeScript/Vite, XAMPP-Build, Go-Race, Vet, govulncheck, npm-Audit (0 Schwachstellen) und MariaDB-Backup/Restore (19 Tabellen, Schema 25) erfolgreich.

Die drei neuen Unit-Tests prüfen exakte MariaDB-Dezimalcursor auch oberhalb der JavaScript-Integer-Präzision, Filterübernahme, Abrufgrenze, fehlerhafte Cursorketten und Abbruch. Die erweiterte Desktop-/Mobil-Browserregression prüft mehrseitigen Abruf, chronologische Darstellung und exakte Öffnung des historischen Belegs. [Chromium-Designworkflow](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52957620223): gesamter Designworkflow erfolgreich, 163 gerenderte Aufnahmen. Vier aktualisierte [Observer-VCR-Ansichten](images/design-20261231-vcr/README.md) einzeln visuell geprüft; vollständige Einzelprüfung aller übrigen Ansichten noch offen. [Paketworkflow](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52957620298) erfolgreich abgeschlossen; fünf ZIP-Archive einschließlich SHA-256-Prüfung. [Artefakt](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52957620298/artifacts/18327286593). Kein Nachweis realer Hardware, Produktivbetrieb oder vollständiger Upstream-Parität.


## 01.01.2027 – TRACE-Wire-Vertrag, Regionsverzeichnis und Gateway

[R1-Verifikation 53200476962](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53200476962), Quellcommit `d5aa0d2e40f27451c42b8b6dd5adc6d05c8d9aeb`: 468/468 Unit-Tests (105 Dateien), 217/217 ausgeführte Playwright-Tests (3 begründete Viewport-Doppelungen ausgelassen), 4/4 Compose-TLS- und 6/6 isolierte SDK-/HTTPS-Gateway-Tests erfolgreich. TypeScript/Vite, XAMPP-Build, Go-Race, Vet, govulncheck, npm-Audit (0 Schwachstellen) und MariaDB-Backup/Restore (19 Tabellen, Schema 27) erfolgreich.

[185 Chromium-Aufnahmen](images/design-20270101/README.md) aus [Designworkflow 53200476967](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53200476967), Quellcommit `d5aa0d2e40f27451c42b8b6dd5adc6d05c8d9aeb`. Synthetische Daten oder leere Ansichten; keine vollständige manuelle Einzelabnahme. Die Regionsansicht wurde zwar im Workflow getestet, aber ihr PNG-Glob fehlte bei der Archivierung; im nächsten Lauf wird dieser ausdrücklich mitgesichert.

**Aktuelle geprüfte Vorabpakete (01.01.2027):** Quellcommit `d5aa0d2e40f27451c42b8b6dd5adc6d05c8d9aeb`. [Paketworkflow 53200477039](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53200477039) erfolgreich. [Installationspakete herunterladen](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53200477039/artifacts/18425389284) (befristet bis 15.01.2027, 22:20 Uhr MEZ). Kein Produktivdeployment.

Dieser Nachweis umfasst noch nicht die nachfolgenden zusätzlichen MIT-Originalvektoren und regionalen Pfadverteilungen; dafür ist ein erneuter Prüflauf erforderlich.


## 01.01.2027 – MIT-Originalvektoren, regionale Pfad- und Verkehrsverteilungen

[R1-Verifikation 53202019249](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53202019249), Quellcommit `128485583fe3abfa9b10ae2aa07b2e09cb29676b`: 478/478 Unit-Tests (105 Dateien), 217/217 ausgeführte Playwright-Tests, 4/4 Compose-TLS- und 6/6 SDK-/HTTPS-Gateway-Tests erfolgreich. TypeScript/Vite, XAMPP-Build, Go-Race, Vet, govulncheck, npm-Audit und MariaDB-Backup/Restore erfolgreich.

[193 Chromium-Aufnahmen](images/design-20270101-traffic/README.md) aus [Designworkflow 53202019266](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53202019266), exakt Quellcommit `128485583fe3abfa9b10ae2aa07b2e09cb29676b`. Synthetische Daten oder leere Ansichten; vollständige manuelle Einzelabnahme ausstehend.

Die ADVERT-Ranglistenergänzung ist in diesem Nachweis noch nicht enthalten. Keine produktive Funk- oder Hardwareabnahme.

**Aktuelle geprüfte Vorabpakete (01.01.2027):** Quellcommit `128485583fe3abfa9b10ae2aa07b2e09cb29676b`. [Paketworkflow 53202019232](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53202019232) erfolgreich. [Installationspakete herunterladen](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53202019232/artifacts/18426916765) (befristet bis 15.01.2027, 22:32 Uhr MEZ). Kein Produktivdeployment.


## 01.01.2027 – ADVERT-Rangliste und Repeater-Scope-Drilldown

[R1-Verifikation 53202954802](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53202954802), Quellcommit `cf02cd8ca284f6727796e151a67ec9283480f979`: 479/479 Unit-Tests (106 Dateien), 219/219 ausgeführte Playwright-Tests, 4/4 Compose-TLS- und 6/6 SDK-/HTTPS-Gateway-Tests erfolgreich. TypeScript/Vite, XAMPP-Build, Go-Race, Vet, govulncheck, npm-Audit und MariaDB-Backup/Restore (19 Tabellen, Schema 27) erfolgreich.

[197 Chromium-Aufnahmen](images/design-20270101-rankings/README.md) aus [Designworkflow 53202954800](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53202954800), Quellcommit `cf02cd8ca284f6727796e151a67ec9283480f979`. Synthetische Daten oder leere Ansichten; vollständige manuelle Einzelabnahme ausstehend.

**Aktuelle geprüfte Vorabpakete (01.01.2027):** Quellcommit `cf02cd8ca284f6727796e151a67ec9283480f979`. [Paketworkflow 53202954799](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53202954799) erfolgreich. [Installationspakete herunterladen](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53202954799/artifacts/18427201831) (befristetes GitHub-Artefakt, Ablauf 2027-01-15T21:40:50Z UTC). Kein Produktivdeployment.

Die nächsten globalen Signal-/Rollenstatistiken sind noch nicht Bestandteil dieses Nachweises. Keine Produktiv- oder Hardwareabnahme.


## 01.01.2027 – globale Signal-/Node-Rollenstatistiken und mobile Heatmap

[R1-Verifikation 53203943729](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53203943729), Quellcommit `7586031adde4bf82efc145a7f4841f84654fbbab`: 480/480 Unit-Tests (106 Dateien), 219/219 ausgeführte Playwright-Tests, 4/4 Compose-TLS- und 6/6 SDK-/HTTPS-Gateway-Tests erfolgreich. TypeScript/Vite, XAMPP-Build, Go-Race, Vet, govulncheck, npm-Audit und MariaDB-Backup/Restore (19 Tabellen, Schema 27) erfolgreich.

[201 Chromium-Aufnahmen](images/design-20270101-signals/README.md) aus [Designworkflow 53203943755](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53203943755), Quellcommit `7586031adde4bf82efc145a7f4841f84654fbbab`. Synthetische Daten oder leere Ansichten; vollständige manuelle Einzelabnahme ausstehend.

**Aktuelle geprüfte Vorabpakete (01.01.2027):** Quellcommit `7586031adde4bf82efc145a7f4841f84654fbbab`. [Paketworkflow 53203943708](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53203943708) erfolgreich. [Installationspakete herunterladen](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53203943708/artifacts/18427342923) (befristet bis 15.01.2027, 22:51 Uhr MEZ). Kein Produktivdeployment.

Die nächsten Observer-Ranglisten- und ADVERT-Decoder-Ergänzungen sind noch nicht Bestandteil dieses Nachweises. Keine Produktiv- oder Hardwareabnahme.

## 02.01.2027 – aktueller geprüfter Programmstand

Quellcommit `ea0a11aa085a6d90ef648e642bd83670dbff0f52`; [R1-Verifikation](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53207145679) erfolgreich: 498 Unit-Tests in 109 Dateien, 225 Playwright-Tests, 4 Compose-TLS-Browsertests, 6 SDK-Gateway-Tests; Go-Race/Vet/govulncheck, npm-Audit und MariaDB-Backup/Restore (19 Tabellen, Schema 27) bestanden. [217 Designaufnahmen](images/design-20270102-vcr/README.md) aus [dem erfolgreichen Designlauf](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53207145737). [Vorabpakete](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53207145688/artifacts/18428449890) erfolgreich gebaut. Vollständige visuelle Einzelabnahme sowie reale Hardware-, Hosting- und SMTP-Abnahme bleiben offen.


## 02.01.2027 – Sicherheitsnachtrag und erste Administration

[Verbindlicher Prüfnachweis](SICHERHEIT_2027-01-02_NACHWEIS.md) zum Quellcommit `4d868e792fbbf2bdb054271b45fe99de0f602b3c`: einmalige, auditierte CLI-Erstanlage; versteckte öffentliche Admin-Navigation; getrennte Transport-/WebSocket-Limits; SMTP- und CodeQL-Korrekturen; aktuelle Secret-Inventur. 498/498 Unit-, 225/225 Browser-, 4/4 Compose-TLS- und 6/6 SDK-Tests erfolgreich, Go-Race/Vet/govulncheck, MariaDB-Backup/Restore und CodeQL erfolgreich. [217 neue Screenshots](images/design-20270102-security/README.md). Produktive Edge-/DDoS-/KeyHelp-/SMTP-/Hardware- und unabhängige Sicherheitsabnahme bleiben ausdrücklich offen.

[Paketworkflow 53277592385](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53277592385): fünf ZIP-Archive (Linux-/Windows-Backend, KeyHelp-Frontend sowie XAMPP-Standard und bestehender XAMPP-Ordner) erstellt und alle fünf SHA-256-Prüfsummen erfolgreich verifiziert. [Installationspakete herunterladen](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53277592385/artifacts/18457368495) (befristet bis 16.01.2027, 10:29 Uhr MEZ). Kein Produktivdeployment.


## Passkeys und WAF (02.01.2027)

Quellcommit `0787fd23b0c98aa3e1578d6786b428946b31f384`. [R1-Verifikation](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53282114964): **500/500 Unit-Tests** in 110 Dateien, **227/227 ausgeführte Playwright-Tests** (drei weitere übersprungen), 4/4 Compose-TLS- und 6/6 SDK-Gateway-Tests. Go-Race, Vet, govulncheck, npm-Audit, Secret-Scan und MariaDB-Backup/Restore (21 Tabellen, Schema 28) erfolgreich. [CodeQL](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53282114958): 0 Befunde für Go und JavaScript/TypeScript. [Isolierte WAF-Prüfung](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53282114987): offizielles OWASP CRS-Containerimage, festgeschriebener SHA-256-Digest, harmlose GET-/PUT-Anfragen durchgelassen, nicht erlaubtes PATCH mit 403 blockiert.

Backend: echter kryptografischer WebAuthn-Test mit synthetischem P-256-Schlüssel, MariaDB, registrierten öffentlichen Schlüsseln, Pflichtprüfung nach E-Mail-OTP, falscher UV, falscher Signatur, fremder RP/Origin, Wiederholungsversuch, Sitzungswiderruf und expliziter Offline-Recovery. Frontend: tatsächliche Chromium-WebAuthn-Registrierung und Signatur mit virtuellem CTAP2-Authenticator auf Desktop und Smartphone, separat mit simulierten REST-Antworten; kein gemeinsamer physischer Schlüssel-/Produktiv-SMTP-Test. [Einrichtungs- und Betriebsdokumentation](PASSKEYS_UND_WAF.md).

Passkey-Unterstützung ist integriert; vor produktivem Betrieb alle Admin-Konten mit je zwei Schlüsseln ausstatten. Die anfängliche Anmeldung ohne registrierte Schlüssel bleibt für die Erstanlage/Wiederherstellung erforderlich. WAF-/Origin-Konfigurationsmuster sind im Repository, nicht auf realem KeyHelp/Contabo aktiviert. Vorgelagerter volumetrischer DDoS-Schutz, reale Hardware-/SMTP-/Hosting-Abnahme und unabhängige Sicherheits-/Lastprüfung bleiben offen. Kein Eingriff am Testbot oder Pi.

[225 aktuelle echte Chromium-Aufnahmen](images/design-20270102-passkeys/README.md): 217 aus dem [vollständigen Designlauf](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53282114943), acht Passkey-Aufnahmen aus dem [gezielten zweiten Browserlauf](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53282868312), zwei Tests erfolgreich; unveränderter Anwendungscode, lediglich Screenshot-Test mit reduzierten Animationen. Acht Passkey-Aufnahmen und aktualisierte Adminübersicht visuell kontrolliert; übrige 216 Aufnahmen nicht einzeln erneut manuell abgenommen.
