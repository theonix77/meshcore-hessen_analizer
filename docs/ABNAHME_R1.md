# Abnahmestand – neuer Entwicklungsbranch

**Hinweis:** Die Implementierung enthält neue Änderungen, deren CI-Läufe noch in der Warteschlange stehen. Diese Liste ist keine Produktionsfreigabe.

| Bereich | Tatsächlich geändert | Noch offen |
|---|---|---|
| Basis/Integration | Ursprüngliche React-/Go-R1-Implementierung auf aktuellem Dokumentationsstand aus `main` integriert | Integrationstests und Codeabnahme |
| Oberfläche | Heller Standard, lokal gespeicherter Dunkelmodus, Statuspanel, mobile Styles | Visuelle Endkontrolle beider Themes |
| Node | Bestehender BLE-/Serial-Transport erhalten, Portfehler diagnostiziert | Reale Portöffnung, Firmware, Browserberechtigung |
| Hop-Tests | Bestehende Trace-Kommandos, Tag-/Pfadprüfung, Resultate, Import/Export und Routenauswahl erhalten | Realer Funk-Test, zusätzliche Routendiagnose |
| Paketmonitor | Pause/Fortsetzen, JSON-/CSV-Export ergänzt | Test mit Live-Gerät |
| Datenbank | MariaDB/MySQL-Treiber und versionierte Tabellen für Events/Administration | Echter Restore, Migrations-Rollback, KeyHelp-Rechte |
| Admin | Login mit Argon2id und SMTP-Code, sichere Cookies, CSRF, Rate-Limits, geschützte System-/Auditansicht | Benutzer-/Rollenverwaltung, SMTP-Konfig-GUI, Alarme, Backup/Restore |
| Hosting | XAMPP-Basispfad, getrennte MariaDB-Konfiguration, Docker-Entwicklung, KeyHelp-Beispiel | Deployment- und Crossbrowser-Tests |
| CI/Sicherheit | MariaDB-CI-Service und neue Auth-/Browser-Tests angelegt | CI-Ausführung, vollständige SEC-01–10, statische Security-Scans |
| Observer/Pi | Weiterhin deaktiviert | Keine Freigabe vorgesehen |

**Go-/TS-/Browser-Tests der neuen Version nicht als erfolgreich dokumentieren, bevor GitHub Actions ein Ergebnis veröffentlicht.** Alte R1-Ergebnisse beziehen sich auf einen anderen Softwarestand.

## Noch offene Pflichtpunkte – Aktualisierung

Die Routingansicht besitzt nun eine lokale Hash- und Pakettypenaggregation; sie ist kein Nachweis der realen Fremdweiterleitung. Admin-Endpunkte listen Konten und System-/SMTP-Status; Konto- und Rollenänderungen mit erneuter E-Mail-Prüfung bleiben ausdrücklich offen. Ein privater SQL-Dump und Testdatenbank-Restore wurden als CLI ergänzt; ein **vollständiger produktiver Admin-Backup-/Restorebereich** fehlt weiterhin. Keine fremden Webseiten oder produktiven Dienste wurden geändert.

Die neueren Korrekturen an TypeScript-Typen und Brute-Force-Grenzen sind zwar auf dem Entwicklungsbranch committet, aber noch nicht mit vollständig erfolgreichem aktuellem CI-Lauf freigegeben. Kein Merge nach `main` und keine Produktivfreigabe.

## Neue Admin-Schritte

MariaDB-Migration 002 führt getrennte Tabellen für an die Session gebundene Step-up-Einmalcodes und einmalige Freigaben ein. Geschützte Admin-Betriebsstatistik, Sessionübersicht, erneute E-Mail-Bestätigung, Widerruf anderer Sitzungen und Passwortrotation mit vollständiger Session-Invalidierung sind nun implementiert und durch Go- und synthetische Browser-Tests abgedeckt. Echte Zustellung und produktive Rechte müssen weiterhin separat verifiziert werden.

**Keine öffentliche Freigabe:** Neue Konten anlegen, Rollen ändern, Admin-E-Mail ändern, Recovery, Alarmversand bei gehäuften Loginfehlern und Backup-/Restoreverwaltung in der Admin-GUI sind nicht vollständig umgesetzt. R1-Sicherheitsfreigabe bleibt gesperrt.
