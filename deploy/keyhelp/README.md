# MeshCore Hessen Analyzer – XAMPP und KeyHelp

**Entwicklungsstand.** Keine Änderungen an laufenden Webseiten, virtuellen Hosts, Ports, Zertifikaten oder interner KeyHelp-Datenbank vornehmen. Diese Anleitung ist noch nicht auf dem Produktivserver abgenommen.

## Lokal unter Windows/XAMPP

1. Eigene MariaDB/MySQL-Datenbank und **eigenen, ausschließlich dafür berechtigten Benutzer** für den Analyzer anlegen. Die MySQL-Rootkennung nicht für die Anwendung einsetzen.
2. Backend-Variablen gemäß `backend/.env.example` setzen. Für lokale TCP-Verbindung an XAMPP `DB_HOST=127.0.0.1` und `DB_TLS_MODE=disabled`; keine Passwörter in öffentlich erreichbaren Ordnern aufbewahren.
3. Im Verzeichnis `backend` zunächst `go mod tidy`, `go test ./...`, anschließend `go run . -listen 127.0.0.1:8081 -origin http://localhost:5173`. Für einen autorisierten Admin-Einmalstart `go run . -bootstrap-admin name@beispiel.de` mit gesetztem `ADMIN_BOOTSTRAP_PASSWORD`; keine öffentliche Setup-Route.
4. Im Projektordner `npm ci` und `npm run dev` für den lokalen Browserbetrieb. `http://localhost:5173/` verwendet den lokalen Vite-Proxy.
5. Für XAMPP-Unterordner: `npm run build -- --mode xampp` erzeugt `dist/` mit `/meshcore-analyzer/` als Basispfad. Nur **den Inhalt von dist** unter `C:\xampp\htdocs\meshcore-analyzer\` kopieren. Aufruf über `http://localhost/meshcore-analyzer/`, nicht über eine LAN-IP. Das Frontend verwendet den Vite-Basispfad auch für API und WebSocket; die URLs lauten im XAMPP-Modus `/meshcore-analyzer/api/` bzw. `/meshcore-analyzer/ws/`. Für Full-Mode ist eine **nur für dieses Verzeichnis** geltende, geprüfte Apache-Proxyzuordnung nötig: `deploy/xampp/.htaccess.fullmode.example` liefert ein opt-in-Muster. Es muss vor Nutzung auf aktivierte Apache-Module und `AllowOverride` geprüft werden. Ohne Proxy sind nur die browserlokalen Funktionen verfügbar. Keine Änderung der globalen Apache-Konfiguration.
6. Web Serial/Bluetooth benötigen einen sicheren Browserkontext. `localhost` wird von geeigneten Browsern als potenziell vertrauenswürdig eingestuft; normales HTTP über `192.168.x.x` nicht.

## KeyHelp-Subdomain

