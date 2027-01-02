# Sicherheitsrichtlinie – MeshCore Hessen Analyzer

Die Anwendung befindet sich in Entwicklung. Ein bestandener CI-Lauf ist **keine öffentliche Produktionsfreigabe**.

## Sicherheitslücken melden

Bitte keine Zugangsdaten, Passwörter, einmaligen E-Mail-Codes, privaten Funknachrichten, Kanal-/API-Schlüssel oder aussagekräftigen Rohlogs in öffentliche GitHub-Issues, Kommentare oder Diskussionen schreiben. Wenn **GitHub Private Vulnerability Reporting** für dieses Repository aktiviert ist, diesen vertraulichen Meldeweg nutzen. Andernfalls den Repository-Betreiber auf einem bereits bekannten nichtöffentlichen Weg kontaktieren. Keine unbekannten Kontaktdaten raten.

## Sicherheitsarchitektur und Datenminimierung

- Lokale Benutzerfunktionen verbinden den **eigenen Companion am Windows-PC** erst nach Benutzeraktion über Bluetooth oder Web Serial. Die per USB an einem separaten Raspberry Pi angeschlossene Node-Verbindung gehört weiterhin ausschließlich dem vorhandenen Hessen-Testbot und wird vom Analyzer **nicht** geöffnet.
- Persönliche Kontakte, Nachrichten und Funkpakete werden nicht automatisch ins Backend übertragen. Browser-Exporte können aus Routenkennungen oder Zeiten dennoch Standortbezüge enthalten.
- Server: Go-Backend mit MariaDB/MySQL, strikt begrenzter Bind-Adresse und erlaubter Origin, Adminlogin mit Argon2id-Passwort und **zusätzlichem E-Mail-Einmalcode**. E-Mail-Code allein ist keine phishing-resistente MFA. Für Konten mit registriertem Passkey wird die Sitzung erst nach der zusätzlichen WebAuthn-Signatur mit Benutzerverifikation ausgestellt. Session-IDs sind zufällig und werden nur gehasht gespeichert, Cookie mit `Secure`, `HttpOnly`, `SameSite=Strict` und `__Host-`-Präfix; mutierende Admin-REST-Endpunkte benötigen CSRF.
- Kontenverwaltung: Neue Admins ausschließlich nach Step-up-Einladung und Besitznachweis der neuen Mailbox; Änderungen an Passwort, E-Mail und Kontostatus mit kurz gültiger, sessiongebundener Bestätigung. Deaktivierung widerruft Sitzungen.
- Der Betreiber-CLI-Restore bleibt **ausschließlich auf separate Datenbanken mit `_test`/`_restore` beschränkt**. Ein Restore verwendet einen DB-Benutzer mit Berechtigungen nur auf der vorgesehenen Testdatenbank; Root-/globale-privilegierte Benutzer werden abgelehnt. Das SQL-Dumpformat ist ausführbarer SQL-Code. Daher ausschließlich kontrollierte Datenbanken/vertrauenswürdige Dumpdateien verwenden.
- Kein Observer-, MQTT- oder Pi-Gateway-Zugang ist für R1 freigegeben.

## Prüfungen und bekannte Grenzen

GitHub Actions führt Go-Tests mit Race Detector, `go vet`, `govulncheck`, MariaDB-11.4-Integration, isolierten Backup-/Restore-Test mit begrenztem Benutzer, Frontend-Unit-Tests, `npm audit`, Chromium Desktop/Mobil und Asset-Builds für XAMPP aus. Zusätzlich sind ein redigierter Gitleaks-Scan des aktuellen Quellbaums und CodeQL-Analysen für Go und JavaScript/TypeScript im CI konfiguriert. Ergebnisse erst nach erfolgreichem Prüflauf als Nachweis werten. Die CI erstellt zudem eine redigierte historische Fundstelleninventur; historische Funde werden einzeln eingeordnet und tatsächliche Geheimnisse müssen widerrufen werden. CodeQL protokolliert Regel und Fundstelle ohne Quellinhalte; hohe/kritische Befunde verhindern einen grünen Prüflauf.

Weiterhin zwingend vor öffentlicher Nutzung: reale PC-USB-/BLE- und Trace-Hardwaretests; SMTP-Mailboxzustellung; überprüfte KeyHelp/Apache-TLS-/Origin-/Proxy-Konfiguration; minimaler produktiver DB-User; echte Restore-/Recovery-Prozedur und SEC-/DB-Abnahme. Keine Freigabe von `main` oder Produktivservern allein durch diese Tests.

