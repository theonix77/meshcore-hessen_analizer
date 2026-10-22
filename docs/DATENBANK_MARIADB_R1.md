# Verbindliche Datenbankentscheidung R1 — MariaDB/MySQL statt SQLite

## R1 – DB-TLS-Transportgrenze / Admin-Sicherheitsprüfung (22.10.2026)

**Code-HEAD:** [`461ea37bd495a60ca98bf8debcdb6d1a3ca8281f`](https://github.com/theonix77/meshcore-hessen_analizer/commit/461ea37bd495a60ca98bf8debcdb6d1a3ca8281f). `main` und das Draft-Stadium von PR #4 bleiben unverändert.

**Nachgewiesener Konfigurationsfehler:** `backend/store.go::mysqlConfig` erlaubte vorher `DB_TLS_MODE=disabled` auch für einen *entfernten* `DB_HOST`, sofern die **davon unabhängige HTTP-Listen-Option** `ANALYZER_CONTAINER_BIND=1` gesetzt war. Damit konnte der Go-MySQL-Client Zugangsdaten über unverschlüsseltes TCP zu einem externen Datenbankhost senden. `ANALYZER_CONTAINER_BIND` ist keine Sicherheitsprüfung für die DB-Verbindung. Der Code erlaubte z. B. `DB_HOST=192.0.2.25`, `DB_TLS_MODE=disabled` und `ANALYZER_CONTAINER_BIND=1`.

**Korrektur:** `mysqlConfig` akzeptiert `disabled` nur noch mit dem strikt geprüften Host `localhost` oder einer tatsächlichen IP-Loopback-Adresse. Die neue Hilfsfunktion `unencryptedDatabaseHostAllowed` in `backend/db_transport_policy.go` ist unabhängig von der HTTP-Bind-Option und prüft mit `net.ParseIP(host).IsLoopback()`. Ferne Adressen und Docker-Netzwerk-Hostnamen benötigen weiterhin `DB_TLS_MODE=required` mit dem bestehenden MySQL-Treiber-TLS-Check. Für isolierte lokale XAMPP-/MariaDB-Tests bleibt `127.0.0.1` mit `disabled` zugelassen. Produktivkonfigurationen **nicht** automatisch verändern; vor dem Deployment die reale TLS-DB-Verbindung überprüfen.

**Testdateien:** `backend/db_transport_policy_test.go` (14 Tabellenfälle einschließlich IPv4/IPv6, entfernten Netzen, gefährlichen Namensvarianten) sowie `backend/store_security_test.go` (direkte `mysqlConfig`-Regression mit `ANALYZER_CONTAINER_BIND=1`, externem Host und den erlaubten TLS-/Loopback-Fällen). Der bisherige Login/OTP-/Session-/RBAC-/Backupcode wurde nicht verändert.

**Tatsächlich ausgeführt:** Die *exakten committed Dateien* `backend/db_transport_policy.go` und `backend/db_transport_policy_test.go` wurden mit lokal installiertem **Go 1.23.2** per `GO111MODULE=off go test -count=1`, `go test -race -count=1` und `go vet` getestet: **14 Testfälle bestanden; Race-Test und Vet bestanden.** Git-Blob-Hashes der beiden Dateien `249596bf8aec88e6a58194c905f7ca72819abd23` und `00736f023b02220faf7f69739f1cefea7ba722ea`. Nicht ausgeführt: `backend/store_security_test.go` mit echtem `mysqlConfig`, die vollständige Go-1.26.9-Matrix, MariaDB 11.4, Migrationen, RBAC-/SMTP-/Restore-Integration, Node 24/Vitest/Playwright und KeyHelp-/XAMPP-Abnahme.

**CI:** [Actions 39752572777](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39752572777) scheiterte für den Codecommit in **beiden Jobs vor Schritt 1** (je 0 Schritte, je 2 Annotationen; Grund nicht auslesbar). Ein **vollständiger privater commitgebundener Checkout** ist in dieser Umgebung weiterhin nicht lokal testbar. Keine Tests abgeschaltet, kein Rerun, keine Produktivänderung. **R1 bleibt Draft, nicht freigegeben.**

**Datum: 19. Oktober 2026 · Stand: verbindliche Änderung während des laufenden Codex-PRs**

Der Betreiber verwendet einen bestehenden, durch **KeyHelp verwalteten Apache-Server einschließlich MySQL/MariaDB-Datenbankdienst**, lokal zum Testen **XAMPP unter Windows** (XAMPPs „MySQL“-Schaltfläche). Deshalb ist **MariaDB/MySQL die verbindliche produktive Datenbank für R1**. Frühere Festlegungen in README, Pflichtenheft, Codex-Auftrag, Hosting-Spezifikation, Code oder PR auf „SQLite als primäre DB“ sind **ausdrücklich übersteuert**.

## Entscheidung und Anforderungen

1. **MariaDB/MySQL als Standard und Pflicht:** Das Go-Backend verwendet die vorhandene von KeyHelp bereitgestellte SQL-Serverinstanz über einen eigenen, durch KeyHelp angelegten Analyzer-Datenbanknamen und einen eigenen Benutzer. Auch XAMPP muss zum lokalen vollständigen Systemtest unterstützt werden. Tatsächliche Server-/DB-Version und Rechte erst per Read-only-Check bestimmen, nicht erfinden.
2. **Separat von KeyHelp-Interna:** Niemals die von KeyHelp selbst verwendete interne Datenbank manipulieren oder deren Root-/Admin-Credentials benutzen. Für die App eigenen Datenbankuser mit minimalen Rechten auf nur die Analyzer-Datenbank einsetzen. DB nicht unnötig ins Internet öffnen. Verbindungen über TCP/Unix-Socket nur je nach freigegebener Umgebung.
3. **Go-SQL-Integration:** Wartbaren Go-MySQL-Treiber (z. B. `github.com/go-sql-driver/mysql`) und DB-Abstraktion verwenden; parameterisierte Queries, Connection-Pooling/Timeouts, explizit definiertes UTF8MB4, UTC-Datumsverarbeitung, Transaktionen und Migrationen. Keine SQL-Injections, keine SQL-Strings aus ungeprüften User-Eingaben.
4. **Admin-Sicherheit von Anfang an:** Die verpflichtende R1-Admin-GUI aus `docs/SICHERHEIT_ADMIN_R1.md` mit Passwort + E-Mail-Code, OTP-Rate-Limits, Accounts, Sessions, Sicherheits-/Audit-Logs, Einstellungen und relevanten Statusdaten dauerhaft **in MariaDB/MySQL** speichern. Keine sensiblen Geheimnisse/Klartextpasswörter/-codes in Tabellen oder Protokollen.
5. **Konfiguration:** Nur serverseitige Umgebungsvariablen, beispielsweise `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_TLS_MODE` (richtige sichere TLS/Socket-Konfiguration je Host), keine verbindlich erfundenen Daten/Passwörter. `.env.example` ohne Geheimnisse, `.env` wird nie ins Git-Repository oder Webroot übertragen.
6. **Datenbankmigrationen:** MariaDB-/MySQL-kompatible versionierte Migrationen, idempotente Einrichtung bzw. kontrollierte Versionsschritte, Rollback-/Backupanleitung, mit realem Datenbankdienst in CI getestet. Keine vorschnellen destruktiven Schemaänderungen. Manuell/bei Deployment dokumentierte Erstellung des eigenen DB-Users je nach verfügbaren KeyHelp-Rechten.
7. **Backups:** Regelmäßiger konsistenter SQL-Dump / logisch konsistentes Backup des separaten Analyzer-Schemas, sichere Aufbewahrung und getesteter Restore. Kein unpassendes SQLite-`VACUUM INTO` im verbindlichen Produktivpfad.
8. **SQLite nur als optionale Alternativimplementierung**, falls Codex nach der Umstellung einen klar getesteten zusätzlichen Embedded-Modus erhalten möchte; **nicht** als Standard, nicht als Voraussetzung und keine SQLite-Installationsanweisungen für KeyHelp oder XAMPP als Hauptweg. Ungetestete Mehrfach-DB-Unterstützung darf nicht behauptet werden.
9. **XAMPP:** vollständiger lokaler Test mit Apache und lokalem MariaDB/MySQL (XAMPP MySQL); Go-Backend separat starten. Statisches Frontend darf **ohne Datenbank** nur die browserlokalen Funktionen ausführen und fehlendes Backend ehrlich anzeigen.
10. **XAMPP-Vite-Pfad:** Bei Unterverzeichnis `/meshcore-analyzer/` muss Vite den korrekten Base-Pfad verwenden (`base: '/meshcore-analyzer/'` oder getestete relative `base: './'`); ausgegebene HTML-/Assetpfade dürfen nicht auf `/assets` zeigen, wenn die Anwendung unter einem Unterordner liegt. Lokale XAMPP-Testanleitung mit `C:\xampp\htdocs\meshcore-analyzer\index.html`, `assets\` und `http://localhost/meshcore-analyzer/` geben. Unter KeyHelp/Subdomain-Root andere Basis berücksichtigen.
11. **KeyHelp-/Apache-Koexistenz:** Bereits vorhandene Websites, Datenbanken und Zertifikate bleiben unangetastet. Weder XAMPP noch KeyHelp ersetzen Go: Backend eigener Prozess, im Full-Mode nur intern/über sicheren Reverse Proxy erreichbar.

## Muss-Abnahmetests

- DB-01: Frische R1-Installation legt Schema in einer **eigenen MariaDB/MySQL-Datenbank** an; Go-Backend startet und Health/Status korrekt.
- DB-02: Login/Passwort/OTP/Session/Brute-Force-Ratelimits/Audit persistieren robust in MariaDB/MySQL, inklusive Neustart und konkurrierender Requests.
- DB-03: SQL-Injection-/Zugriffstests, minimaler DB-Benutzer und keine Geheimnisse in Webroot/Frontend/Logs.
- DB-04: Backup und Restore einer Test-Datenbank werden nachvollziehbar ausgeführt.
- DB-05: Frontend-Build in XAMPP-Unterverzeichnis lädt `index.html`, JS, CSS und Hash-Routen mit HTTP 200; API funktioniert nur bei gestarteten Go-/DB-Diensten.
- DB-06: Die bestehende SQLite-Implementierung aus PR #2 wird **gezielt portiert**, dabei lokale Node-/Trace-/Frontend-Funktionen nicht entfernt und keine produktiven Bestandsdaten überschrieben. Migration vorhandener Testdaten bei Bedarf dokumentieren; kein angeblich getesteter Produktiv-Import.
- DB-07: Dokumentation und CI referenzieren MariaDB/MySQL als Hauptdatenbank; eventuell weiterhin enthaltene SQLite-Beispiele deutlich nur als optional kennzeichnen.

## Codex-Arbeitsanweisung

Der bereits erstellte Draft-PR **#2 auf `codex/release-r1`** basiert noch auf SQLite. Nicht neu anfangen oder dessen Änderungen blind überschreiben. Nach Einbeziehung des aktuellen `main` die bestehende Go-Persistenz und Backendtests auf MariaDB/MySQL portieren, Admin/2FA im selben Standard-Backend ergänzen, reproduzierbare Tests durchführen, den bestehenden Draft-PR aktualisieren. Solange DB-01 bis DB-07 und SEC-01 bis SEC-10 nicht nachweislich erfüllt sind, ist PR #2 **nicht produktionsreif**.

**Diese Spezifikation hat bei DB-Technologie und XAMPP-/KeyHelp-Hosting Vorrang vor älteren Dateien.**
