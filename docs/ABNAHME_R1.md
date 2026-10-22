# R1 – aktueller Abnahmestand (Entwicklungsbranch)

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

## Maßgeblicher R1-Gesamtstand — 21.10.2026

**Entwicklungs-HEAD zu dieser Übersicht:** `b9211c16e2fe8083a2495e95be53e9e76935534a` · [Draft-PR #4](https://github.com/theonix77/meshcore-hessen_analizer/pull/4) · [Fehlerliste #3](https://github.com/theonix77/meshcore-hessen_analizer/issues/3). Die folgenden Aussagen gelten vorrangig gegenüber den darunter unverändert dokumentierten **historischen Zwischenständen**.

| Bereich | Code vorhanden | Isoliert geprüft | Vollständige CI auf HEAD | Reale Abnahme | Freigabe |
|---|---|---|---|---|---|
| UI-05, NODE-03/05, ROUTE-01/02, HOP-07, Karte und SNR-Vergleich | Ja | Nur einzelne, gekennzeichnete Prüfungen | **Nein – Jobs starten nicht** | Physische Node-/Funkmessung offen | Nein |
| RX-06: Ereignis-Metadaten, Recording-Import, JSON/CSV/TXT, Monitor | Ja; neue Wertvalidierung und konsistente Test-Fixtures | **Exakte Git-Blob-Version** von `src/privacy.ts` (`07be564ce38e64029a61dcf262eb4fb3d8825652`) mit `tsc --strict` kompiliert; **12** Node.js-Prüfungen bestanden | **Nein – Vitest/Playwright nicht ausgeführt** | Datenschutz-/Browserabnahme offen | Nein |
| Go, Administration, MFA und MariaDB | Code vorhanden | Nur historische, commitbezogene Testergebnisse | **Nein – keine Go-Jobs auf aktuellem HEAD** | SMTP, KeyHelp, Backup-/Restore und XAMPP offen | Nein |
| Paketmonitor-Browser-Filt­er mit korrektem 2-Byte-Flood-Testdatensatz | Test-Fixture korrigiert, Assertions erhalten und erweitert | Gegen tatsächlichen Quellcode geprüft; **kein Browserlauf** | **Nein** | Offen | Nein |

**Letzter vollständig grüner GitHub-CI-Lauf:** [39432217056](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39432217056), ausschließlich für Commit `81978caa`; **nicht** für spätere Commits. **Aktueller Runner-Ausfall:** [39590751574](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39590751574), bei Frontend und Backend jeweils `failure`, **0 ausgeführte Schritte**, keine Joblogs. Die Ursachen-Annotationen kann der verbundene GitHub-Zugriff nicht abrufen; ein Abrechnungs- oder Berechtigungsproblem ist noch keine bestätigte Diagnose.

**Technische Grenze:** Der private Originalbranch kann in der verfügbaren Container-Shell wegen fehlender DNS-Auflösung von `github.com` nicht ausgecheckt werden. Node.js 22 und Go 1.23 sind zudem nicht die im Repository festgelegten Versionen Node 24 und Go 1.26.9. Weder komplette `npm ci`-/Vite-/Vitest-/Playwright-Prüfungen noch Go-Race/Vet/Govulncheck oder isolierte MariaDB 11.4 wurden als vollständiger Repositorylauf ausgeführt. Anleitung: [LOKALE_R1_GESAMTPRUEFUNG.md](LOKALE_R1_GESAMTPRUEFUNG.md).

**Statusdefinition:** `implementiert` = Code vorhanden; `isoliert geprüft` = begrenzte, genau bezeichnete Einzelprüfung; `vollständige CI` = alle Schritte tatsächlich durchlaufen; `CI blockiert` = kein Step ausgeführt und daher weder bestanden noch fachlich fehlgeschlagen; `reale Abnahme` = mit echter Hardware/SMTP/Hosting/Restore nachgewiesen. R1 ist **nicht freigegeben**.

### Historische Zwischenstände und Einzelprüfungen (unverändert erhalten)

**Zuletzt vollständig erfolgreich geprüfter Abschnitt:** GitHub Actions 39432217056 (Commit 81978caa, DATA-03 und UI-04). UI-05 ist noch nicht CI-abgenommen; der letzte Retry endete ohne Runner/Schritte.

| DATA-03 | implementiert / CI-geprüft | src/provenance.ts; src/activityStats.ts; src/storage.ts; src/recordings.ts; src/node.ts | src/activityStats.test.ts; src/storage.test.ts; src/recordings.test.ts | Zeitbasis, Firmware, Herkunft und SNR am realen Companion abnehmen |

**Stand: 20. Oktober 2026. Verbindliche aktuelle Übersicht statt der widersprüchlichen historischen Zwischenstandsnotizen.**

**GitHub-Beleg:** [39411216745](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39411216745), Commit `240be4a2`: Frontend und Go/MariaDB erfolgreich. [39408789796](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39408789796), Commit `81ef5d99`: Generationsschutz sowie Trace-Tag-/Pfadtests erfolgreich. Alle genannten Prüfungen sind automatisiert, **keine** physische PC-Node-, KeyHelp-, XAMPP- oder SMTP-Abnahme.

Statusbegriffe: **implementiert / CI-geprüft** = Code vorhanden und einschlägige automatische Tests/Builds erfolgreich, nicht reale Funkfreigabe; **teilweise** = Code vorhanden, Pflichtteil oder belastbarer Nachweis offen; **R2/deaktiviert** = ausdrücklich nicht in dieser Freigabe; **Betriebsschutz** = produktiven Bot unberührt lassen.

## Aktueller Nachweis und CI-Blockade – 20.10.2026

**Letzter erfolgreich durchgelaufener Branchstand:** [GitHub Actions 39432217056](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39432217056), Commit `81978caa`. UI-05 wurde danach implementiert, **noch nicht automatisch abgenommen**.

- [39432777303](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39432777303): tatsächlich ausgeführter Frontend-Browsertest wegen mehrdeutigem Locator fehlgeschlagen. Anpassung in `632ef335` vorhanden.
- [39434203209](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39434203209): Versuch 3, Backend und Frontend je **null Testschritte, kein Runner**. Ursache im GitHub-Konto/Abrechnungs-/Runnerdienst nicht verifizierbar; kein nachgewiesener Codefehler.
- [39493838165](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39493838165): NODE-03/05-Code bereits committet, aber **wieder beide Jobs vor Schritt 1 fehlgeschlagen**. Das ist **kein** bestandener Build.
- Der neue UI-05-Regressionsfall testet vorhandene Browser-Historie, Export, Navigation und Reload. Mangels auscheckbarem Repository und Runner **noch nicht lokal als kompletter Playwright-Lauf ausgeführt**.
- Offene Abnahmen: echter USB/BLE-Companion, korrekte Modell-/Versionsfelder unterschiedlicher Firmware, Repeater-Kompatibilität, Live-Trace und KeyHelp-/XAMPP-Produktion.

**Freigabestatus: nicht produktionsreif; PR #4 bleibt Draft, `main` unverändert.**

## Ergänzung ROUTE-02 / RX-06 – CI offen

**Commit `dae879ed`** korrigiert zwei konkreten Risiken:
- `src/protocol.ts` interpretiert die Bytes des Paketpfades bei Payloadtyp TRACE nicht mehr irrtümlich als dB-SNR. Hash-Kennungen bleiben Kennungen; echte SNR-Messwerte stammen nur aus vom Companion gemeldeten Signalwerten bzw. der gesondert decodierten Trace-Antwort. Regression: `src/protocol.test.ts`.
- `src/privacy.ts` exportiert im Paketmonitor ausschließlich freigegebene Metadaten, niemals künftige Zusatzfelder wie Nachrichtentexte, private Schlüssel oder Payloads. JSON, CSV und die erweiterte Detailanzeige verwenden diese Reduktion. Regression: `src/privacy.test.ts`.

[GitHub Actions 39494406150](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39494406150) ist **fehlgeschlagen, bevor beide Jobs einen Runner oder einen Testschritt erhielten**. Deshalb lautet die Einordnung **implementiert, CI-Abnahme offen**, nicht fachlich fehlgeschlagen oder erfolgreich getestet. Realer Companion-Funkbetrieb wurde nicht geprüft.

## Mussanforderungen mit Code, Test und verbleibender Abnahme

Die Spalte „Prüfung“ nennt die relevanten Testdateien, **nicht** einen Einzeltestnachweis für jede Aussage. Der grüne CI-Lauf umfasst diese Suite, ersetzt aber keine Einzelabnahme.

| Kennung | Status | Implementierung | Prüfung (CI grün) | Noch offen / reale Abnahme |
|---|---|---|---|---|
| UI-01 | implementiert / CI-geprüft | `src/main.tsx; src/style.css` | `tests/browser.spec.ts` | Desktop-/Mobil- und Barrierefreiheitsabnahme |
| UI-02 | implementiert / CI-geprüft | `src/main.tsx; src/style.css` | `tests/browser.spec.ts` | Desktop-/Mobil- und Barrierefreiheitsabnahme |
| UI-03 | implementiert / CI-geprüft | `src/main.tsx; src/style.css` | `tests/browser.spec.ts` | Desktop-/Mobil- und Barrierefreiheitsabnahme |
| UI-04 | implementiert / CI-geprüft | src/ConnectionStatus.tsx; src/main.tsx; src/node.ts | src/node_connection.test.ts; tests/browser.spec.ts | Echten USB-/BLE-Verlust und Wiederverbindung prüfen |
| UI-05 | implementiert, CI-Abnahme offen | `src/DemoPanel.tsx`; `src/main.tsx` | `tests/browser.spec.ts` – zusätzlicher Export-/Datenschutztest | Testkorrektur und neue Demo-Datenisolation noch nicht im Runner ausgeführt; kein reales Node-Verhalten damit abgenommen |
| NODE-01 | implementiert / CI-geprüft | `src/node.ts; src/transport.ts; src/protocol.ts` | `src/node_connection.test.ts; src/transport.test.ts` | Physischer PC-Node (USB und BLE, reale Firmware) |
| NODE-02 | implementiert / CI-geprüft | `src/node.ts; src/transport.ts; src/protocol.ts` | `src/node_connection.test.ts; src/transport.test.ts` | Physischer PC-Node (USB und BLE, reale Firmware) |
| NODE-03 | implementiert, CI-Abnahme offen | `src/node.ts`; `src/deviceInfo.ts`; `src/main.tsx` | `src/deviceInfo.test.ts`; `src/node_connection.test.ts` | Formatversion, Modell, Build, Firmwarestring, verfügbare Radiowerte hinzugefügt; CI-Runners fehlen, echte Firmwareprüfung offen |
| NODE-04 | implementiert / CI-geprüft | `src/node.ts; src/transport.ts; src/protocol.ts` | `src/node_connection.test.ts (Generationsschutz/USB-Abbruch)` | Physischer PC-Node (USB und BLE, reale Firmware) |
| NODE-05 | implementiert, CI-Abnahme offen | `src/deviceInfo.ts`; `src/node.ts`; `src/main.tsx`; `src/routeValidation.ts` | `src/deviceInfo.test.ts`; `src/node_connection.test.ts` | Mehrbyte-Trace nur bei vollständiger gemeldeter Firmwareversion ab 1.11, unbekannte Version sperrt Traces; Repeater-Firmware weiterhin nicht fernverifizierbar |
| NODE-06 | implementiert / CI-geprüft | `src/node.ts; src/transport.ts; src/protocol.ts` | `src/node_connection.test.ts; src/transport.test.ts` | Physischer PC-Node (USB und BLE, reale Firmware) |
| HOP-01 | implementiert / CI-geprüft | `src/node.ts; src/routeValidation.ts; src/Map.tsx; src/traceComparison.ts` | `src/node_connection.test.ts; src/routeValidation.test.ts; src/traceComparison.test.ts` | Echter Funk-Trace und geordneter SNR-Pfad |
| HOP-02 | implementiert / CI-geprüft | `src/node.ts; src/routeValidation.ts; src/Map.tsx; src/traceComparison.ts` | `src/node_connection.test.ts; src/routeValidation.test.ts; src/traceComparison.test.ts` | Echter Funk-Trace und geordneter SNR-Pfad |
| HOP-03 | implementiert / CI-geprüft | `src/node.ts; src/routeValidation.ts; src/Map.tsx; src/traceComparison.ts` | `src/node_connection.test.ts; src/routeValidation.test.ts; src/traceComparison.test.ts` | Echter Funk-Trace und geordneter SNR-Pfad |
| HOP-04 | implementiert / CI-geprüft | `src/node.ts; src/routeValidation.ts; src/Map.tsx; src/traceComparison.ts` | `src/node_connection.test.ts; src/routeValidation.test.ts; src/traceComparison.test.ts` | Echter Funk-Trace und geordneter SNR-Pfad |
| HOP-05 | implementiert / CI-geprüft | `src/node.ts; src/routeValidation.ts; src/Map.tsx; src/traceComparison.ts` | `src/node_connection.test.ts; tests/browser.spec.ts` | Geräte-ACK, Timeout und echte Funkantwort am PC-Node abnehmen |
| HOP-06 | implementiert / CI-geprüft | `src/node.ts; src/routeValidation.ts; src/Map.tsx; src/traceComparison.ts` | `src/node_connection.test.ts; src/routeValidation.test.ts; src/traceComparison.test.ts` | Echter Funk-Trace und geordneter SNR-Pfad |
| HOP-07 | teilweise | `src/Map.tsx; src/node.ts` | `tests/browser.spec.ts` | Bestätigte Pfade mit echter Hardware und allen Hashbreiten abnehmen |
| HOP-08 | implementiert / CI-geprüft | `src/node.ts; src/routeValidation.ts; src/Map.tsx; src/traceComparison.ts` | `src/node_connection.test.ts; src/routeValidation.test.ts; src/traceComparison.test.ts` | Echter Funk-Trace und geordneter SNR-Pfad |
| HOP-09 | implementiert / CI-geprüft | `src/node.ts; src/routeValidation.ts; src/Map.tsx; src/traceComparison.ts` | `src/node_connection.test.ts; src/routeValidation.test.ts; src/traceComparison.test.ts` | Echter Funk-Trace und geordneter SNR-Pfad |
| HOP-10 | implementiert / CI-geprüft | `src/node.ts; src/routeValidation.ts; src/Map.tsx; src/traceComparison.ts` | `src/node_connection.test.ts; src/routeValidation.test.ts; src/traceComparison.test.ts` | Echter Funk-Trace und geordneter SNR-Pfad |
| RX-01 | implementiert / CI-geprüft | `src/node.ts; src/main.tsx; src/Activity.tsx` | `src/protocol.test.ts; tests/browser.spec.ts` | Live-RX mit realem Companion |
| RX-02 | implementiert / CI-geprüft | src/MonitorPanel.tsx; src/monitorFilters.ts; src/Activity.tsx | src/monitorFilters.test.ts; src/activityStats.test.ts; tests/browser.spec.ts | Echte Funk-Empfangsfilter/Signale noch mit PC-Hardware abnehmen |
| RX-03 | R2 / deaktiviert | `docs/Observer.md` | `keine R1-Observerausführung` | R2-Freigabe fehlt |
| RX-04 | R2 / deaktiviert | `docs/Observer.md` | `keine R1-Observerausführung` | R2-Freigabe fehlt |
| RX-05 | R2 / deaktiviert | `docs/Observer.md` | `keine R1-Observerausführung` | R2-Freigabe fehlt |
| RX-06 | teilweise | `src/node.ts; src/storage.ts` | `src/protocol.test.ts` | Datenschutzprüfung Export/LocalStorage und echter Nachrichtenereignisse |
| NET-01 | teilweise | `src/Map.tsx; src/node.ts` | `tests/browser.spec.ts` | Nur lokale Kontaktstationen; Observer-Anteile R2 |
| NET-02 | implementiert / CI-geprüft | src/Map.tsx; src/mapFilters.ts | src/mapFilters.test.ts; tests/browser.spec.ts | Kartenquellen und Zeiten mit realen Stationen prüfen |
| NET-03 | implementiert / CI-geprüft | src/Map.tsx; src/mapEvidence.ts | src/mapEvidence.test.ts; tests/browser.spec.ts | Stationsdetails mit realen Koordinaten prüfen |
| NET-04 | implementiert / CI-geprüft | `src/Map.tsx; src/main.tsx` | `tests/browser.spec.ts` | Reale Anzeige mit Datenquelle und Zeitstempel prüfen |
| ROUTE-01 | teilweise | `src/protocol.ts; src/routeAnalysis.ts` | `src/protocol.test.ts` | Protokollversionsabdeckung/Fremdpakete mit realen Daten ergänzen |
| ROUTE-02 | teilweise | `src/protocol.ts; src/routeAnalysis.ts` | `src/protocol.test.ts` | Reale Scope-/Transport-Rahmen und Suche verifizieren |
| ROUTE-03 | implementiert / CI-geprüft | `src/protocol.ts; src/routeAnalysis.ts` | `src/protocol.test.ts; src/routeAnalysis.test.ts` | Reale Routing- und Scope-Metadaten |
| ROUTE-04 | teilweise; Observer R2 | `src/main.tsx; src/routeAnalysis.ts` | `src/routeAnalysis.test.ts` | Filter nach Observer erst bei expliziter R2-Freigabe |
| PI-01 | Betriebsschutz (R1) | `docs/Observer.md; AGENTS.md` | `kein produktiver Integrationstest (absichtlich deaktiviert)` | Bot wird im Projekt nicht verändert; unveränderten Realbetrieb beim Rollout abnehmen |
| PI-02 | R2 / deaktiviert | `docs/Observer.md; AGENTS.md` | `kein produktiver Integrationstest (absichtlich deaktiviert)` | Nur nach R2-Freigabe |
| PI-03 | R2 / deaktiviert | `docs/Observer.md; AGENTS.md` | `kein produktiver Integrationstest (absichtlich deaktiviert)` | Nur nach R2-Freigabe |
| PI-04 | R2 / deaktiviert | `docs/Observer.md; AGENTS.md` | `kein produktiver Integrationstest (absichtlich deaktiviert)` | Nur nach R2-Freigabe |
| PI-05 | R2 / deaktiviert | `docs/Observer.md; AGENTS.md` | `kein produktiver Integrationstest (absichtlich deaktiviert)` | Nur nach R2-Freigabe |
| PI-06 | R2 / deaktiviert | `docs/Observer.md; AGENTS.md` | `kein produktiver Integrationstest (absichtlich deaktiviert)` | Nur nach R2-Freigabe |
| PI-07 | R2 / deaktiviert | `docs/Observer.md; AGENTS.md` | `kein produktiver Integrationstest (absichtlich deaktiviert)` | Nur nach R2-Freigabe |
| TEST-01 | implementiert / CI-geprüft | `src/node.ts; src/main.tsx` | `src/node_connection.test.ts; tests/browser.spec.ts` | Realer PC-Node |
| DATA-01 | implementiert / CI-geprüft | `src/storage.ts; src/node.ts` | `src/traceComparison.test.ts; tests/browser.spec.ts` | Import-/Export-Beobachtung unter Browsern |
| DATA-02 | implementiert / CI-geprüft | `src/storage.ts; src/node.ts` | `src/traceComparison.test.ts; tests/browser.spec.ts` | Import-/Export-Beobachtung unter Browsern |
| DATA-03 | implementiert / CI-geprüft | src/provenance.ts; src/activityStats.ts; src/storage.ts; src/recordings.ts; src/node.ts | src/activityStats.test.ts; src/storage.test.ts; src/recordings.test.ts | Zeitbasis, Firmware, Herkunft und SNR am realen Companion abnehmen |

## Serverseitige Administration (spätere verbindliche R1-Sicherheitspräzisierung)

- **Vorhanden und automatisiert getestet:** Argon2id, E-Mail-Code pro Login, MariaDB-Sessions, CSRF, Brute-Force-Sperre, Sicherheitsaudit/-alarmierung; `admin`/`auditor` mit serverseitig verweigernden Rollenprüfungen, einmaliger Step-up; Konten-/Einladungs-/Rollen-/E-Mail-/Passwortverwaltung; kontrollierte Offline-Recovery; privater Backupkatalog, SHA256-Manifest, geschützte Verifikation/Downloads und Testdatenbank-Restore. Dateien unter `backend/`, `src/Admin.tsx`; Tests unter `backend/*_test.go`, `tests/browser.spec.ts`. Siehe `docs/RBAC_ADMIN_R1.md`, `docs/BACKUP_ADMIN_R1.md` und `docs/SICHERHEIT_ADMIN_R1.md`.
- **Nicht nachgewiesen:** Sicherheit realer SMTP-Zustellung, KeyHelp-Webserverbetrieb, Minimalrechte MariaDB, Browser-/Hardwarematrix, externe Penetrationsprüfung, operative Backup-Aufbewahrung und echte Betreiber-Identitätsprüfung bei Verlust des E-Mail-Kontos.
- Die Recovery bei verlorenem E-Mail-Postfach bleibt **absichtlich offline und betreiberkontrolliert**. Keine öffentliche Bypass-Route.
- Keine SQL-Restore-Webroute, keine automatische Pi-/MQTT-Observer-Datenaufnahme.

## Freigabegrenze und nächste Arbeit

**Kein Merge und keine Produktivfreigabe.** R1-Aufgaben mit größtem Nutzwert sind Node-Firmware-/Featureabgleich, reale USB-/BLE-Abnahme, verlässliche Trace-Korrelation, fehlende Karten-/Monitorfilter und echte Funk-Routentests. Frühere CI-Nachweise und historische Zwischenstände bleiben in [ABNAHME_R1_HISTORIE.md](ABNAHME_R1_HISTORIE.md) erhalten. Diese historische Datei beschreibt nicht den heutigen Funktionsstand.

## Ergänzter Export-Sicherheitstest (20.10.2026)

Lokale Test-/Paket-CSV-Exporte verwenden nun eine gemeinsame feldweise Escape-Funktion (`src/storage.ts`, `src/main.tsx`) gegen naheliegende Formelausführung in Tabellenkalkulationen. Nachweis: `src/storage.test.ts` und [GitHub Actions 39411216745](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39411216745), beide Jobs erfolgreich. Dieser Schutz ist laut OWASP bei erneutem Speichern/Öffnen **nicht absolut**; entsprechend keine unbedingte Excel-/LibreOffice-Sicherheitsgarantie.

## Kartenfilter mit nachgewiesener Quelle (20.10.2026)

`src/mapFilters.ts` filtert ausschließlich die vom lokalen Companion gelieferten Kontaktstationen nach Repeater/anderen Kontaktarten und vom Gerät gemeldetem „zuletzt beobachtet“ (24 Stunden, 7 Tage, unbekannt). Unbekannte, fehlerhafte oder in der Zukunft liegende Zeitstempel werden **nicht** als aktuelle Beobachtung gewertet. `src/Map.tsx` zeigt den Filter und die Zahl der tatsächlich mit Koordinaten darstellbaren Stationen; keine externen Kartendienstanfragen. Tests: `src/mapFilters.test.ts`, `tests/browser.spec.ts`. [CI 39411216745](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39411216745): Frontend und Backend erfolgreich. Quellenfilter und physische Node-/Kartenabnahme bleiben offen. Keine angebliche Online-Verfügbarkeit.


## Entwicklung 20.10.2026 – nachvollziehbare Testgrenzen

DATA-03: Aktionen 39430967460 und 39431580400 erfolgreich. Lokale Trace-Bestätigung und RX-Kurve trennen Dateiimporte, unverifizierte Tests, unbekannte Quellen und fehlende SNR. Zeitbasis, Firmware, Companion-Protokoll und Unsicherheit stehen, soweit bekannt, auch in lokalen Exporten und rückwärtskompatiblen Importen.

UI-04: Lauf 39432217056 erfolgreich. USB/BLE-Typ, letzter echter Geräteempfang, Verbindungsabbruch und frühere Daten sind im Browser unterscheidbar. Physische Geräteabnahme bleibt offen.

UI-05: Demomodus nach Opt-in und ohne Änderung echter Node-/Historien-/Exportdaten programmiert. In Lauf 39432777303 scheiterte allein ein mehrdeutiger Browser-Testlocator (Aktivierungsbutton gegen Banner). Der Locator ist korrigiert (632ef335); Lauf 39433360469 scheiterte zweimal vor Runner-Start. Keine CI-Freigabe für UI-05.

## NODE-03/NODE-05, UI-05 und RX-06 – Entwicklung 21.10.2026 (GitHub-CI blockiert)

| Pflichtpunkt | Codezustand | Automatisierte Abnahme / Grenze |
|---|---|---|
| UI-05 | Demomodus war bereits vorhanden; in `tests/browser.spec.ts` jetzt SPA-Navigation statt Reload bei aktiviertem Demo, zusätzlich erneuter Reload-Reset-Test | **CI nicht ausgeführt**. Vollständiges React-/Playwright-E2E lokal mangels Projektabhängigkeiten nicht ausführbar; UI-05 nicht freigeben |
| NODE-03 | `src/protocol.ts` prüft gültigen SELF_INFO-Typ und fehlerfreies UTF-8 im Gerätenamen. Nullen als öffentliche Kennung werden nicht fälschlich als vorhandene Kennung ausgegeben | Neue Regressionstests im Repo; physischer Companion bleibt ungetestet, CI blockiert |
| NODE-05 | `src/deviceInfo.ts` sperrt Trace bei unbekanntem Geräteinfo-Format, Firmware-Major, unvollständiger Versionsangabe und Vorabversion; 8-Byte-Tracebreite ohne veröffentlichten Kompatibilitätsbeleg aus aktiven Auswahlmöglichkeiten entfernt. Nachrichten-Pfadhash-Modus wird separat vom Trace angezeigt | **11 isolierte lokale Parser-/Fähigkeitsassertions nach `tsc --strict` bestanden** (manuell nachgebildetes, aktualisiertes Modul); *kein* `npm test` des vollständigen Repositorys und kein CI |
| RX-06 | `src/privacy.ts`, `src/MonitorPanel.tsx`, `src/recordings.ts`: Unvertrauenswürdige Ereignistypen, Quellen, Firmware-Freitexte und Importtyp-Details nicht mehr unkontrolliert in JSON-/CSV-Exports spiegeln; Export-Freitexte durch feste technische Texte ersetzt | Neue Vitest-Regressionstests im Repository; **6 lokale isolierte Sanitizer-Assertierungen** bestanden, gesamter Build/CI offen |
| HOP-07 / ROUTE-01/02 | Bereits vorhandene Implementierung unverändert erhalten | Weitere fachliche Erweiterung/Live-Hardwareabnahme weiterhin offen |

**CI-Verifikation:** Der zuvor erfolgreiche Lauf [39432217056](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39432217056) ist nur ein historischer Beleg für Commit `81978caa`. Nach dem Ursprungslauf 39432777303 mit konkretem Playwright-Locator-Fehler wurden dessen Testlocator korrigiert. Die folgenden fehlgeschlagenen Läufe (u. a. 39434203209, 39494564524 und zuletzt vor Dokumentationscommit [39562574175](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39562574175)) meldeten **je zwei fehlgeschlagene Jobs mit null Schritten und ohne Runnername**. Logdownload der beiden Jobs 39494564524 ergab HTTP 404/BlobNotFound. Ein Codefehler wurde dadurch nicht gezeigt, die Ursache der Runner-Bereitstellung aber **nicht beweisbar geklärt**. Konto-Abrechnung, Actions-Limits und GitHub-seitige Bereitstellung können ohne entsprechende administrative Einsicht nicht bestätigt werden.

**Strikte Freigabegrenze:** Kein erfolgreicher GitHub-CI-Lauf für die neuen Änderungen; keine reale WebSerial-/BLE-/Trace-Hardwareabnahme; keine Produktivfreigabe, kein Merge und kein Eingriff in Testbot, Observer oder Hosting.

### HOP-07 – zusätzlicher Nachweis je Funkabschnitt, 21.10.2026

`src/hopEvidence.ts` mit `src/hopEvidence.test.ts` ergänzt. Die Hop-Test-Oberfläche zeigt pro ausgewähltem Abschnitt **nur geplant**, **Hash mehrdeutig** oder **historisch lokal durch passende Trace-Antwort bestätigt**. Für eine Bestätigung müssen die ganze Route, die vollständige symmetrische Hashsequenz, die Hashbreite/Flags, ein eindeutiger Kontaktbezug sowie Tag und Antwortstatus übereinstimmen. Import, Geräte-ACK, falsches Tag und fremde oder kollidierende Hashes zählen niemals als lokaler Funknachweis. Eine historische Trace-Antwort wird nicht als aktuelle Online-Verfügbarkeit interpretiert.

**Testgrenze:** Sechs isolierte lokale Assertionen (aus dem überprüften TS-Modul manuell übertragene Logik) nach `tsc --strict` erfolgreich. Zusätzliche Vitest-Regressionen im Repository, **vollständige GitHub-CI-Ausführung weiterhin nicht erfolgt**. HOP-07 daher nur **implementiert, begrenzt lokal geprüft, CI offen**; reale Funkmessung ausstehend.


## Fortsetzung ROUTE-01/ROUTE-02 – 21.10.2026 (CI-Abnahme offen)

Auf Basis des aktuellen Heads `3207d425` wurden belegte Payload-Version-1-Typen von reservierten Typen (12–14) und noch unbestätigten künftigen Payload-Versionen getrennt. Die bisherigen Kopf-, Pfad- und Transportcode-Dekoder bleiben unverändert; verschlüsselte Inhalte werden nicht entschlüsselt. Die Routingansicht zählt Pakettypen und Transportcode-Paare nach lokal, importiert und unbekannt. Der erste Transportcode beschreibt eine aus dem Scope abgeleitete numerische Kennung; der zweite ist reserviert, kein weiterer bestätigter Scope. Hash- und Transportcode-Treffer beweisen weder Weiterleitung noch tatsächliche Region.

Neue Regressionen: `src/protocol.test.ts`, `src/routeAnalysis.test.ts`. **Implementiert, GitHub-CI offen**, keine reale Paketmitschnitt-/Firmwareabnahme. Grundlage: https://github.com/meshcore-dev/MeshCore/blob/main/docs/packet_format.md und https://github.com/meshcore-dev/MeshCore/blob/main/src/Packet.h . PR bleibt Draft, keine Produktivfreigabe.


## HOP-07: einheitlicher Trace-Nachweis auf Karte und in Stationsdetails (21.10.2026)

Die bisherige Karte zeigte blaue Linien bereits bei einem gespeicherten Status `Antwort empfangen` mit einzeln eindeutig auflösbaren Antwort-Hashes. Das prüfte weniger als die Hop-Ansicht. `validatedLocalTrace` ist jetzt der gemeinsame strengere Nachweis für Hop-Ansicht, Stationsdetails und blaue Karte: lokaler Empfang statt Import, passend korrelierte Tag-/Auth-/Hashbreiten-Flags, vollständige Hin-/Rückroute und SNR-Reihe sowie eindeutig bekannte Repeater. Ein Geräte-ACK alleine, fremde Hashes oder eine gespeicherte Statusbezeichnung gelten nicht als Funkbestätigung. Auch ein geprüfter historischer Trace belegt nicht die aktuelle Erreichbarkeit. Neue Regressionstests; vollständige CI- und Hardwareabnahme offen.


## RX-06 – tatsächliche Testhistorien-Exportlücke (21.10.2026)

Nach Codeprüfung wurde ein konkretes Informationsabflussrisiko festgestellt: `exportTests` übernahm das gesamte `reply`-Objekt inklusive etwaiger künftiger oder eingeschleuster Zusatzfelder, und JSON/CSV/TXT gaben beliebige Freitexte aus. Jetzt werden ausschließlich bekannte Trace-Metadaten selektiv übernommen; unerwartete Felder, unzuverlässige Firmware-/Herkunftsangaben, Freitext-Details und Unsicherheits-Freitext werden nicht exportiert. `diagnosticReport` verwendet dieselbe geprüfte Archivansicht wie JSON und CSV; `saveHistory` persistiert dieselbe datensparsame Ansicht. Das verändert bewusst die Detailtiefe nach erneutem Laden: Freitext-Fehlertexte werden nicht archiviert. Regressionstests in `src/storage.test.ts`. **Neue Tests noch nicht als vollständige CI bestanden; keine echte Hardwareabnahme und keine R1-Freigabe.**


## Gesamtprüfung erneut offen nach RX-06 – 21.10.2026

**Aktueller zu prüfender Commit `9d899c42`; kein vollständiger CI-Erfolg.** [39572127678](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39572127678): `frontend` und `backend` ohne ausgeführte Schritte fehlgeschlagen. Die zuvor vorhandenen grünen Ergebnisse gelten nur für Commit `81978caa` und ältere Zwischenstände. Neue Dateien/Regressionen für UI-05, NODE-03/05, HOP-07, ROUTE-01/02 und RX-06 sind nicht als GitHub-CI-abgenommen zu deklarieren. Verfügbare gezielte Einzelprüfungen sind in [TESTS.md](TESTS.md) mit ihren Grenzen bezeichnet. **Nicht produktionsreif, Draft-PR bleibt Draft, echte Hardware-/SMTP-/KeyHelp-/XAMPP-Prüfung offen.**


## HOP-Signalvergleich – fachliche Korrektur (21.10.2026)

`compareTraces` akzeptierte bislang bereits zwei `reply`-Objekte mit gleicher Hashfolge, auch wenn `status` nur `An Gerät übergeben` war oder die Antwort nicht mit Tag/Flag/Pfad korrelierte. Jetzt sind der bestätigte Empfangsstatus, die zur Hashbreite passende Flagkodierung, die vollständige Hin-/Rückroute, gültige SNR-Reihen und bei lokal als bestätigt gewerteten Tests die Tag-Korrelation Voraussetzung des Vergleichs. Importierte vollständige historische Antworten dürfen weiterhin **nur mit Herkunftswarnung** verglichen werden und sind keine Live-Bestätigung. Neue Regressionen in `src/traceComparison.test.ts`; vollständige CI- und Hardwareabnahme offen.


## RX-06 Nachkorrektur – Statusfreitext im Testexport (21.10.2026)

Im RX-06-Audit wurde festgestellt, dass ein aus einer historischen Datei übernommener `status` trotz der bisherigen Freitextbereinigung unverändert in JSON/CSV/TXT gelangen konnte. Der Export akzeptiert nun nur die sieben vom lokalen Testzustandsautomaten tatsächlich genutzten Statuswerte; unbekannte historische Werte werden mit `Unbekannt` gekennzeichnet. Der Import bleibt rückwärtskompatibel, der Originalstatus wird nicht als Funkbestätigung nachgewiesen. Zusätzlicher Regressionstest in `src/storage.test.ts`. GitHub-CI und reale Abnahme weiterhin offen.


## HOP-07 – ausgewählte Hashbreite bei historischer Bestätigung (21.10.2026)

Eine tatsächlich vorhandene Inkonsistenz wurde korrigiert: `hopEvidence` akzeptierte bisher einen alten lokal bestätigten Trace auch dann als Bestätigung der aktuellen Hop-Ansicht, wenn der Nutzer zwischenzeitlich eine andere Trace-Hashbreite ausgewählt hatte. `matchConfirmedTrace` gleicht nun ausdrücklich `hashWidth` gegen die aktuelle Auswahl ab. Die Kartenansicht darf weiterhin korrekte historische Traces unabhängig von der aktuellen Auswahl darstellen, aber die neue Testvorschau verwechselt unterschiedliche Hashbreiten nicht mehr. Regressionstest in `src/hopEvidence.test.ts`; vollständige Repository-CI und reale Funkabnahme offen.


## Alternative Gesamtabnahme und noch fehlende GitHub-Annotationen (21.10.2026)

Eine [vollständig reproduzierbare Anleitung](LOKALE_R1_GESAMTPRUEFUNG.md) wurde ergänzt. Mangels berechtigtem lokalem Repository-Checkout, Node-24-/Go-1.26.9-Umgebung und MariaDB 11.4 wurden die darin aufgelisteten Gesamttests **nicht ausgeführt**. Der neueste CI-Lauf [39579158050](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39579158050) scheiterte erneut vor den Tests. Für die exakte Runner-Blockadeursache fehlen die beiden über GitHub-Webinterface sichtbaren Check-Run-Fehlerannotationen. Freigabe unverändert gesperrt; PR Draft, `main` unverändert.


### Aktualisierung RX-06/ROUTE-02 – verifizierte Originalmodule (21.10.2026)

Die beiden Originalmoduldateien `src/privacy.ts` und `src/recordings.ts` wurden mit ihren Git-Blob-Hashes abgeglichen, mit `tsc --strict` kompiliert und in **24 gezielten Node.js-Einzelprüfungen** verwendet. Der Recording-Modultest nutzte einen ausdrücklich begrenzten Protokoll-Teststub für den nicht getesteten Raw-RX_LOG-Zweig; er darf nicht als vollständiger Import-, Browser- oder Original-Repository-Test ausgegeben werden. Ein neuer integrierter Vitest-Test stellt Replay→Whitelist-Export mit bestätigter Importherkunft dar. Testmatrix / Logs / genaue Abgrenzungen: [TESTS.md](TESTS.md). R1 und Hardware-/SMTP-/DB-/Deployment-Abnahme bleiben gesperrt.


## Datenintegrität und Importdarstellung – Stand 21.10.2026 nach f3a7bc9f

Weitere R1-Korrekturen im Entwicklungsbranch: historische Trace-Antworten werden nicht länger auf einen erfundenen Auth-Wert `0` umgeschrieben; nur mit Header, Status, Route, Hashbreite, vollständigem Hin-/Rückpfad und gegebenenfalls lokalem Test-Tag korrelierte SNR-Reihen werden weitergegeben. Importierte Freitexte werden bereits für die lokale Historienansicht bereinigt; formatgültige ältere Dateien bleiben lesbar. Die synthetische vollständige Import-/Speicher-/Wiederimport-/Vergleichs-Regression liegt in `src/storage.test.ts` vor. CSV-Testkonflikt in `src/protocol.test.ts` behoben, Sicherheitsabsicht unverändert. **Neuere Änderungen: vollständige CI und tatsächliche Browserausführung offen; reale Geräte-/SMTP-/KeyHelp-/XAMPP-/MariaDB-Abnahmen offen. Nicht freigegeben.**
