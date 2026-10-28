# Verbindliche Sicherheits- und Adminfreigabe R1

> **NEUE VERBINDLICHE BETREIBERENTSCHEIDUNG (27.10.2026):** [Verbindliche Betreiber- und Integrationsvorgaben](VERBINDLICHE_BETREIBERVORGABEN_2026-10-27.md) gehen früheren SSH-only- und pauschalen Admin-Aktivierungsverboten vor: MQTT-/Observer-Einstellungen, ausdrücklich beantragte Aktivierung und Deaktivierung ausschließlich über Admin nach Passwort + E-Mail-OTP, bei Mutationen zusätzliche frische Einmal-Step-up-Freigabe. Verschlüsselte Secrets, MariaDB, TLS, Audit, RBAC und Rate-Limits sind Pflicht. Bis zur bewussten Aktivierung deaktiviert und öffentlich unsichtbar. Kein Pi-/Produktivzugriff; nur lizenzierter Open-Source-Fremdcode. Alle übrigen Sicherheitsvorgaben dieses Dokuments bleiben bestehen.


## R1 Offline-Restore und Admin-Session-Sicherheit – 22.10.2026

**Ausgangspunkt:** Entwicklungs-HEAD `4c30d1fb24780507cc140e8b753c2bcbe0d86873`. **Codecommits:** [`8ae7f934`](https://github.com/theonix77/meshcore-hessen_analizer/commit/8ae7f934c0cd95b4b88a74c2f3a1a9907d8996dd), [`e5470f19`](https://github.com/theonix77/meshcore-hessen_analizer/commit/e5470f1986afdbc638f5130d97f24833c6a2d2e4), [`661ab7c9`](https://github.com/theonix77/meshcore-hessen_analizer/commit/661ab7c91c4b1f39102c02dab5e024caf6dbddff).

**Restore-CLI:** `backend/database_cli.go` übergab einen SHA256-geprüften SQL-Dump ohne `--binary-mode` an den nichtinteraktiven MariaDB-Client. Der Client kann ohne diesen Schalter zusätzliche Kommandos wie `source` oder `system` im Eingabestream auswerten (vgl. offizielle MariaDB-CLI-Dokumentation). Der Restore ruft jetzt `restoreMariaDBArgs` mit `--defaults-file` an erster Stelle und `--binary-mode` auf; `DELIMITER` und Zeichensatzdirektiven bleiben möglich. **Keine** Änderung der Restore-Zielregeln, DB-Rechte, Manifest-/Snapshot-/SHA256-Prüfungen. `backend/restore_client_args.go` und `_test.go` prüfen die Argumente ohne MariaDB-Abhängigkeit. **Getestet:** Go 1.23.2, `GO111MODULE=off go test -race -count=1 -v` **PASS** und `go vet` **PASS**; Git-Blobs `25454d020609d2a023e691cf969b921a72ad3235` / `bc7b0616a6fa2c2012affc814d496a7706193232` stimmen bytegenau. Die tatsächliche MariaDB-11.4-CLI-Ausführung bleibt offen.

**OTP-Parallelitätsregression:** `backend/auth_test.go` enthält jetzt `TestConcurrentOTPVerificationSingleSession`. Acht gleichzeitig gestartete Verifikationen derselben gültigen Challenge müssen **genau eine** erfolgreiche Antwort und **genau eine** Adminsession ergeben; anschließend darf keine nutzbare Challenge existieren. Die vorhandene atomare OTP-Verifikation wurde **nicht** umgeschrieben. Der Test ist **noch nicht ausgeführt**; dafür fehlen die echte MariaDB-Testdatenbank, vollständiger privater Checkout und vorgeschriebene Go-Version.

**Logout-Fehler:** `backend/auth.go` ignorierte den SQL-Fehler bei `DELETE FROM admin_sessions` und gab trotzdem `logged_out` zurück. Bei einem Fehler zwischen der vorangehenden Sessionprüfung und dem DELETE konnte der Token serverseitig weiter gültig bleiben. Jetzt wird in diesem Fall **503** statt falschem Erfolg ausgegeben. `backend/logout_session.go` und `_test.go` prüfen fünf Fälle (normale Löschung, bereits widerrufen, DB-Ausfall, nil-Resultat, RowsAffected-Fehler). **Getestet:** Go 1.23.2, `go test -race` und `go vet` **PASS**, Git-Blobs `fe33867430aad91829366dde1261a04a0b5fb0f9` / `0171963bc30581e9337a0bf37f37b9da37f86e47` byteidentisch.

**Abnahmegrenzen und CI:** Kein vollständiger Go-1.26.9-Build oder `go test -race ./...`; kein Docker/MariaDB 11.4; keine echte OTP-Parallelitätsprüfung, Restore-Syntax-/CLI-Integration oder KeyHelp-/XAMPP-/Hardwareabnahme. Lokale Testumgebung Go 1.23.2, Node 22, kein kompletter privater Checkout, Netzwerkauflösung für GitHub/Go-Module nicht möglich. [GitHub-Actions 39819950502](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39819950502): `frontend`, `backend`, `compose-tls` scheiterten jeweils **vor Schritt 1**; Annotationstexte nicht verfügbar, Ursache unbekannt. Keine Runner-Neustarts, Tests abgeschaltet oder Produktivsysteme verändert. `main` unverändert, PR #4 Draft; **R1 nicht freigegeben**.

## R1 – Restore-Snapshot und Login-OTP-TOCTOU: Code- und Teststand 22.10.2026

**Geprüfter Ausgangs-HEAD:** `c82784976106808809a474b550926a87cd524fc6` (entfernte unbenutzte `allowedScope`-Variable aus früherer Restore-Korrektur). **Aktuelle Codecommits:** [`8cd2f958`](https://github.com/theonix77/meshcore-hessen_analizer/commit/8cd2f95850a79cbb9e72605f1445d0aa635b612b) und [`d467ffb9`](https://github.com/theonix77/meshcore-hessen_analizer/commit/d467ffb971479918489f3e82ebb76dd1f44c4573). `main` bleibt unberührt; PR #4 Draft.

**Reproduzierbarer Restore-Integritätsfehler:** Die vorhandene `databaseTool("restore", ...)` öffnete eine beliebige absolute SQL-Datei und übergab sie dem externen `mariadb`-Client, ohne das bereits von der Backup-Erstellung erzeugte `.meta.json`-Manifest und dessen SHA256-Wert zu kontrollieren. Eine nachträglich manipulierte Dump-Datei wäre trotz eingeschränkter Ziel-DB-Rechte nicht vor der SQL-Ausführung abgewiesen worden. Jetzt verlangt `backend/restore_snapshot.go` eine reguläre private SQL-Datei im ausdrücklich konfigurierten Backupverzeichnis, ein gültiges Manifest, passende Dateidentität/Rechte und SHA256 über **die exakt kopierten Bytes**. Für die Ausführung wird eine temporäre SQL-Snapshotdatei in einem neuen privaten Verzeichnis angelegt; nach der Kopie sind Änderungen am ursprünglichen Dateipfad wirkungslos. Die Aufräumroutine schließt die Datei und löscht nur den eigenen Snapshot. Die vorhandenen `*_test`/`*_restore`-Zielregeln sowie MariaDB-`SHOW GRANTS`-Restriktionen bleiben erhalten. Die CLI führt SQL erst nach erfolgreicher vollständiger Snapshot-Prüfung aus.

**Kompatibilitätsgrenze:** **Ältere SQL-Dumps ohne gültiges privates `.meta.json` dürfen nicht mehr direkt restauriert werden**, auch wenn der Dateiname passend ist. Kein automatisches Nachsignieren, Ausführen oder Erzeugen eines Manifests für unbekannte oder ungeprüfte Altdumps. Bestehende alte Backups werden nicht gelöscht. Eine später gewünschte Legacy-Migration erfordert eine getrennte, dokumentierte manuelle Betreiberprüfung und sichere Herkunftskontrolle. Die SHA256-Sidecar-Datei bleibt eine **Integritätsprüfung, keine digitale Authentizitätssignatur und keine SQL-Syntaxprüfung**.

**Reproduzierbarer OTP-TOCTOU-Fall:** `backend/auth.go::login` prüfte ein Passwort vor der DB-Transaktion gegen `password_hash`, sperrte die zugehörige Admin-Zeile anschließend jedoch nur per `SELECT id ... FOR UPDATE`. Zwischen den beiden Operationen konnte eine Passwort-/E-Mail-Änderung committen; der Login hätte dann eine *neue* OTP-Challenge aus dem früher geprüften Kontostand angelegt. Jetzt werden `email`, `password_hash` und `active` in der **gesperrten** Zeile erneut abgeglichen; Stale-Login-Kontext oder deaktiviertes Konto -> generische Login-Ablehnung, **keine OTP-Challenge und keine Adminsession**. Die vorhandenen Argon2id-, HMAC-, OTP-Versuchs-/Ablauf-, Session- und Rechtekontrollen bleiben bestehen. `backend/login_snapshot_test.go` enthält Positiv-/Negativfälle zu Konto-/Hash-/Mailwechsel.

**Tatsächlich ausgeführt in diesem Entwicklungsabschnitt:** `backend/restore_hash.go` (Git-Blob `8267e7649fd490a4891a3edf26203149f132d4c5`) und `backend/restore_hash_test.go` (`8ce051489ea7997afec7b339ba3670b31f9c5575`) wurden als **byteidentische Originaldateien** mit lokalem Go **1.23.2** über `GO111MODULE=off go test -race -count=1 -v` ausgeführt: **6 subtests PASS plus I/O-Fehlerfall PASS**, `go vet` PASS. `backend/login_snapshot.go` (`5d64314052be089c3bf2f8751b5083a4d71f8f94`) und `backend/login_snapshot_test.go` (`55fa49a12ff5f3f27f92155d83d6ad9536b7843d`): **6 subtests PASS**, Race Detector/Vet PASS. `backend/restore_snapshot.go` (`9898df51f49b2913c8d28ae6d7cf5c8635f5a583`) und zugehöriger Integrationstest (`81f184edb0a7bea1300990aade3bfe750aaff33d`) wurden bytegenau kopiert und mit `gofmt -e -d` **syntaktisch geparst**. **Nicht ausgeführt:** echter `os.OpenRoot`-Test (lokales Go 1.23.2 hat `os.OpenRoot` nicht), vollständiger Go-1.26.9-Build, MariaDB-/Docker-Integration, tatsächlicher SQL-Restore, Login-/OTP-Datenbank-Parallelitätstest, npm-/Playwright-Suite oder reale Funk-/Server-Abnahmen.

**CI-/Testumgebungsgrenze:** Voriger GitHub-Lauf [39790679888](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39790679888) (Ausgangscommit) scheiterte in `frontend`, `backend` und `compose-tls` vor Schritt 1. Keine vollständige private Arbeitskopie oder Go 1.26.9 in der isolierten Containerumgebung; HTTPS-Checkout scheitert an DNS. Die CI-Läufe für die neuen Codecommits müssen auf ihren tatsächlichen Endstatus geprüft werden. Check-Run-Annotationen über die verbundene GitHub-App nicht zugänglich; keine Fehlerursache ohne Betreiberbeleg behaupten, keine Reruns oder Workflow-Umgehungen.

**Abnahme:** Echtzeit-Zugriffe, transaktionale MariaDB-/OTP-/Restore-Wiederherstellungs- und vollständige UI-/Backendmatrix offen. Keine Produktivänderung, kein Merge, keine MQTT-/Observer-/Pi-Aktivierung. **R1 nicht freigegeben**.

**Betreiberänderung 27.10.2026:** MQTT-/Observer-Konfiguration und Aktivierung gehören in die Admin-GUI. Diese Änderung übersteuert die ältere Sperre für Administratoren, nicht aber die öffentliche Unsichtbarkeit. Änderungen benötigen CSRF-Schutz, Adminrolle und eine einmalig verbrauchte Step-up-Freigabe aus Passwort plus E-Mail-Code. MQTT-Zugangsdaten werden AES-256-GCM-verschlüsselt in MariaDB gespeichert und weder ausgelesen noch protokolliert.

**Stand: 27. Oktober 2026. Priorität: MUSS vor öffentlichem Produktivbetrieb.**

## Warum dieses Dokument neu ist

Die bisherigen Angaben zu Rate-Limits, Rollenprüfung und TLS reichen für einen öffentlichen Dienst nicht. **Ein vollständiger administrativer Bereich ist in Release R1 verpflichtend**, nicht optional. Diese Präzisierung ergänzt und übersteuert ältere Formulierungen („optional“, „falls erforderlich“, „möglicher Adminbereich“). **Der bereits laufende Codex-Auftrag muss diese Vorgaben aufnehmen**. Vorliegende Änderungen dürfen nicht blind überschrieben werden.

## A. Adminbereich ist verpflichtend

- Eigenständige deutschsprachige, mobil nutzbare Admin-GUI mit gesondertem Login auf nachvollziehbarer Route (z. B. `/admin`); eine geheime URL ist kein Schutz.
- Nur berechtigte Administratoren können System-/API-Zustand, Konfiguration, sichere Diagnose- und Audit-Logs, lokale Datenhaltung, Backup-/Restorestatus, Import-/Exportregeln und sicherheitsrelevante Ereignisse sehen und verwalten.
- Observer/MQTT bleiben initial **deaktiviert und für normale Benutzer unsichtbar**. Nur Administratoren dürfen sie nach einer frischen Passwort-plus-E-Mail-Code-Bestätigung konfigurieren oder aktivieren. Keine öffentliche Funkfernsteuerung.
- Ausschließlich die zwingend benötigten Admin-Funktionen implementieren; keine ungesicherte öffentliche Kontoerstellung. Normale Besucher können den lokalen Hop-Tester weiterhin **ohne Login** verwenden.
- Kein fest einprogrammiertes Admin-Passwort und kein produktives Beispielkonto. Einmalige sichere Einrichtung/Bootstrap per CLI oder im geschützten Deploymentkontext, ohne öffentliche Setup-Route; danach schließen.
- Backend prüft **jede** geschützte REST-/WebSocket-Aktion unabhängig von Navigation oder Frontend. Rollen-/Berechtigungsmatrix, standardmäßig verweigern (deny by default). Keine privilegierten Informationen im öffentlichen Bundle oder in API-Fehlerantworten.

## B. Admin-Anmeldung: Passwort + Einmalcode per E-Mail als Pflicht

Der Betreiber wünscht für jeden Admin-Login explizit einen **zusätzlichen E-Mail-Einmalcode**. Implementiere diese zweite Prüfung serverseitig, **kein** bloßer Frontend-Schutz:

1. Erster Schritt: individuelle Admin-Kennung + sicheres Passwort; Passwort mit **Argon2id** und individuellem Salt nach aktuellem OWASP-Stand, keine Klartext-/Schnellhash-Speicherung. Mindestparameter dokumentieren, ressourcengerecht testen. Ausreichende Passwortlänge, schwache/kompromittierte Passwörter vermeiden, keine erfundenen Komplexitätsregeln.
2. Erst nach erfolgreichem Passwortcheck wird ein kryptographisch zufälliger, vorzugsweise **8-stelliger numerischer Einmalcode** an die vorher verifizierte Admin-E-Mail gesendet. Vor erfolgreicher Verifikation **keine vollwertige Adminsession** ausstellen.
3. **Kurze Gültigkeit, Vorschlag maximal 5 Minuten; einmalig; maximal 5 fehlerhafte Codeversuche; maximal ein aktiver Code je Anmeldung.** Ablauffrist, Versuchszähler und Freigabe serverseitig atomar durchsetzen. Auch Resend begrenzen, neuen Code erzeugen und alten invalidieren.
4. Code nicht im Klartext in Datenbank, Anwendung-/SMTP-Debuglogs, URLs oder Browser-Storage ablegen. Wegen des kleinen Codesuchraums nur mit serverseitigem geheimem Schlüssel HMAC/vergleichbarer robuster Tokenstrategie absichern; Geheimnisse nicht in Git speichern.
5. Für ausgehende E-Mail **konfigurierbares authentifiziertes SMTP mit TLS** vorsehen; kompatibel mit geeignetem, vom Betreiber freigegebenem KeyHelp-Mailkonto, **ohne** feste Hostnamen/Ports/Logindaten zu erfinden. Rate-Limit und Versandfehler mit verständlicher Meldung, keine Admin-Freischaltung bei SMTP-Fehler. SMTP-Test unter geschütztem Admin-Setup.
6. Admin-E-Mail-Änderung, Passwortwechsel, Rollenänderung, Sitzungsbeendigung, neue Admin-Accounts und Wiederherstellung erfordern erneute starke Bestätigung (Step-up), Audit-Log, Benachrichtigung und sichere Recovery-Regel. Verlorene Mailbox darf **nicht** durch öffentliche „2FA umgehen“-Route zu umgehen sein.
7. **Wichtige fachliche Einschränkung:** E-Mail-Codes sind als zusätzliche Verifikation umsetzbar, aber laut NIST SP 800-63B-4 **kein anerkannter sicherer Out-of-Band-Authentifizierungsfaktor**. Sie ersetzen **keine** starke phishing-resistente MFA. Dokumentiere das klar. Ergänzend kann später TOTP/WebAuthn/Passkeys ermöglicht werden; nicht ungefragt die gewünschte E-Mail-Prüfung weglassen.

## C. Brute-Force-, Credential-Stuffing- und Spam-Schutz

- Serverseitiges Rate-Limiting für Login, E-Mail-Code-Anforderung, OTP-Verifikation, Recovery, öffentliche API und alle Schreib-/Testendpunkte. Grenzen pro **Konto und IP** sowie allgemeine Serverobergrenze, in Go auch bei Neustart sicher/definiert; in SQLite oder anderer nachweislich robuster Persistenz.
- Mehrfache Fehler: abgestufte Zeitverzögerung/backoff oder zeitlich begrenzte Sperre, **keine** naive unbegrenzte Accountsperre, mit der Angreifer beliebige Administratorkonten dauerhaft lahmlegen können. Logging und Alarmierung.
- Keine Account-Aufzählung: nach außen gleiche generische Antworten für unbekannten Account/falsches Passwort/gesperrten Account, auch durch Zeiten und OTP-Auskunft keine Leaks.
- CAPTCHA ist **nicht** der alleinige Brute-Force-Schutz. E-Mail-Sendeschleifen und DoS über Resend strikt begrenzen.
- Apache/KeyHelp-Proxy: echte Client-IP nur anhand explizit vertrauenswürdiger Reverse-Proxy-Adressen auswerten; beliebige Client-`X-Forwarded-For`-Header dürfen Schutzmechanismen nicht aushebeln.
- Maximalgrenzen für Body-Größe, Uploads, WebSocket-Verbindungen/-Nachrichten, API-Paginierung, Laufzeit und Logs. Kein serverseitiger Trace-Sendezugriff für Gäste oder normale Besucher.

## D. Sessions, Berechtigungen und Websicherheit

- Adminsession **erst nach beiden Anmeldeschritten**; kryptographisch zufällige, serverseitig widerrufbare Session-ID. Regenerieren nach Authentifizierung/Privilege-Änderung, feste und Inaktivitäts-Timeouts dokumentieren, Logout invalidiert.
- Cookie bevorzugt `__Host-...`; `Secure`, `HttpOnly`, `SameSite=Lax/Strict`, `Path=/`, **keine** Domain-Angabe; nur HTTPS. Keine Admin-Tokens in localStorage.
- CSRF-Schutz für schreibende, Cookie-authentifizierte API-Aufrufe und saubere Origin-Prüfung bei WebSocket-Handshake; CORS restriktiv; keine Wildcard + Credentials.
- CSP, HSTS (erst nach Prüfung der KeyHelp-Domain-Zertifikats-/Subdomain-Situation), Referrer-Policy, nosniff, Frame-Schutz, sichere Ausgabe-/HTML-Escapes, SQL-Parameterbindung, Input-Validierung, Schutz gegen XSS/CSRF/Injection/SSRF soweit einschlägig.
- Kein `/debug`, pprof, Entwicklungsserver, Stacktrace, Datenbankpfad oder `.env` öffentlich verfügbar. Go-Backend bindet nur Loopback (oder explizit geschützte Adresse), SQLite und Secrets außerhalb des Webroots.
- Keine Offenlegung privater Funkinhalte/Keys. Sichere Imports/Exports, path traversal verhindern, Security Headers und Berechtigungsprüfung für Downloads/Dateien.
- Rollen und Querschnittsberechtigungen wirklich im Backend testen; Zugriff durch Erraten eines API-Pfads darf keine Schutzmaßnahmen umgehen.

## E. Überwachung, Backups, Updates, Datenschutz

- Audit-Events: erfolgreicher/fehlgeschlagener Admin-Login, OTP-Fehler und -Versandstatus (nie OTP-Inhalt), Lockout, Rechteänderungen, Passwort-/Mailänderung, Backup-/Restore-/Exportaktion und sicherheitsrelevante Konfiguration. Datensparsame Zeitstempel/Metadaten, Logrotation und begrenzte Aufbewahrung; keine Passwörter/Geheimnisse oder privaten Nachrichten.
- Sicherheitsalarme an die verifizierte Betreiber-E-Mail bei gehäuften Angriffen bzw. kritischen Adminänderungen, gegen Mailfluten gedrosselt. Benachrichtigungen ohne sensible Details.
- Konsistentes SQLite-Backup/Wiederherstellung, gesicherte Secrets, restriktive Dateiberechtigungen, dokumentierte Updates und Rollback; keine globale KeyHelp-Konfigurationsänderung.
- SCA/Dependency-Checks für Go und npm, Secret-Scanning, statische Analyse und Sicherheitsprüfungen in CI. Keine Fremdabhängigkeit ungeprüft übernehmen.
- Sicherheitsmeldestelle (`SECURITY.md`) und Installationscheckliste vor öffentlichem Rollout.

## F. Sicherheitsabnahme (MUSS)

| Kennung | Nachweis |
|---|---|
| SEC-01 | Direkter GET/POST auf `/admin` und alle Admin-REST-/WebSocket-Routen ohne vollwertige Adminsession wird abgewiesen, keine vertraulichen Daten. |
| SEC-02 | Korrektes Passwort **allein** erlaubt keinen Adminzugriff; erst nach gültigem E-Mail-Einmalcode. |
| SEC-03 | OTP abgelaufen, wiederverwendet, falsch, zu oft geraten und durch Resend ersetzt -> abgewiesen. |
| SEC-04 | Simulierte Fehlanmeldungen, verteilte IPs, Resend und API-Flood -> Schutz greift; kein dauerhafter Fremdaccount-Lockout. |
| SEC-05 | SMTP-Ausfall verhindert Adminfreigabe; vorhandene freigegebene öffentliche Funktion läuft unabhängig davon. |
| SEC-06 | Session-Cookies sicher; Logout/Timeout/Session-Rotation nachweisbar; CSRF/CORS/Origin wirksam. |
| SEC-07 | Kein erzwungener Login beim gewöhnlichen Besucher-Hop-Test, keine Pi-/Observer-Aktivierung. |
| SEC-08 | SMTP-Zugang, Codes, Passwörter, Tokens, .env und private Logs tauchen weder im Repository noch im Build noch in Logs auf. |
| SEC-09 | Vertrauenswürdige Proxy-IP-Verarbeitung über Apache/KeyHelp, Health-/WebSocket-Routen und statische Oberfläche mit Integrationstest geprüft. |
| SEC-10 | Administration nutzbar, Backup/Restore geprüft, Audit-Logs und Benachrichtigungen arbeiten; nicht auf echter Hardware/SMTP getestete Teile werden ausdrücklich als offen markiert. |

## Verbindliche Primär- und Sicherheitsquellen
- [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [OWASP Multifactor Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html)
- [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b.html)

**Codex-Hinweis:** Bei laufender Entwicklung diese Freigabe als ergänzenden Änderungsauftrag behandeln, Code in einem eigenen Branch integrieren und bestehende Änderungen **nicht** blind überschreiben. Alle SEC-Abnahmen vor produktivem Einsatz nachweisen.
