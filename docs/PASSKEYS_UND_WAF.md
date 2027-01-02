# Passkeys und vorgelagerte Schutzmaßnahmen

## Administration

Der Erstadministrator wird unverändert offline angelegt. Nach Passwort und E-Mail-Einmalcode kann er unter **Administration → Passkeys** einen Passkey registrieren. Die Registrierung verlangt eine frische Passwort- und E-Mail-Step-up-Bestätigung, anschließend eine Benutzerverifikation am Gerät. Das Backend nutzt go-webauthn v0.18.2 (BSD-3-Clause). Der Browser übermittelt ausschließlich öffentliche WebAuthn-Credential-Daten, Challenge-Antworten und Signaturen; der private Schlüssel bleibt am Authenticator.

Nach erfolgreicher Registrierung werden sämtliche bisherigen Admin-Sitzungen und ausstehenden Login-Codes des Kontos widerrufen. Jede nächste Anmeldung erfordert Passwort, E-Mail-Code und eine gültige Passkey-Signatur (Benutzerverifikation erforderlich). Keine Ausweichanmeldung bei einem falschen, fehlenden oder an einer anderen Origin registrierten Passkey. Challenge-Zustand bleibt im Backend, ist zeitlich begrenzt und einmalig verwendbar. Die RP-ID wird aus der exakt konfigurierten Backend-Origin ermittelt, nie aus ungeprüften Forwarding-Headern. HTTPS mit DNS-Hostname oder localhost erforderlich; eine IP-Adresse als Host wird nicht als Passkey-RP verwendet.

Vor produktiver Freigabe für jedes Admin-Konto zwei unabhängige Geräte/Schlüssel registrieren. Die anfängliche Anmeldung ohne registrierte Passkeys bleibt für die Erstanlage und ausdrücklich bestätigte Offline-Recovery verfügbar. Maximal zehn Passkeys pro Konto. Geschützter Widerruf einzelner Schlüssel verlangt erneute Passwort-/E-Mail-Bestätigung und beendet alle alten Sitzungen. Der letzte Schlüssel einer RP-ID kann online nicht entfernt werden.

### Offline-Wiederherstellung

Die bestehende Offline-Passwort-Recovery entfernt Passkeys **nicht automatisch**. Sind alle Schlüssel verloren, muss der Betreiber ausdrücklich beide Schritte freigeben. Auf der privaten Betreiberkonsole, mit konfigurierten DB-Variablen, das neue Passwort ausschließlich über die bestehende kurzlebige Umgebungsvariable `ADMIN_RECOVERY_NEW_PASSWORD` eingeben, dann:

```bash
./analyzer -recover-admin eigene-mail@example.invalid -confirm-admin-recovery -reset-admin-passkeys
```

Danach Passwortvariable entfernen. Der Befehl widerruft Schlüssel, Sitzungen und Einmalcodes atomar und schreibt ein Audit-Ereignis. Die kontrollierte Mailbox wird nicht geändert, E-Mail-Code ist weiterhin erforderlich; danach neue Passkeys registrieren. Die Operator-Konsole selbst ist besonders zu schützen. Kein öffentlich erreichbarer Recovery-Endpunkt.

## WAF und vorgelagerter DDoS-Schutz

- [KeyHelp-WAF-Muster](../deploy/keyhelp/apache-waf.conf.example): ausschließlich in der separaten Analyzer-Subdomain einsetzen. ModSecurity und OWASP CRS vorab durch den Betreiber installieren und warten. CRS 4.31+; Regeln nicht doppelt laden. Zunächst DetectionOnly in einer isolierten Installation, Fehlalarme nur eng begrenzt korrigieren, anschließend Blocking-Modus On und erneut testen. Keine globale Änderung anderer KeyHelp-Websites.
- Der CI-Test nutzt die offizielle Apache-CRS-Docker-Ausgabe in einem isolierten Docker-Netz und prüft, dass harmlose GET-/PUT-Anfragen durchgelassen, ein nicht erlaubtes HTTP-Verfahren aber blockiert wird. Das verifizierte CRS-Containerimage ist per SHA-256-Digest fixiert; bei Sicherheitsupdates muss der Digest nach erneuter Prüfung aktualisiert werden. Die echte KeyHelp-VHost-Konfiguration ist damit noch nicht produktiv abgenommen.
- [Origin-Sperren-Muster](../deploy/keyhelp/apache-edge-origin.conf.example): ausschließlich echte Netze eines durch den Betreiber ausgewählten vorgelagerten Dienstes eintragen. Prüfen, ob direkte Origin-Zugriffe durch Netz-/Host-Firewall und die eigene Subdomain-Beschränkung wirksam verhindert sind. Zertifikatserneuerung, Edge-Client-IP-Vertrauen, HTTPS, WebSockets und Gateway-Zugänge zuvor verifizieren.
- Contabo stellt laut [offizieller Anbieter-Dokumentation](https://help.contabo.com/de/support/solutions/articles/103000269957-verf%C3%BCgt-mein-server-%C3%BCber-einen-ddos-schutz-) den vorgelagerten DDoS-Grundschutz für alle Server und Webspace-Pakete automatisch und kostenfrei bereit (geprüft am 02.01.2027). Das bestätigt die allgemeine Anbieterleistung, nicht die individuelle Betriebsabnahme oder eine Garantie gegen sämtliche Angriffe. Ein zusätzlicher HTTP-Edge-Dienst ist davon zu unterscheiden. Die produktive WAF-/Origin-Konfiguration auf KeyHelp und die Prüfung der konkreten Analyzer-Installation bleiben offen. Eine lokale WAF kann keine gesättigte Internetanbindung freihalten. Keine realen Änderungen an Contabo, KeyHelp, laufenden Websites oder Raspberry Pi ohne gesonderte Freigabe.
- WAF- und Apache-Logs können sicherheitsrelevante Daten enthalten. Kein öffentliches Logging, keine kompletten Request-/Response-Bodies, private Zugriffsrechte, kurze Aufbewahrung, tatsächliche Logausgabe vor Freigabe kontrollieren. Keine pauschalen CRS-Ausnahmen für Admin- oder Passkey-Anfragen.
- Unabhängige Sicherheits- und Lastprüfung im isolierten Staging sowie vollständige OWASP-ASVS-Abnahme bleiben Pflicht.

Primärquellen: [go-webauthn v0.18.2](https://github.com/go-webauthn/webauthn/tree/v0.18.2), [OWASP CRS Docker](https://github.com/coreruleset/modsecurity-crs-docker/tree/release/20261229), [Apache-Ausdrücke](https://httpd.apache.org/docs/2.4/expr.html).

Ergänzende Primärquellen: [W3C Web Authentication Level 3, insbesondere Origin-Prüfung](https://www.w3.org/TR/2026/REC-webauthn-3-20260825/), [OWASP CRS Dokumentation](https://coreruleset.org/docs/).
