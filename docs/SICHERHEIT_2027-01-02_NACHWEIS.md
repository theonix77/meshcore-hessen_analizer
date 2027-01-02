# Sicherheits-Härtung und Administrator-Erstanlage – Prüfnachweis 02.01.2027

Geprüfter Programmstand: `4d868e792fbbf2bdb054271b45fe99de0f602b3c`, Draft-PR #7. Keine Änderung von `main`, Produktivsystemen, Raspberry Pi, Testbot oder Funkzugang. Die vorbestehenden standardmäßig deaktivierten Module bleiben deaktiviert.

## Umsetzung

- Einmalige, auditierte CLI-Erstanlage in einer gesperrten MariaDB-Transaktion; vorhandene Konten (auch deaktivierte) sperren den Bootstrap. Kein Standardkonto; keine öffentliche Erstanlage. Folgekonto nur über die geschützte Einladung. Eingabe und Konfiguration: [Admin-Erstanlage und Härtung](ADMIN_ERSTANLAGE_UND_HAERTUNG.md).
- Elf öffentliche Navigationsbereiche; kein sichtbarer Admin-Einstieg. Direktaufruf bleibt möglich, ist jedoch kein Sicherheitsmechanismus. Passwort, E-Mail-Code, serverseitige Rolle, CSRF, Step-up und persistente Konto-/IP-Limits bleiben erhalten.
- Getrennte HTTP-Budgets für öffentliche Anfragen, Authentifizierung einschließlich Einladungsannahme, Admin-Anfragen und Gateway; getrennte öffentliche/geschützte WebSocket-Budgets; begrenzte gleichzeitige Anfragen, IPv6-/64-Gruppierung und begrenzte IP-Tabellen. Keine gemeinsame 600er-Sperre mehr. Die Transportlimits gelten pro Prozess; kein Ersatz für Netz-/Edge-DDoS-Schutz.
- CodeQL-Befunde zur Rollen-Typumwandlung und E-Mail-Header-Erstellung behoben; SMTP-Mailboxprüfung vor dem Versand und Verbindungsdeadline hinzugefügt.
- Apache-KeyHelp-Muster mit spezifischer geschützter Stream-Regel und optionaler Admin-IP-/VPN-Beschränkung; keine Produktiv-Konfigurationsänderung.

## Ausgeführte Prüfungen

[R1 verification 53277592398](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53277592398): 498/498 Frontend-Unit-Tests (109 Dateien), 225/225 Playwright-Tests, 4/4 Compose-TLS-Tests, 6/6 SDK-Gateway-Tests. Go-Race, Vet, govulncheck, npm-Audit (0 erkannte Schwachstellen), XAMPP-Build, MariaDB-Backup/Restore (19 Tabellen, Schema 27) bestanden. Der echte CLI-Test in einer separaten leeren MariaDB legt ein Konto an, weist den zweiten Aufruf ab und prüft das einmalige Audit-Ereignis. Die OTP-Race-Prüfung prüft weiterhin exakt eine erfolgreiche Transaktion.

[CodeQL 53277592571](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53277592571): 0 Befunde für Go und 0 für JavaScript/TypeScript. [Gitleaks im selben R1-Lauf](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53277592398/job/164992732443): aktueller Quellbaum ohne erkannte Secrets; historische Inventur 12 Treffer der Regel generic-api-key. Alle 12 Fundstellen am jeweiligen historischen Quellstand gelesen und eingeordnet, ohne Werte im Bericht auszugeben:

| Historischer Quellstand | Fundstellen | Bewertung |
| --- | --- | --- |
| `e548b6d6ea9faa57c89ee12af3b92b0d2e9c78a2` | `pilots/corescope-mit/decoder_test.go`, Zeilen 1106, 1125, 1139, 1196, 1236, 1295, 1342, 1356, 1372 | Zwei feste 16-Byte-Testschlüssel in neun künstlich erzeugten Testciphertext-Fällen, kein Laufzeit-/Betreibergeheimnis |
| `be75301ef104205d4d757fdce24ad7bf838b78b7` | `tests/observer-health-flow.spec.ts:106` | Deterministischer synthetischer Testkanal |
| `9d899c42305562d563b4572d33b8f55665936cad` | `src/storage.test.ts:52` | Datenschutz-Testmarker |
| `bdf33f9d54b8351b623980f74634cb0da38c3963` | `README.md:96` | Beschreibender Platzhalter für die erforderliche OTP-Konfiguration, keine echte Zugangsinformation |

Keine globale Scanner-Ausnahme, kein Umschreiben der Git-Historie. Scannerabdeckung ist begrenzt; keine Behauptung absoluter Geheimnisfreiheit.

[Designworkflow 53277592422](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53277592422): 217 tatsächliche [Chromium-Screenshots](images/design-20270102-security/README.md), Desktop, Tablet, Mobil, Hell/Dunkel. Dashboard Desktop/Mobil und Admin-Login Desktop/Mobil zusätzlich visuell kontrolliert (identische PNG-Objekte des vorausgegangenen Designlaufs). Vollständige manuelle Einzelabnahme aller Bilder ausstehend.

## Installationspakete

[Paketworkflow 53277592385](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53277592385): fünf ZIP-Archive (Linux-/Windows-Backend, KeyHelp-Frontend sowie XAMPP-Standard und bestehender XAMPP-Ordner) erstellt und alle fünf SHA-256-Prüfsummen erfolgreich verifiziert. [Installationspakete herunterladen](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53277592385/artifacts/18457368495) (befristet bis 16.01.2027, 10:29 Uhr MEZ). Kein Produktivdeployment.

## Nicht vorgetäuschte Betriebsabnahme

Kein Produktiv-WAF/Edge-/DDoS-Dienst eingerichtet oder aktiviert, keine reale KeyHelp-/Apache-Konfiguration geprüft, keine produktive Origin-IP-Sperre, keine echte SMTP-Mailboxzustellung, keine unabhängige Penetrationsprüfung/Lastprüfung oder vollständige ASVS-5.0-Abnahme. Die bestehende Passwort-/E-Mail-OTP-Pflicht wird nicht durch Passkeys ersetzt; phishing-resistente Passkeys sind noch nicht integriert. Reale Funkhardware-/Pi-/Testbot-Freigaben bleiben getrennt. Das Repository bleibt Draft.