1. Eigene Analyzer-Subdomain und HTTPS-Zertifikat über die vorhandene KeyHelp-Verwaltung konfigurieren. Bereits vorhandene ACME-Challenges/VHosts/SSL-Einstellungen bleiben unverändert.
2. Statischen Frontendbuild mit `npm run build` erzeugen und **nur dist/** in den Subdomain-Webroot deployen.
3. Falls eigene Hintergrunddienste erlaubt sind, Go-Binärdatei außerhalb des Webroots betreiben. Credentials nur in privater Environment-Datei (Berechtigung `0640`, Eigentümer `root`, Gruppe des Dienstkontos), Anwendungsdatenbank getrennt von KeyHelp-Interna. Das Dienstkonto erhält keinen Schreibzugriff auf diese Datei.
4. Erreichbarkeit des Go-Dienstes auf Loopback prüfen; das mitgelieferte Apache-Direktivenfragment nur auf der **eigenen Subdomain** nach KeyHelp-kompatibler Bestandsaufnahme und Apache-Konfigurationstest verwenden. `/api/` und `/ws/` müssen korrekt zum Go-Dienst weitergeleitet werden.
5. SMTP mit vom Betreiber eingerichteter TLS-Mailbox konfigurieren. `SMTP_TLS_MODE=starttls` verlangt STARTTLS, `implicit` verwendet TLS ab Verbindungsbeginn. Ohne funktionierenden SMTP-Versand kann keine Administratoranmeldung abgeschlossen werden.
6. Passwort-Hashes verwenden Argon2id (19 MiB, 2 Durchläufe, Parallelität 1). E-Mail-Codes gelten fünf Minuten und können nur einmal verwendet werden. Sie sind **nicht phishing-resistente MFA**.

## Backup und Wiederherstellung

MariaDB/MySQL verlangt ein transaktional konsistentes SQL-Backup der eigenen Analyzer-Datenbank. Per geeignetem `mariadb-dump --single-transaction` mit **privat** hinterlegten Zugangsdaten sichern; keine Passwortparameter im Shellverlauf. Beispiel für lokale Datenbank, ohne Benutzerdaten auf die Konsole zu schreiben:

```sh
mariadb-dump --single-transaction --databases analyzer > analyzer-backup.sql
```

Restore nur in eine **isolierte Testdatenbank** nach dokumentierter Prüfung von Inhalt, Berechtigungen und Schema durchführen. Es existiert noch kein freigegebener Web-Restore-Endpunkt. Die alten SQLite-Backupbefehle sind nicht mehr gültig. Auch Migration und Wiederherstellung benötigen eine eigenständige Abnahme.

## Abnahmegrenzen

Automatisierte Tests können API, Authentifizierung, SQL-Schema, TypeScript und UI mit synthetischen Daten prüfen. Browser-Node-Anbindung, echte Trace-Antworten, KeyHelp und echtes SMTP benötigen zusätzliche Tests unter Betreiberkontrolle. Observer/Pi bleiben deaktiviert.

## Bedienergeführte MariaDB-Sicherung im Go-Dienst (neu, nicht produktiv abgenommen)

Der Go-Dienst bietet jetzt die **explizit gestartete** Offline-Funktion `-backup-db /absoluter/privater/pfad.sql`. Sie setzt ein lokal laufendes MariaDB-System, `DB_TLS_MODE=disabled` und das separat installierte `mariadb-dump`-Programm voraus. Der Befehl öffnet den HTTP-Port nicht. Das Ziel muss **neu** sein; Dateien werden mit Berechtigung 0600 angelegt. Zugangsdaten stehen nicht als Kommandozeilenargumente zur Verfügung, sondern temporär in einer privaten Optionsdatei. Sämtliche Sicherungen enthalten vertrauliche Administratordaten und gehören verschlüsselt an einen Ort außerhalb des Webroots. Auf allen Tabellen wird InnoDB vorausgesetzt; während des Dumps keine DDL-/Schemaänderungen durchführen.

Wiederherstellung ist absichtlich nur in einer **eigens vorbereiteten isolierten Testdatenbank** mit Namen auf `_test` oder `_restore` und dem zusätzlichen Schalter `-confirm-test-restore` zugelassen. Es werden dabei SQL-Anweisungen aus der angegebenen Datei ausgeführt, die das Testschema überschreiben können. Die zu verwendenden MariaDB-Zugangsdaten müssen deshalb auf dieses Testschema begrenzt sein. Beispiel: `analyzer -restore-db /absoluter/privater/pfad.sql -confirm-test-restore` mit `DB_NAME=analyzer_restore`. Einen Restore in die Produktionsdatenbank gibt es **bewusst nicht** als öffentliches Web-Feature.

**Abnahme offen:** Es wurden noch keine tatsächlich erfolgreichen Dump-/Restore-Durchläufe mit realem MariaDB-Client dieses Entwicklungsbranches nachgewiesen. Die automatisierten CLI-Sicherheitstests prüfen derzeit nur Schutzbedingungen und Dateiberechtigungen.

Primärquelle: [MariaDB-Dokumentation zu mariadb-dump](https://mariadb.com/docs/server/clients-and-utilities/backup-restore-and-import-clients/mariadb-dump).

**Erstkonto:** [Einmalige Anlage unter Linux und Windows sowie Sicherheits- und DDoS-Betriebscheckliste](../../docs/ADMIN_ERSTANLAGE_UND_HAERTUNG.md). Kein öffentlicher Registrierungsweg; alle weiteren Konten nur per Admin-Einladung.


## Passkeys und WAF

[Passkeys einrichten, Offline-Recovery und Schutzmaßnahmen](../../docs/PASSKEYS_UND_WAF.md). Nach der lokalen Erstanlage im geschützten Adminbereich Passkeys registrieren. Die zusätzlich erforderliche Anmeldung mit Passkey setzt einen unterstützten Browser und eine konfigurierte HTTPS-Origin mit DNS-Hostname (oder localhost) voraus. Für die tatsächliche öffentlich erreichbare Installation sind die WAF-/Edge-/Origin-Muster separat zu konfigurieren und abzunehmen; keine automatische Aktivierung.


### Produktive WAF: Voraussetzungen und Bestandsprüfung

Contabo stellt laut [offizieller Anbieter-Dokumentation](https://help.contabo.com/de/support/solutions/articles/103000269957-verf%C3%BCgt-mein-server-%C3%BCber-einen-ddos-schutz-) den vorgelagerten DDoS-Grundschutz für alle Server und Webspace-Pakete automatisch und kostenfrei bereit (geprüft am 02.01.2027). Das bestätigt die allgemeine Anbieterleistung, nicht die individuelle Betriebsabnahme oder eine Garantie gegen sämtliche Angriffe. Ein zusätzlicher HTTP-Edge-Dienst ist davon zu unterscheiden. Die produktive WAF-/Origin-Konfiguration auf KeyHelp und die Prüfung der konkreten Analyzer-Installation bleiben offen.

Vor serverseitigen Änderungen auf einem Debian-/Ubuntu-KeyHelp-Host über die autorisierte Betreiberkonsole nur den Ist-Zustand feststellen:

```bash
cat /etc/os-release
sudo apache2ctl -t
sudo apache2ctl -M | grep -E 'security2_module|remoteip_module|ssl_module'
sudo apache2ctl -S
dpkg-query -W libapache2-mod-security2 modsecurity-crs
```
Die Befehle installieren keine Pakete und ändern keine Konfiguration. Fehlende Module/Pakete sind ein Bestandsbefund, keine Freigabe zur Installation. Apache-Ausgaben können Hostnamen/Pfade enthalten; nur erforderliche, bereinigte Angaben weitergeben. Vor der Aktivierung sind die echte Analyzer-Subdomain, CRS-Version, vorhandene VHost-Konfiguration und ein Wartungs-/Rollback-Fenster zu bestätigen. Zunächst DetectionOnly auf isoliertem Staging, dann Blocking für die dedizierte Analyzer-Subdomain. Kein globaler Apache-Neustart, keine DNS- oder Firewall-Änderung ohne gesonderte Freigabe. Die übrigen Websites, SMTP und der Testbot bleiben unangetastet.

Quellen: [Apache 2.4 Programmreferenz](https://httpd.apache.org/docs/2.4/programs/httpd.html), [KeyHelp-Herstellerforum (Keyweb)](https://community.keyhelp.de/viewtopic.php?p=59548).
