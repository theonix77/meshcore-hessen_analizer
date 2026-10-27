# R1: Serverseitige Administrationsrollen

> **NEUE VERBINDLICHE BETREIBERENTSCHEIDUNG (27.10.2026):** [Verbindliche Betreiber- und Integrationsvorgaben](VERBINDLICHE_BETREIBERVORGABEN_2026-10-27.md) gehen früheren SSH-only- und pauschalen Admin-Aktivierungsverboten vor: MQTT-/Observer-Einstellungen, ausdrücklich beantragte Aktivierung und Deaktivierung ausschließlich über Admin nach Passwort + E-Mail-OTP, bei Mutationen zusätzliche frische Einmal-Step-up-Freigabe. Verschlüsselte Secrets, MariaDB, TLS, Audit, RBAC und Rate-Limits sind Pflicht. Bis zur bewussten Aktivierung deaktiviert und öffentlich unsichtbar. Kein Pi-/Produktivzugriff; nur lizenzierter Open-Source-Fremdcode. Alle übrigen Sicherheitsvorgaben dieses Dokuments bleiben bestehen.


Die aktuelle R1-Sicherheitsmatrix liegt im Go-Code `backend/admin_permissions.go`. Freigegebene Rollen sind **admin** (Administration) und **auditor** (Prüfer, ausschließlich lesender Zugriff). Zusätzliche Community- und Observerrollen werden in R1 ausdrücklich **nicht** aktiviert.

| Aktion | Administrator | Prüfer |
|---|---|---|
| Öffentliche lokale Node-/Hop-Funktionen ohne Anmeldung | Ja | Ja |
| Nach bestätigtem E-Mail-Login Systemstatus, Metriken, Audit- und Sicherheitsereignisse ansehen | Ja | Ja |
| Eigenes Profil, Sitzung anzeigen und abmelden | Ja | Ja |
| Konten und ausstehende Einladungen auflisten | Ja | Nein |
| E-Mail-/Passwortänderung, SMTP-Test, fremde Sessions beenden | Ja, mit serverseitiger Schutzprüfung und nötigenfalls Step-up | Nein |
| Einladen, Widerrufen, Konto aktivieren/deaktivieren, Rolle ändern | Ja, mit frischer einmaliger Step-up-Freigabe | Nein |
| Funk über Backend oder Pi steuern, Observer aktivieren | Nein | Nein |

**Deny by default:** Das Backend prüft `roleMayAccess(role, HTTP-Methode, Pfad)` vor jedem als geschützt registrierten API-Handler. Prüfer bekommen nur explizit erlaubte Lese-Endpunkte und den Logout. Neue geschützte Methoden stehen automatisch nicht auf der Prüferliste. Die Frontendnavigation ist nur eine Bedienhilfe, **keine** Autorisierung.

Rollenänderungen sperren in einer MariaDB-Transaktion die kurzfristige Bestätigung und alle betroffenen Kontenzeilen, verhindern Eigenänderung und Entfernung des letzten aktiven Administrators, invalidieren alle Ziel-Sessions/OTP-Codes und schreiben ein Audit-Ereignis. Nach Commit versucht das System eine Nachricht an die verifizierte Adresse. Gleichzeitige Berechtigungs- und Kontostatusänderungen werden durch geordnete Zeilensperren serialisiert. Die unveränderte lokale Hop-Anwendung bleibt öffentlich und ohne Registrierung verwendbar.

Die Rollentabelle wird nicht durch eine neue SQL-Migration verändert: `admin_accounts.role` existiert bereits. Nur `admin`/`auditor` sind über die API zuweisbar. Rollen aus ungeprüften Altbeständen sind gesperrt statt automatisch privilegiert.

**CI-Nachweis:** [39393597244](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39393597244) prüft Rollenänderung, CSRF, Step-up-Einmaligkeit, die Widerrufung fremder Sitzungen, Audit und direkten unberechtigten Zugriff. Die anschließend ergänzte Einladungssperre wurde mit [39394073806](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39394073806) erfolgreich in Go/MariaDB sowie Frontend geprüft.

**Offen:** Vollständige manuelle KeyHelp-Rollenabnahme und externe Penetrationstests sind nicht durchgeführt.
