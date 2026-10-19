# REST, WebSocket und Adminzugang (Entwicklungsstand)

| Methode / Pfad | Funktion und Zugriff |
|---|---|
| GET `/api/health` | Öffentlicher DB-Healthcheck |
| GET `/api/status` | Öffentlicher Backendstatus; keine Node-Daten |
| WebSocket `/ws/status` | Öffentlicher Echtzeit-Backendstatus (Origin-Prüfung, begrenzte Verbindungen) |
| POST `/api/admin/login` | Individuelles Passwort prüfen, Einmalcode versenden |
| POST `/api/admin/verify` | E-Mail-Code prüfen, Session erst nach Erfolg ausstellen |
| GET `/api/admin/session` | Sitzung prüfen, CSRF-Token rotieren (Adminsession nötig) |
| GET `/api/admin/system` | Backend-/DB-Status (Adminsession nötig) |
| GET `/api/admin/audit` | Letzte Sicherheitsereignisse (Adminsession nötig) |
| GET `/api/admin/accounts` | Administratorkonten (nur lesen, keine Passwort-Hashes) |
| GET `/api/admin/config` | Nicht geheime Betriebsmerkmale von SMTP/OTP |
| POST `/api/admin/smtp-test` | Gedrosselte SMTP-Testnachricht an das angemeldete Admin-Konto (CSRF) |
| POST `/api/admin/logout` | Session widerrufen (Adminsession + CSRF erforderlich) |

Loginantworten tragen keine geheimen OTP-Inhalte. Sessions liegen serverseitig in MariaDB und werden über `__Host-meshcore_admin`-Cookie mit Secure/HttpOnly/SameSite=Strict zugeordnet; sie gelten maximal acht Stunden, bei 30 Minuten Inaktivität werden sie abgewiesen. Der Code gilt maximal fünf Minuten und höchstens fünf Versuche; der SMTP-Versand muss verfügbar sein. Rate-Limit-Buckets werden serverseitig in MariaDB gespeichert.

Die URL-Pfade sind im vollständigen Betrieb über den ausschließlich für diese Anwendung konfigurierten Apache-/Vite-Proxy erreichbar. Backend auf Loopback, niemals öffentlich freigegeben. Die Anwendung sendet keine privaten Funkdaten an REST oder WebSocket.

**Offen:** Admin-Konten- und Rollenverwaltung mit starker Bestätigung, SMTP-Test, Backup/Restore, Security-Alerts sowie der vollständige Sicherheitsintegrationstest. Bis zur Abnahme kein öffentliches Produktionsdeployment.

## Zusätzliche geschützte Adminendpunkte

- `GET /api/admin/accounts`: Administratorenliste ohne Passworthashes (nur nach vollständig bestätigter Anmeldung).
- `GET /api/admin/config`: ungefährlicher SMTP-/OTP-Konfigurationsstatus, keine Secrets.
- `POST /api/admin/smtp-test`: begrenzter Versand einer Testnachricht an die eigene Admin-Mailbox. Erfordert Sitzung und CSRF-Token.

Bei Reverse-Proxies berücksichtigt die IP-Ermittlung `X-Forwarded-For` **nur**, wenn der unmittelbare Proxy in `TRUSTED_PROXY_IPS` ausdrücklich als vertrauenswürdig konfiguriert wurde. Weitergeleitete Adressen werden von rechts nach links geprüft.

Offline-Datenbankbackup und Wiederherstellung sind **keine** öffentlich erreichbaren HTTP-Endpunkte, sondern eingeschränkte Betreiber-CLI-Funktionen. Ein Restore ist derzeit nur in separat angelegte Testdatenbanken möglich.
