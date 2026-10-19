# Verbindliche Sicherheits- und Adminfreigabe R1

**Stand: 19. Oktober 2026. Priorität: MUSS vor öffentlichem Produktivbetrieb.**

## Warum dieses Dokument neu ist

Die bisherigen Angaben zu Rate-Limits, Rollenprüfung und TLS reichen für einen öffentlichen Dienst nicht. **Ein vollständiger administrativer Bereich ist in Release R1 verpflichtend**, nicht optional. Diese Präzisierung ergänzt und übersteuert ältere Formulierungen („optional“, „falls erforderlich“, „möglicher Adminbereich“). **Der bereits laufende Codex-Auftrag muss diese Vorgaben aufnehmen**. Vorliegende Änderungen dürfen nicht blind überschrieben werden.

## A. Adminbereich ist verpflichtend

- Eigenständige deutschsprachige, mobil nutzbare Admin-GUI mit gesondertem Login auf nachvollziehbarer Route (z. B. `/admin`); eine geheime URL ist kein Schutz.
- Nur berechtigte Administratoren können System-/API-Zustand, Konfiguration, sichere Diagnose- und Audit-Logs, lokale Datenhaltung, Backup-/Restorestatus, Import-/Exportregeln und sicherheitsrelevante Ereignisse sehen und verwalten.
- Vorhandene Observer- und Pi-Integrationen bleiben **deaktiviert und unsichtbar**, auch für normale Benutzer; Admin darf sie in R1 **nicht** versehentlich aktivieren können. Keine öffentliche Funkfernsteuerung.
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
