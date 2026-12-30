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

**Offen:** Admin-Konten- und Rollenverwaltung mit starker Bestätigung, SMTP-Test, Backup/Restore, der vollständige Sicherheitsintegrationstest. Bis zur Abnahme kein öffentliches Produktionsdeployment.

## Zusätzliche geschützte Adminendpunkte

- `GET /api/admin/accounts`: Administratorenliste ohne Passworthashes (nur nach vollständig bestätigter Anmeldung).
- `GET /api/admin/config`: ungefährlicher SMTP-/OTP-Konfigurationsstatus, keine Secrets.
- `POST /api/admin/smtp-test`: begrenzter Versand einer Testnachricht an die eigene Admin-Mailbox. Erfordert Sitzung und CSRF-Token.

Bei Reverse-Proxies berücksichtigt die IP-Ermittlung `X-Forwarded-For` **nur**, wenn der unmittelbare Proxy in `TRUSTED_PROXY_IPS` ausdrücklich als vertrauenswürdig konfiguriert wurde. Weitergeleitete Adressen werden von rechts nach links geprüft.

Offline-Datenbankbackup und Wiederherstellung sind **keine** öffentlich erreichbaren HTTP-Endpunkte, sondern eingeschränkte Betreiber-CLI-Funktionen. Ein Restore ist derzeit nur in separat angelegte Testdatenbanken möglich.

## Sitzungsschutz und Step-up (Schema-Version 2)

| Methode | Route | Voraussetzung |
|---|---|---|
| GET | `/api/admin/metrics` | Adminsession; nur Zähler und Schema-Version |
| GET | `/api/admin/sessions` | Adminsession; Sitzungen nur des eigenen Kontos, keine Tokens |
| POST | `/api/admin/step-up/request` | Adminsession, CSRF und erneutes Passwort; begrenzter Mailversand |
| POST | `/api/admin/step-up/verify` | Adminsession, CSRF, zu dieser Sitzung gehörender Einmalcode |
| POST | `/api/admin/sessions/revoke-other` | Adminsession, CSRF und frische unbenutzte Step-up-Freigabe |
| POST | `/api/admin/password/change` | Adminsession, CSRF und frische unbenutzte Step-up-Freigabe; beendet anschließend alle Sessions |

Die Step-up-Prüfung gilt fünf Minuten, erlaubt maximal fünf fehlerhafte Codeeingaben und erzeugt nur einen einmalig verbrauchbaren Autorisierungseintrag. E-Mail-Codes liegen ausschließlich als serverseitiger HMAC vor. Nach Passwortänderungen werden der neue Argon2id-Hash und die Sitzungsinvalidierung transaktional gespeichert; eine Sicherheitsbenachrichtigung wird versucht, Versandfehler werden auditiert. Diese Methode ist keine phishing-resistente MFA.

## Admin-Sicherheitsalarme (Schema-Version 3)

- `GET /api/admin/security-alerts`: nur nach vollständiger Administratoranmeldung, letzte 25 Alarmversandstatus ohne Empfängeradressen und Client-IP.
- Maximal **ein globaler Sicherheitsalarm je UTC-Stunde** nach serverseitig gesperrter Admin-Passwortanmeldung. MariaDB-Primärschlüssel erzwingt dies auch über mehrere Instanzen.
- Empfänger: ältestes aktives Adminkonto mit protokolliertem vollständig erfolgreichem Login. Unbestätigte Bootstrap-Adressen werden nicht angeschrieben.
- Keine IP-Adressen, Kennungen, Passwörter oder Tokens in der Alarmnachricht. Fehlgeschlagene SMTP-Versuche werden auditiert und die Sperre bleibt bestehen. `sent` bedeutet Übergabe an SMTP, **nicht bestätigte Zustellung**.
- Alarmversandstatus werden bis zu sieben Tage gespeichert und beim Dienststart bereinigt. Echte SMTP- und KeyHelp-Tests stehen noch aus.

## Neu: Admin-Kontoeinladung und Kontostatus (MariaDB-Migration 004)

| Methode | Route | Absicherung |
|---|---|---|
| GET | `/api/admin/invitations` | Adminsession, zeigt nur ausstehende E-Mail-Adressen und Ablaufzeit |
| POST | `/api/admin/accounts/invite` | Adminsession + CSRF + unbenutzte Step-up-Freigabe; Versand ausschließlich an eingeladene Mailbox |
| POST | `/api/admin/accounts/activate` | Nicht angemeldete Einladungsempfänger: ID + 8-stelliger HMAC-geschützter Einmalcode + selbst gewähltes Passwort; zehn Minuten Ablauf, max. fünf Fehlversuche |
| POST | `/api/admin/accounts/status` | Adminsession + CSRF + unbenutzte Step-up-Freigabe; aktiviert/deaktiviert fremdes Konto, nicht das eigene; bei Deaktivierung werden Sitzungen widerrufen |

Passwort und Einmalcode werden nicht zusammen per E-Mail verschickt. Es existiert kein öffentlicher Registrierungsendpunkt. Den vollen Rollen- und Recovery-Workflow bilden diese Endpunkte **noch nicht** ab. Schutz- und Funktionstests laufen synthetisch gegen MariaDB.

## Betreiber-Recovery für verlorenes Adminpasswort

Ohne öffentlichen HTTP-Endpunkt: `-recover-admin <bestehende E-Mail> -confirm-admin-recovery`. Das neue Passwort muss über `ADMIN_RECOVERY_NEW_PASSWORD` in der lokalen Prozessumgebung übergeben werden, niemals über Kommandozeilenargumente oder ein öffentliches Formular. CLI-Aufruf benötigt Betreiberzugang und Analyzer-Datenbankberechtigungen; die Konto-E-Mail wird nicht geändert. Transaktional werden alle bestehenden Sessions, ausstehenden Einmalcodes, E-Mail-Änderungsanträge und Einladungen des betroffenen Administrators verworfen. Das Ereignis `admin_offline_password_recovery` wird auditiert. Die nächste Anmeldung erfordert weiterhin den Mail-Code. **Verlorene E-Mail-Mailboxen werden damit nicht wiederhergestellt.** Kein produktiver Einsatz ohne vorherige Betreiberprüfung und Backup.

