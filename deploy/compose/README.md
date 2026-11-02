# Isolierte Docker-Compose-Entwicklung mit verifiziertem MariaDB-TLS

**Nur Entwicklung/Test, kein KeyHelp, kein XAMPP, keine vorhandene Datenbank.**
Die MariaDB läuft ausschließlich im Compose-internen Netzwerk; nur die Go-API
wird lokal auf `127.0.0.1:${ANALYZER_PORT:-8081}` des Docker-Hosts veröffentlicht.
`ANALYZER_CONTAINER_BIND=1` erlaubt ausschließlich das HTTP-Listening im
Container, **niemals** eine unverschlüsselte Netzwerk-Datenbankverbindung.

## Vorbereitung (Linux oder WSL2 mit Docker Compose und OpenSSL)

1. Einen **separaten** lokalen Projektordner mit aktuellem Quellcode verwenden.
   Sicherstellen, dass keine gleichnamigen Compose-Projekte oder Datenvolumes
   vorhanden sind. Keine produktiven Docker-Kontexte verwenden.
2. Im Repository-Hauptverzeichnis lokal `bash deploy/compose/generate-tls.sh`
   ausführen. Das Skript erzeugt unter `.local-compose-tls/` eine **neue**
   RSA-Test-CA und ein auf `DNS:db` beschränktes, 30 Tage gültiges Serverzertifikat.
   Bei bereits vorhandenen Zertifikaten stoppt es absichtlich, ohne Schlüssel zu
   überschreiben. `.local-compose-tls/` wird vollständig von Git ignoriert.
3. Die Kette und DNS-ID selbst prüfen:

   ```sh
   openssl verify -CAfile .local-compose-tls/ca.crt -verify_hostname db .local-compose-tls/server.crt
   openssl x509 -in .local-compose-tls/server.crt -noout -dates -ext subjectAltName
   ```

4. Eine private `.env` **nur für dieses isolierte Projekt** mit
   `DB_PASSWORD`, `DB_ROOT_PASSWORD` und `ADMIN_OTP_SECRET` anlegen.
   Zufällige, verschiedene Werte verwenden; keine Secrets hier oder in Git
   eintragen. SMTP nur mit einem freigegebenen Testpostfach konfigurieren.
5. `docker compose -p meshcore-r1-local config --quiet` und anschließend
   `docker compose -p meshcore-r1-local up --build -d` ausführen.
   Prüfungen: `docker compose -p meshcore-r1-local ps` und
   `curl -fsS http://127.0.0.1:8081/api/health`.
   Ohne funktionierende Datenbank-/CA-/Hostnamen-Verifikation darf der Backendstart
   **nicht** erfolgreich sein.

## Browser-Origin in der isolierten Entwicklung

Die Compose-Voreinstellung erlaubt WebSocket-Verbindungen ausschließlich
mit der exakten Origin `http://localhost:5173`. Falls die lokale Vite-Oberfläche
stattdessen als `http://127.0.0.1:5173` geöffnet wird, muss **vor dem Start**
`ANALYZER_BROWSER_ORIGIN=http://127.0.0.1:5173` in der isolierten Compose-Umgebung
gesetzt sein. Das Backend prüft diese Origin weiterhin strikt; kein
Wildcard-CORS und keine Übernahme für KeyHelp/Produktivserver.

Der CI-Compose-Job verwendet diesen Wert explizit und führt unter
`playwright.live-backend.config.ts` zusätzliche Desktop-/Mobil-Browsertests
mit einem **echten** Go-Backend und MariaDB-TLS aus. Anders als die regulären
gemockten Browserprüfungen prüfen sie die REST-/WebSocket-Strecke und
anonymen API-Zugriff über einen tatsächlichen Vite-Reverse-Proxy.

## Was die Konfiguration tatsächlich absichert

- MariaDB wird mit `--require-secure-transport=ON` gestartet und benutzt das
  mit der privaten lokalen CA signierte Zertifikat `DNS:db`.
- Der nichtprivilegierte Go-Container liest **nur das öffentliche CA-Zertifikat**.
  `DB_TLS_MODE=required` + `DB_TLS_CA_FILE` verwenden im MySQL-Connector
  x509-Verifikation **einschließlich ServerName=db**, nicht
  `skip-verify`, `preferred` oder Klartext-Fallback.
- `.dockerignore` schließt `.local-compose-tls/`, Git-Historie und
  Environment-Dateien aus dem **Docker-Build-Kontext** aus.
- Die CA-**Signierschlüsseldatei** wird niemals in Container eingebunden.
  Der Server-Key wird nur MariaDB read-only bereitgestellt und vom Root-Entrypoint
  in eine mysql-eigene, unzugängliche Laufzeitdatei kopiert.
- Das private Docker-Netz ist intern; die Go-Anwendung besitzt ein separates
  Ausgangsnetz für SMTP. Der Datenbankservice wird **nicht** auf Hostports
  veröffentlicht. Das Backend bleibt auf dem Host nur an Loopback gebunden.
