# Historische Zwischenstände – nicht als aktueller Abnahmestand verwenden

Die folgende Fassung wurde aus Nachvollziehbarkeit unverändert archiviert. Für aktuelle technische Gültigkeit gilt ausschließlich [ABNAHME_R1.md](ABNAHME_R1.md).

---

# Abnahmestand – neuer Entwicklungsbranch

**Hinweis:** Commit `4c0b080b` hat die vollständige CI erfolgreich durchlaufen (GitHub Actions 39296589914). Diese Liste ist dennoch **keine Produktionsfreigabe**.

| Bereich | Tatsächlich geändert | Noch offen |
|---|---|---|
| Basis/Integration | Ursprüngliche React-/Go-R1-Implementierung auf aktuellem Dokumentationsstand aus `main` integriert | Integrationstests und Codeabnahme |
| Oberfläche | Heller Standard, lokal gespeicherter Dunkelmodus, Statuspanel, mobile Styles | Visuelle Endkontrolle beider Themes |
| Node | Bestehender BLE-/Serial-Transport erhalten, Portfehler diagnostiziert | Reale Portöffnung, Firmware, Browserberechtigung |
| Hop-Tests | Bestehende Trace-Kommandos, Tag-/Pfadprüfung, Resultate, Import/Export und Routenauswahl erhalten | Realer Funk-Test, zusätzliche Routendiagnose |
| Paketmonitor | Pause/Fortsetzen, JSON-/CSV-Export ergänzt | Test mit Live-Gerät |
| Datenbank | MariaDB/MySQL-Treiber, versionierte Tabellen, echter SQL-Dump und Restore auf isolierter CI-Datenbank bestanden | Produktiv-Restore, Migrations-Rollback, KeyHelp-Rechte |
| Admin | Login mit Argon2id und SMTP-Code, sichere Cookies, CSRF, Rate-Limits, geschützte System-/Auditansicht | Benutzer-/Rollenverwaltung, SMTP-Konfig-GUI, Alarme, Backup/Restore |
| Hosting | XAMPP-Basispfad, getrennte MariaDB-Konfiguration, Docker-Entwicklung, KeyHelp-Beispiel | Deployment- und Crossbrowser-Tests |
| CI/Sicherheit | MariaDB-/Go-, npm-, Chromium- und Sicherheitschecks auf Commit 4c0b080b erfolgreich | vollständige SEC-01–10 und externe Hosting-/Hardwareabnahme |
| Observer/Pi | Weiterhin deaktiviert | Keine Freigabe vorgesehen |

**Go-/TS-/Browser-Tests des Commits `4c0b080b` sind nach GitHub Actions 39296589914 erfolgreich.** Diese synthetischen Prüfungen ersetzen keine reale Installation oder Funkabnahme.

## Noch offene Pflichtpunkte – Aktualisierung

Die Routingansicht besitzt nun eine lokale Hash- und Pakettypenaggregation; sie ist kein Nachweis der realen Fremdweiterleitung. Admin-Endpunkte listen Konten und System-/SMTP-Status; Konto- und Rollenänderungen mit erneuter E-Mail-Prüfung bleiben ausdrücklich offen. Ein privater SQL-Dump und Testdatenbank-Restore wurden als CLI ergänzt; ein **vollständiger produktiver Admin-Backup-/Restorebereich** fehlt weiterhin. Keine fremden Webseiten oder produktiven Dienste wurden geändert.

Die neueren Korrekturen an TypeScript-Typen und Brute-Force-Grenzen sind im erfolgreichen CI-Lauf 39296589914 mitgetestet. Trotzdem kein Merge nach `main` und keine Produktivfreigabe.

## Neue Admin-Schritte

MariaDB-Migration 002 führt getrennte Tabellen für an die Session gebundene Step-up-Einmalcodes und einmalige Freigaben ein. Geschützte Admin-Betriebsstatistik, Sessionübersicht, erneute E-Mail-Bestätigung, Widerruf anderer Sitzungen und Passwortrotation mit vollständiger Session-Invalidierung sind nun implementiert und durch Go- und synthetische Browser-Tests abgedeckt. Echte Zustellung und produktive Rechte müssen weiterhin separat verifiziert werden.

**Keine öffentliche Freigabe:** Neue Konten anlegen, Rollen ändern, Admin-E-Mail ändern, Recovery, Alarmversand bei gehäuften Loginfehlern und Backup-/Restoreverwaltung in der Admin-GUI sind nicht vollständig umgesetzt. R1-Sicherheitsfreigabe bleibt gesperrt.

## Ergänzung R1 – Sicherheitsalarmierung (Schema-Version 3)

**Neu zur CI-Prüfung:** Global deduplizierte, in MariaDB persistierte Alarmierung nach serverseitiger Admin-Login-Sperre, ohne benutzerkontrollierte Kennungen in der E-Mail; geschützte Adminansicht mit Alarmversandstatus und automatisierte Integrationstests. CI und realer SMTP-Empfang sind getrennt nachzuweisen; bis dahin **keine Freigabe**. Unverändert offen: Konten-/Rollenverwaltung, Recovery, Backup-GUI und reale Geräte-/Hosting-Abnahmen.

## Neue belegte Teilabnahme – [GitHub Actions 39305049786](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39305049786)

