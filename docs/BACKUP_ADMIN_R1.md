# Backupverwaltung R1 – überprüfbarer Entwicklungsstand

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

## Architektur

Die Administration liest **ausschließlich** Metadaten aus einer **privaten Betreiberablage**; kein öffentlicher SQL-Download, kein Web-Upload, kein Web-Restore, keine beliebigen Server-Dateipfade. Aktueller Entwicklungsstand: SQL-Dump und separate Betreiber-Manifestdatei, private Katalogansicht, SHA256-Vergleich nach manueller Anforderung und ein durch Adminsession, CSRF und frischen Step-up geschützter SQL-Download.

### Serverseitige Konfiguration

Die Go-Dienstumgebung benötigt zwei *tatsächlich vorhandene absolute* Verzeichnispfade, nicht URLs:

- `ANALYZER_BACKUP_DIR`: privates Backupverzeichnis **außerhalb** des öffentlich erreichbaren Apache-Webroots. Eigener Betreiber-Backupbenutzer / Dienstzugriff nur mit minimal notwendigen Rechten.
- `ANALYZER_PUBLIC_ROOT`: der **tatsächliche** über Apache öffentlich ausgelieferte Root des Analyzers. Nur zur zusätzlichen Sicherheitskontrolle. Keine pauschal erfundenen KeyHelp-Pfade übernehmen.

Beide Pfade werden kanonisiert. Auf Linux sind öffentlich zugängliche oder für Unberechtigte beschreibbare Backupverzeichnisse unzulässig; private SQL-Dateien müssen mit Modus 0600 geschützt sein. Symlinks werden beim Dateiauflisten nicht verfolgt; Dateidownloads verwenden das auf den Backup-Root eingeschränkte `os.Root`-Dateisystem. Wenn der eigene Go-Dienst und der Betreiber-CLI-Prozess nicht denselben privaten Dateizugriff besitzen, **keine** Aufweichung auf 0644 vornehmen. Stattdessen Berechtigungs-/Prozessmodell des konkreten Hostings sauber klären.

## Sicherung erzeugen

In einer kontrollierten Betreiber-Shell außerhalb des Webroots:

```sh
# Platzhalterpfad nach tatsächlichem Hosting prüfen, nicht blind übernehmen!
./analyzer -backup-db /PFAD_AUSSERHALB_WEBROOT/analyzer-YYYYMMDD.sql
```

MariaDB-Dump verwendet `--single-transaction`; währenddessen keine Schemaänderungen/DDL ausführen. Der Befehl erfordert lokales DB-Ziel, passende Dienstgeheimnisse und `mariadb-dump`. Nach erfolgreichem SQL-Dump erzeugt die CLI eine private, nur vom Betreiber lesbare Datei `analyzer-YYYYMMDD.sql.meta.json` mit Schema-Version, Zeitstempel, Dateigröße und SHA256-Prüfsumme. Ältere SQL-Dateien ohne Manifest bleiben im Katalog als **nicht geprüft** gekennzeichnet. Bei fehlgeschlagenem Manifest-Schreiben meldet die CLI ausdrücklich einen Fehler; eine SQL-Datei allein ist keine bestätigte Sicherung.

Das Manifest belegt eine zum Erstellungszeitpunkt berechnete Prüfsumme. Ein späterer SHA256-Vergleich kann unbemerkte Dateibeschädigung erkennen. **Es ist keine digitale Signatur und kein Schutz gegen einen Angreifer, der gleichzeitig Datei und Manifest verändern kann.** Es bestätigt weder SQL-Syntax noch einen erfolgreich getesteten Restore.

## Admin-Funktionen und Grenzen

- `GET /api/admin/backups`: nur Administratoren, maximal 50 private Dateien und vorhandene Metadaten.
- `POST /api/admin/backups/verify`: nur Administratoren mit CSRF, eingeschränkter Prüfanfrage (max. 128 MiB), SHA256-Vergleich gegen Manifest, dokumentiertes Ergebnis. Kein Öffnen fremder Verzeichnisse.
- `POST /api/admin/backups/download`: nur Administratoren mit CSRF **und** neuer, einmaliger Passwort-/E-Mail-Step-up-Freigabe; maximal **64 MiB** Browserdownload, rate-limited und auditiert. Große Sicherungen über Betreiber-CLI, nicht Browser.
- **Kein** `restore`-HTTP-Endpunkt, kein SQL-Upload und kein Ausführen beliebiger SQL-Befehle.