## Rechteverwaltung / Einladungswiderruf

- `POST /api/admin/accounts/role` – JSON `{ "email": "...", "role": "admin" | "auditor" }`. Erfordert Adminsession, CSRF und einmalige frische Step-up-Freigabe. Transaktion, letzter aktiver Admin bleibt, Session-/OTP-Widerruf beim Ziel, Audit und Sicherheitsmail.
- `POST /api/admin/invitations/revoke` – JSON `{ "email": "..." }`. Erfordert Adminsession, CSRF und frische Step-up-Freigabe; löscht ausstehende Einladung inklusive OTP und protokolliert Widerruf.
- `admin` darf bestehende geschützte Verwaltungsendpunkte aufrufen; `auditor` nur die explizit in `backend/admin_permissions.go` freigegebenen lesenden Abfragen sowie Logout. Sämtliche Schreibmethoden und Kontenlisten sind für Prüfer gesperrt. UI-Einschränkungen sind kein Ersatz für die API-Prüfung.

Kein Rollenwechsel durch Selbsterhöhung, kein öffentlicher Registrierungs- oder Recovery-Bypass.

## Backup-Verwaltungs-API (ohne Restore)

- `GET /api/admin/backups`: Administratorrolle; nur einfache Dateinamen, Größe, Änderungszeit und ggf. privates Betreiber-Manifest mit Erstellungszeit und Schema-Version. Keine absoluten Pfade oder SQL-Inhalte.
- `POST /api/admin/backups/verify` mit JSON `{"name":"analyzer-YYYYMMDD.sql"}`: Administratorrolle und CSRF; SHA256-Vergleich gegen vorhandenes privates Manifest; max. 128 MiB; begrenzt und auditiert. Antwort `verified` true/false ist **kein** Restore-Nachweis.
- `POST /api/admin/backups/download` mit demselben JSON: Administratorrolle, CSRF, frische einmalige Step-up-Freigabe, privates `os.Root`, Dateirechte, maximal 64 MiB; Audit als Downloadstart. Nur binärer Inhalt der ausdrücklich gewählten Datei, kein Restore.

Erforderlich: `ANALYZER_BACKUP_DIR` und `ANALYZER_PUBLIC_ROOT` als absolute, gültige Verzeichnisse. Details und Sicherheit: [BACKUP_ADMIN_R1.md](BACKUP_ADMIN_R1.md).

## Private Backup-Endpunkte – Sicherheitspräzisierung 20.10.2026

`GET /api/admin/backups`, `POST /api/admin/backups/verify` und `POST /api/admin/backups/download` sind **nur der Rolle admin** gestattet; `auditor` erhält jeweils HTTP 403. Der Download verlangt zusätzlich CSRF sowie frische, einmalig verwendbare Step-up-Bestätigung. Ein ungültiges/fehlendes privates Manifest, geänderte Dateibytes oder abweichende SHA256-Prüfsumme führen zu HTTP **422**, ohne die Sicherheitsfreigabe zu konsumieren. Erfolgreiche Downloads schicken einen im Speicher festgehaltenen, auf 64 MiB begrenzten Snapshot statt einer während der Übertragung veränderlichen Quelldatei.

Auch die Offline-CLI für neue SQL-Backups darf keine beliebigen absoluten Pfade mehr verwenden: `ANALYZER_BACKUP_DIR` und `ANALYZER_PUBLIC_ROOT` müssen gesetzt und sicher geprüft sein. Eine HTTP-Restore-Route ist weiterhin ausdrücklich nicht vorhanden.


### Geschützter MHC-Regionsabgleich und Mehrfachbeobachterfilter

- `POST /api/admin/observer/mhc-sessions`: optional `public_scope_names` (Array bis 64 ausdrücklich freigegebene öffentliche Namen, höchstens 30 UTF-8-Bytes wie eingegeben; ein führendes # optional, Groß-/Kleinschreibung relevant). Keine privaten Regionsschlüssel; bestehender Admin-/HTTPS-/CSRF-/einmaliger Step-up- und Testkanalnachweis unverändert. Kein automatischer Versand.
- `GET /api/admin/observer/mhc-sessions`: je Sitzung `scopes` (pro Observer gruppierte Belege: `observer_id`, `receipts`, `state`, `names`) und `scopes_truncated` für die auf 50 Gruppen begrenzte Anzeige. Zustände: `candidate`, `ambiguous`, `unknown`, `unscoped`, `disabled`, `unavailable`, `not_present` (historische Zeilen). Keine Identitäts- oder Zustellbehauptung.
- `GET /api/admin/observer/observations`: optional `min_observers` (2–50), Mindestanzahl verschiedener Observer desselben vollständigen Paketfingerabdrucks im ±30-Sekunden-Fenster, vor Cursor-Paginierung; die Reihe verwendet denselben Filter. Live-WebSocket liefert keine belastbare Gesamtanzahl, deshalb wird die Oberfläche bei aktivem Filter nur durch die regelmäßige gefilterte REST-Abfrage aktualisiert.
- `GET /api/admin/observer/scope-reports`: bei neuen MQTT-Selbstdeklarationen `name_case_preserved: true`, bei vor der Korrektur aufgenommenen Zeilen false; ehemalige Kleinschreibung lässt sich nicht rekonstruieren.