Sicherheitsquellen: [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [OWASP Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html), [MariaDB GRANT](https://mariadb.com/docs/server/reference/sql-statements/account-management-sql-statements/grant).

## Erweiterte Härtung und Erstanlage (02.01.2027)

- Die öffentliche Navigation enthält keinen Administrationslink. Der direkte Einstieg `/#Administration` ist **keine Sicherheitsgrenze**; erst das Backend autorisiert nach Passwort und E-Mail-Code. Keine öffentliche Erstanlage.
- Der einmalige lokale CLI-Bootstrap sperrt die Datenbanktransaktion und lehnt weitere Konten ab, auch wenn ein vorhandenes Konto deaktiviert wurde. Mindestlänge beim Erstpasswort: 15 Bytes; die Erstanlage wird atomar auditiert. Weitere Konten nur über die geschützte Einladung. Keine Standard-Zugangsdaten.
- Getrennte, begrenzte HTTP-/WebSocket-Anfragebudgets je Client und Funktionsbereich, IPv6-/64-Gruppierung, begrenzte gleichzeitige Verarbeitung und Verbindungen, begrenzter Speicher für IP-Zähler. Die persistenten Konto-/IP-Anmeldelimits bleiben zusätzlich wirksam. Die Limits sind pro Backend-Instanz; ein Neustart setzt die nichtpersistent gespeicherten Transportlimits zurück.
- Anwendungslimits ersetzen keine vorgelagerte DDoS-Abwehr. Ein erschöpftes Netz, Apache-Prozesslimit oder gemeinsame Datenbank kann weiterhin mehrere Bereiche betreffen. Nur eine vom Betreiber verifizierte Edge-/WAF-/Origin-Konfiguration kann die Betriebsfreigabe ergänzen.
- OWASP ASVS 5.0 ist der Prüfmaßstab für die weitere Abnahme; diese Änderungen sind keine ASVS-Zertifizierung. Die vorgeschriebene Passwort-/E-Mail-Code-Anmeldung bleibt erhalten; sie allein ist nicht phishing-resistent. Passkeys und Hardware-Sicherheitsschlüssel sind per WebAuthn zusätzlich integriert. Für jedes produktive Admin-Konto sind mindestens zwei Passkeys zu registrieren und mit der tatsächlichen HTTPS-Origin zu prüfen. Solange ein Konto keinen Passkey registriert hat, bleibt der ursprüngliche zweistufige Anmeldeweg verfügbar (insbesondere zur Erstanlage).

[Einrichtung und Betriebscheckliste](docs/ADMIN_ERSTANLAGE_UND_HAERTUNG.md).

**Ausgeführte Verifikation am 02.01.2027:** [Prüfnachweis für `4d868e79`](docs/SICHERHEIT_2027-01-02_NACHWEIS.md), einschließlich CodeQL 0 Befunde, Gitleaks-Inventur und echter CLI-Erstanlage. Keine produktive Sicherheitsfreigabe.

[Passkeys, Offline-Recovery, KeyHelp-WAF und Origin-Sperre](docs/PASSKEYS_UND_WAF.md). Eine echte Hosting-/Edge-Freigabe ersetzt keine Repository-Konfiguration.

**Passkey-/WAF-Prüfnachweis:** [Aktueller dokumentierter Stand](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53282114964); [Detailnachweis](docs/PASSKEYS_WAF_PRUEFNACHWEIS_2027-01-02.md), [isolierte WAF](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53282114987), [CodeQL](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53282114958) ohne Befunde. Kein produktiver Schutzstatus abgeleitet.

## Anbieter-Grundschutz und produktiver WAF-Status (02.01.2027)

Contabo stellt laut [offizieller Anbieter-Dokumentation](https://help.contabo.com/de/support/solutions/articles/103000269957-verf%C3%BCgt-mein-server-%C3%BCber-einen-ddos-schutz-) den vorgelagerten DDoS-Grundschutz für alle Server und Webspace-Pakete automatisch und kostenfrei bereit (geprüft am 02.01.2027). Das bestätigt die allgemeine Anbieterleistung, nicht die individuelle Betriebsabnahme oder eine Garantie gegen sämtliche Angriffe. Ein zusätzlicher HTTP-Edge-Dienst ist davon zu unterscheiden. Die produktive WAF-/Origin-Konfiguration auf KeyHelp und die Prüfung der konkreten Analyzer-Installation bleiben offen.