- **Codeseitig korrigiert:** Companion `APP_START` vor Geräteversion, freigegebene Transportreferenz nach unerwartetem USB-Abbruch, präzise Diagnose von fehlendem Secure Context/Berechtigungen (Simulations-Tests). Die ursprüngliche PC-Portfehler-Ursache ist ohne echte Hardware **nicht abschließend verifiziert**.
- **Backend real in CI getestet:** MariaDB-Migration 004; zeitlich begrenzte Administrator-Einladungen, einmalige Aktivierung und das abgesicherte Aktivieren/Deaktivieren vorhandener Konten. Keine neue Rolle wird ohne Prüfung vergeben.
- **XAMPP-Build:** Standard-Unterordner und separater Build mit dem tatsächlichen Verzeichnisnamen `MeshCore Hessen Analizer`, einschließlich HTML-Assetpfadprüfung.
- **UI:** Neue Einladungsform auf Desktop und Smartphone visuell anhand des aktuellen CI-Artefakts kontrolliert.
- **Ausdrücklich nicht abgenommen:** Echtgerät/Funk-Trace, KeyHelp/Apache, echtes SMTP, Rollen-/E-Mail-Änderungen, Recovery, produktive Backup-/Restore-UI. PR #4 bleibt Draft, kein Merge und kein Eingriff in Pi/Hessen-Testbot.

## Weitere überprüfte Zwischenstände – Sicherheit und HOP-11

MariaDB-Backup/Restore hat einen Test mit einem nur für `analyzer_restore` berechtigten Konto bestanden (GitHub Actions **39309634349**). Dass ein SQL-Dump ausführbarer SQL-Code ist, bleibt eine Sicherheitsgrenze: nur vertrauenswürdige Daten und Testdatenbank verwenden. Kein produktiver Restore freigegeben.

Historienvergleich für HOP-11 wurde um berechnete SNR-Differenzen identischer Antwortpfade erweitert. Bei fehlenden Messungen wird keine 0-dB-Messung erfunden. Ebenso wurde das Web-Serial-Framing gegen unkontrollierte Eingabepuffer und Stacküberläufe gehärtet. Synthetische Testdaten ersetzen die noch offene PC- und reale Funkabnahme ausdrücklich nicht.

Der jüngste Commit für Dokumentation/CI muss erneut erfolgreich durch GitHub Actions laufen, bevor sein Ergebnis als bestätigt gilt.

## Weitere Prüfung: geschützter Offline-Recoverypfad

Implementiert zur CI-Abnahme: explizit bestätigter Betreiber-CLI-Befehl für bestehende aktive Adminkonten; keine HTTP-Recoveryroute, kein E-Mail-Code-Bypass, Argon2id-Rotation, transaktionale Invalidierung aller Adminsessions und offenen Sicherheitsbestätigungen, Auditereignis und MariaDB-Integrationstest einschließlich abgelehnter Recovery-Anfragen. Bis zur grünen CI ausdrücklich **nicht abgenommen**. Recovery bei verlorenem E-Mail-Postfach weiterhin offen.

## R1-Rollenverwaltung und offene Recoverygrenze

**[CI 39394073806](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39394073806) erfolgreich.** Zwei Rollen: Administrator mit geschützten Verwaltungsaktionen und Prüfer mit expliziter lesender API-Matrix. Rollenänderungen werden serverseitig kontrolliert und nur per frischer Step-up-Freigabe mit Transaktion, letzter-Admin-Schutz, Sessioninvalidierung, Audit und Benachrichtigung ausgeführt. Einladungen lassen sich widerrufen. Dokumentierte Operator-Prozedur für Postfachverlust besitzt absichtlich keine öffentliche automatisierte Mail-Reset-Funktion, weil eine unabhängige Betreiberidentität nicht technisch nachgewiesen werden kann. Daher **noch keine vollständige SEC-10-/Produktionsfreigabe**.

## Backupverwaltung – Codefortschritt, noch keine Produktionsfreigabe

Backend-/UI-Endpunkte für private Backupübersicht, durch explizite Adminaktion geprüften SHA256-Abgleich gegen das private CLI-Manifest und durch einmalige Step-up-Freigabe geschützten Download sind implementiert. MariaDB-CLI-Sicherheitsbeschränkung: Restore weiterhin nur in isoliertem Testschema, ohne Web-Upload oder öffentlichen Restore. Produktions-Backupautomatismus, unabhängige Integritäts-/Authentizitätsgarantie, reales KeyHelp-Dateirechtemodell und Live-Restoretest **offen**. Manifestfunktion erst als CI-abgenommen kennzeichnen, wenn der neueste vollständige Lauf erfolgreich ist.

## Sicherheitsabnahme Backup-Funktionen – 20.10.2026

**Automatisch getestet:** restriktives 0700-Backup-Verzeichnis und 0600-Dateien; 0755 wird ausdrücklich abgelehnt; Symlink-/Dateiaustauschschutz des Manifests; privat beschränkte CLI-Zielpfade; Größe und SHA256 eines unveränderlichen Browser-Download-Snapshots; beschädigte Sicherungen per HTTP 422 abgewiesen; Step-up für erfolgreiche Downloads einmalig; Auditor erhält 403 auf sämtliche Backup-Endpunkte. CI-Nachweise: 39400299985, 39400596389, 39400905214, 39401415084, 39401761195 – jeweils beide Jobs erfolgreich.

**Offen und nicht produktiv freigegeben:** echte KeyHelp-/XAMPP-Dateirechte und Windows-ACLs, operativ vereinbarte Aufbewahrung/Verschlüsselung, manipulationssichere unabhängige Authentizitätsprüfung, kontrollierte Löschung, regelmäßige Restore-Übung mit echten Betreiber-Backups, tatsächliches SMTP und reale Node-Hardware. Keine HTTP-Restore-Funktion und kein Eingriff in eine Produktivdatenbank.