Wiederherstellung bleibt die bestehende Offline-CLI `-restore-db /absoluter/pfad.sql -confirm-test-restore`, **nur** in eine zuvor separat angelegte `*_test`-/`*_restore`-Datenbank mit eigenem DB-Nutzer, dessen Berechtigungen ausschließlich auf dieses Ziel beschränkt sind. Restore bereits in MariaDB-CI erprobt, **nicht** auf KeyHelp-Produktion.

## Aufbewahrung, Integrität, Monitoring

Aufbewahrungsfristen, Sicherungsintervalle, Verschlüsselungsschlüssel, Backupspeicher, Zugang und regelmäßige isolierte Restore-Tests müssen der Betreiber anhand der realen Hostingumgebung festlegen. Die Anwendung löscht **keine** Backups automatisch und verspricht keine unbekannte Retention. Eine zweite unabhängige gesicherte Kopie außerhalb des eigentlichen Servers wird vor Produktionsfreigabe empfohlen.

**Offene Abnahme:** Tatsächliche KeyHelp-/XAMPP-Dateirechte, vollständiger Produktionsbackupzyklus, regelmäßige Restoretests, unabhängige Integritätssicherung und vollständige Backup-Automatisierung. Nie im Adminbereich auf produktive Restore-Funktionen klicken oder außerhalb isolierter Tests einspielen.

Technische Primärquelle für pfadgebundene Dateioperationen: https://pkg.go.dev/os#OpenRoot

## Verbindliche Ergänzung – Sicherheitsprüfung 20.10.2026

Die Betreiber-CLI `-backup-db` verlangt nun beide ausdrücklich konfigurierten Verzeichnisse `ANALYZER_BACKUP_DIR` und `ANALYZER_PUBLIC_ROOT`. Die SQL-Zieldatei muss **direkt** im zuvor auf sichere Rechte und Webroot-Abstand geprüften privaten Backup-Ordner liegen, mit einfachem `.sql`-Dateinamen. Das alte Beispiel mit freier absoluter Pfadangabe ist nicht mehr zulässig. Beispiel mit absichtlich nicht festgelegten Host-Pfaden:

```sh
# Diese Variablen vor Aufruf auf die eigenen realen, überprüften Verzeichnisse setzen.
export ANALYZER_BACKUP_DIR="/EIGENER_PRIVATER_BACKUP_ORDNER"
export ANALYZER_PUBLIC_ROOT="/EIGENER_APACHE_WEBROOT"
./analyzer -backup-db "$ANALYZER_BACKUP_DIR/analyzer-YYYYMMDD.sql"
```

Auf Linux erfordert der private Ordner restriktive Zugriffsrechte, insbesondere 0700 für den zuständigen Dienst-/Betreiberzugriff. SQL-Backups und private Manifest-Dateien erhalten 0600. **0744/0755 sind kein Ersatz für ein privates Verzeichnis.** Die separate Testdatenbank bleibt die einzige erlaubte Restore-Zielklasse.

Die geschützte Browser-Downloadfunktion erlaubt nur Sicherungen mit **gültigem privatem Manifest**, berechnet SHA256 aus einem höchstens 64-MiB-großen Speicher-Snapshot, gleicht Größe und Prüfsumme ab und sendet exakt diese geprüften Bytes. Beschädigte, ersetzte oder nicht manifestierte Dateien führen zu HTTP 422 und verbrauchen keine gültige Step-up-Freigabe. Backups ohne Manifest werden im Katalog weiterhin erkennbar gelistet, sind aber **nicht downloadbar**. Die Prüfsumme bleibt **keine kryptografische Herkunftssignatur**.

Die Manifest-Datei darf weder ein Symlink sein noch für andere Benutzer lesbar sein. Die Implementierung vergleicht Dateidentität vor und nach dem Öffnen. Ein nachgewiesener weiterer Schutz ist die explizite Ablehnung sämtlicher Backupendpunkte für `auditor`-Konten.

**CI-Nachweise:** [39400299985](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39400299985) (Fixture-Rechte), [39400596389](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39400596389) (Manifest-Symlink/Modus), [39400905214](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39400905214) (private CLI-Pfade), [39401415084](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39401415084) (geprüfter Browser-Download), [39401761195](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39401761195) (Auditor-Zugriffsverbot). Jeder genannte Lauf hat Frontend und Backend erfolgreich abgeschlossen. Ein Live-KeyHelp-Test, unabhängige Echtheitssignatur und betriebliches Backup-/Retention-Konzept bleiben offen.
