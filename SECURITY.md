# Sicherheitsrichtlinie – MeshCore Hessen Analyzer

Die Anwendung befindet sich in Entwicklung. Ein bestandener CI-Lauf ist **keine öffentliche Produktionsfreigabe**.

## Sicherheitslücken melden

Bitte keine Zugangsdaten, Passwörter, einmaligen E-Mail-Codes, privaten Funknachrichten, Kanal-/API-Schlüssel oder aussagekräftigen Rohlogs in öffentliche GitHub-Issues, Kommentare oder Diskussionen schreiben. Wenn **GitHub Private Vulnerability Reporting** für dieses Repository aktiviert ist, diesen vertraulichen Meldeweg nutzen. Andernfalls den Repository-Betreiber auf einem bereits bekannten nichtöffentlichen Weg kontaktieren. Keine unbekannten Kontaktdaten raten.

## Sicherheitsarchitektur und Datenminimierung

- Lokale Benutzerfunktionen verbinden den **eigenen Companion am Windows-PC** erst nach Benutzeraktion über Bluetooth oder Web Serial. Die per USB an einem separaten Raspberry Pi angeschlossene Node-Verbindung gehört weiterhin ausschließlich dem vorhandenen Hessen-Testbot und wird vom Analyzer **nicht** geöffnet.
- Persönliche Kontakte, Nachrichten und Funkpakete werden nicht automatisch ins Backend übertragen. Browser-Exporte können aus Routenkennungen oder Zeiten dennoch Standortbezüge enthalten.
- Server: Go-Backend mit MariaDB/MySQL, strikt begrenzter Bind-Adresse und erlaubter Origin, Adminlogin mit Argon2id-Passwort und **zusätzlichem E-Mail-Einmalcode**. E-Mail-Code ist keine phishing-resistente MFA. Session-IDs sind zufällig und werden nur gehasht gespeichert, Cookie mit `Secure`, `HttpOnly`, `SameSite=Strict` und `__Host-`-Präfix; mutierende Admin-REST-Endpunkte benötigen CSRF.
- Kontenverwaltung: Neue Admins ausschließlich nach Step-up-Einladung und Besitznachweis der neuen Mailbox; Änderungen an Passwort, E-Mail und Kontostatus mit kurz gültiger, sessiongebundener Bestätigung. Deaktivierung widerruft Sitzungen.
- Der Betreiber-CLI-Restore bleibt **ausschließlich auf separate Datenbanken mit `_test`/`_restore` beschränkt**. Ein Restore verwendet einen DB-Benutzer mit Berechtigungen nur auf der vorgesehenen Testdatenbank; Root-/globale-privilegierte Benutzer werden abgelehnt. Das SQL-Dumpformat ist ausführbarer SQL-Code. Daher ausschließlich kontrollierte Datenbanken/vertrauenswürdige Dumpdateien verwenden.
- Kein Observer-, MQTT- oder Pi-Gateway-Zugang ist für R1 freigegeben.

## Prüfungen und bekannte Grenzen

GitHub Actions führt Go-Tests mit Race Detector, `go vet`, `govulncheck`, MariaDB-11.4-Integration, isolierten Backup-/Restore-Test mit begrenztem Benutzer, Frontend-Unit-Tests, `npm audit`, Chromium Desktop/Mobil und Asset-Builds für XAMPP aus. Die CI-Dateinamenprüfung verhindert versehentlich getrackte Standard-`.env`-/Private-Key-Dateien; sie ist **kein vollständiger Secret-Scanner**.

Weiterhin zwingend vor öffentlicher Nutzung: reale PC-USB-/BLE- und Trace-Hardwaretests; SMTP-Mailboxzustellung; überprüfte KeyHelp/Apache-TLS-/Origin-/Proxy-Konfiguration; minimaler produktiver DB-User; echte Restore-/Recovery-Prozedur und SEC-/DB-Abnahme. Keine Freigabe von `main` oder Produktivservern allein durch diese Tests.

Sicherheitsquellen: [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [OWASP Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html), [MariaDB GRANT](https://mariadb.com/docs/server/reference/sql-statements/account-management-sql-statements/grant).
