# Backupverwaltung R1 – überprüfbarer Entwicklungsstand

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