- Bei Erstinitialisierung einer **leeren** Datenbank senkt
  `deploy/compose/least-privilege.sql` die vom MariaDB-Image eingerichteten
  Standardrechte des `analyzer`-Users auf
  SELECT/INSERT/UPDATE/DELETE/CREATE/ALTER/INDEX/REFERENCES für `analyzer.*`.
  Keine globalen Rechte, kein Restore-, DROP- oder GRANT-Privileg.
  **Wichtig:** Docker führt Init-SQL bei einem **vorhandenen Volume nicht erneut**
  aus. In solchen Umgebungen die tatsächlichen Grants separat mit dem
  berechtigten Betreiber gegen diese Soll-Liste prüfen und korrigieren,
  ohne ein bestehendes Datenvolume automatisch zu löschen.

Zur Kontrolle der MariaDB-Einstellungen im isolierten Container interaktiv
`docker compose -p meshcore-r1-local exec db mariadb -uroot -p` nutzen
(Passwort wird im Terminal angefordert, nicht in der Kommandozeile).
Dann `SHOW GLOBAL VARIABLES LIKE 'require_secure_transport';` sowie
`SHOW GRANTS FOR 'analyzer'@'%';` prüfen.
Für den TLS-Handshake aus dem Backend dient der erfolgreiche Start als
**Integrations-Indikator**, aber eine vollständige R1-Abnahme erfordert
einen wirklichen Docker-/MariaDB-Test sowie die separaten Negativtests.

## Negativtest im echten Container-Netz

Nach gestartetem isoliertem Compose-Projekt (ohne Produktivdaten) kann
`docker compose -p meshcore-r1-local --profile tls-test run --rm tls-test`
einen **echten** MySQL-TLS-Handshake, die effektiven minimalen Schema-Grants und die Session-Variable
`Ssl_cipher` prüfen. Zusätzlich erzwingt der Test Verbindungsfehler bei
einem falschen Hostnamen und bei einer nicht vertrauenswürdigen CA.
Der Test-Container erhält **keinen** MariaDB-Root-Zugang und ändert keine
Daten. Die Ausführung wurde in der aktuellen Chat-Testumgebung mangels
Docker nicht durchgeführt und ist deshalb keine bereits bestandene Abnahme.

## Ablauf bei fehlenden, falschen oder abgelaufenen Zertifikaten

Bei fehlender CA scheitert `mysqlConfig` vor der Verbindung. Eine fremde CA,
ein falscher Service-DNS-Name oder ein ungültiges Zertifikat müssen während
des TLS-Handshakes scheitern. Das Backend schaltet **nicht** auf Klartext um.
Testfälle dafür liegen in `backend/db_tls_test.go` und
`backend/store_security_test.go`. Die lokale XAMPP-MariaDB am echten Loopback
`127.0.0.1` darf weiterhin separat mit `DB_TLS_MODE=disabled` laufen;
**niemals** `DB_HOST=db` mit `DB_TLS_MODE=disabled`.

Zertifikate sind nur 30 Tage gültig. Für eine erneute lokale Installation
Compose **ohne `-v`** beenden, lokale Zertifikate sicher und absichtlich
erneuern, `generate-tls.sh` erneut starten und Compose wieder hochfahren.
Keine automatische Löschung des Datenvolumes oder produktiver Secrets.

**Prüfstatus:** Der vollständige Compose-Containerstart sowie die echte
MariaDB-11.4-/KeyHelp- und SMTP-Integration wurden nicht in dieser Umgebung
ausgeführt. Die bestehenden Sicherheitsregressionen dürfen nicht als
vollständige Container- oder Produktionsabnahme ausgewiesen werden.

## GitHub Actions: isolierte automatische TLS-Abnahme

Ein dritter, unabhängiger Job `compose-tls` in `.github/workflows/ci.yml`
startet `bash deploy/compose/ci-tls-test.sh`. Er benötigt einen normalen
GitHub-hosted Ubuntu-Runner mit Docker Compose und OpenSSL. Er erzeugt
**eigene zufällige Testwerte und temporäre Zertifikate**, prüft per
`docker compose config --quiet`, startet echte MariaDB 11.4 und das Go-Backend,
prüft `/api/health` und führt danach den opt-in-Test `tls-test` aus.
Dieser testet auch `require_secure_transport=ON`, verweigertes Klartext-TCP,
Schema-Migration 005 und effektive Grants. Die `EXIT`-Bereinigung beschränkt
sich strikt auf das **erst in diesem Lauf erzeugte** Compose-Projekt. Bei
bereits existierendem Projekt gleichen Namens wird der Lauf vorab abgebrochen.
Die regulären Frontend-/Backendjobs bleiben aktiv. **Der CI-Job wurde noch
nicht fachlich ausgeführt**, da GitHub-Runs vor den ersten Schritten scheitern.
Ein grüner separater CI-Lauf ersetzt nicht die reale KeyHelp-/Hardware-Abnahme.

## MariaDB-Grants und transaktionaler Anwendungstest (22.10.2026)

Der isolierte `tls-test`-Dienst kontrolliert seit `7667345a` alle tatsächlich vorhandenen Anwendungsschema-Grants auf exakt acht benötigte Einzelrechte statt auf unsichere Teilstringmuster. Seit `7dad3d40` wird zusätzlich per TLS-Connector und **Rollback-Transaktion** ein Testdatensatz in `service_events` mittels INSERT, SELECT, UPDATE und DELETE verarbeitet. Die neue Regression ist **noch nicht unter MariaDB 11.4 ausgeführt**; die notwendigen Container und CI-Runner waren in der Testumgebung nicht verfügbar. Nie den Testmodus gegen produktive Datenbanken verwenden.
