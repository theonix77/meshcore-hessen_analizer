**VERBINDLICHE NEUE BETREIBERENTSCHEIDUNG 27.10.2026 – VORRANG VOR ÄLTEREN OBSERVER-/SSH-REGELN:** [docs/VERBINDLICHE_BETREIBERVORGABEN_2026-10-27.md](docs/VERBINDLICHE_BETREIBERVORGABEN_2026-10-27.md). MQTT-/Observer-Konfiguration und ausdrückliche Aktivierung/Deaktivierung gehören ausschließlich in die serverseitig durch Passwort + E-Mail-OTP geschützte Admin-GUI. Jede Änderung braucht zusätzliche frische, einmalige Passwort-plus-E-Mail-OTP-Step-up-Bestätigung; MariaDB-Migration, authentifizierte Verschlüsselung von Geheimnissen, TLS-Zertifikatsprüfung, RBAC, CSRF, Audit und Rate-Limits sind Pflicht. Ohne ausdrücklichen Admin-Schritt bleiben die Dienste deaktiviert und öffentlich unsichtbar. Kein produktiver Start, kein Pi-/Bot-/Portzugriff; nur nachweislich Open-Source-lizenzierter und kompatibler Fremdcode. Ältere „nur SSH“, „kein Admin-Schalter“ und pauschale R2-Sperren gelten **für diesen ausdrücklich neu freigegebenen geschützten Admin-Verwaltungsumfang nicht mehr**. Alle sonstigen Sicherheits- und Hardwaregrenzen bleiben unverändert.

# Verbindliche Entwicklungsfreigabe — Stand 19.10.2026

> **R1-DATENBANK ENTSCHEIDUNG:** MariaDB/MySQL als primäre Pflichtdatenbank. `docs/DATENBANK_MARIADB_R1.md` übersteuert alle SQLite-Hauptstack-Aussagen. Admin/2FA/Brute-Force auf dieser DB. XAMPP/KeyHelp inklusive korrektem Asset-Basispfad unterstützen.

**SICHERHEITSPRÄZISIERUNG R1 (verbindlich):** Ein voll funktionsfähiger Adminbereich ist **MUSS**. Admin-Login benötigt Passwort plus E-Mail-Einmalcode, Brute-Force-/Rate-Limit-Schutz, sichere Sessions und Sicherheitsabnahmetests. Die neuere [Sicherheitsfreigabe](docs/SICHERHEIT_ADMIN_R1.md) bzw. [`docs/SICHERHEIT_ADMIN_R1.md`](SICHERHEIT_ADMIN_R1.md) hat Vorrang vor älteren optionalen Admin-Formulierungen. Kein Account/SMTP-Zugang wird erfunden; Observer bleibt verborgen. Sicherheitsgrenzen des E-Mail-Codes gemäß NIST dokumentieren.


**Freigabe R1: Alle nicht-observerabhängigen Analyzer- und Hop-Test-Funktionen zuerst vollständig entwickeln.**

**Betreiberpräzisierung vom 26.10.2026:** MariaDB bleibt verpflichtend. MQTT und Observer gehören als vorbereitete, standardmäßig deaktivierte Module zum Zielsystem. In der vollständig authentifizierten Admin-GUI darf ihr nicht-sensibler Vorbereitungsstatus angezeigt werden. Brokerziele, TLS-Dateipfade, Kennungen und spätere Aktivierung werden ausschließlich serverseitig über SSH verwaltet; es gibt keinen Browser-Schalter, keinen öffentlichen Hinweis und noch keinen laufenden Subscriber/Observer.

**Betriebsumgebung ist ein bereits produktiv genutzter Apache-/KeyHelp-Server.** Die ergänzende verbindliche Hosting-Spezifikation steht in [`docs/DEPLOYMENT_KEYHELP.md`](DEPLOYMENT_KEYHELP.md). Keine Änderungen an vorhandenen Domains, Mail-, TLS- oder Apache-Einstellungen ohne Freigabe.

Diese konkrete spätere Nutzerentscheidung hat **Vorrang vor dem Pflichtenheft v1.0**, soweit dieses für die erste Version öffentliche/aktive Observer-Funktionen als Muss bezeichnet. Andere Anforderungen bleiben erhalten, soweit sie ohne echte Observer- oder Pi-Daten sinnvoll erfüllbar sind.

## Observer (nur vorbereiten, nicht veröffentlichen)
- Ausschließlich minimale interne Typen/Adapter-Schnittstellen plus Feature-Flag, standardmäßig strikt **deaktiviert**.
- Kein Observer-Datenimport, kein MQTT-Broker oder MQTT-Subscriber, keine Registrierung/Verwaltung, kein Stream, kein echter Ingest-Endpunkt, keine öffentliche Observer-Statistik, keine Observer-Onboarding-Strecke.
- **Nutzeroberfläche:** Kein Wort „Observer“, kein Menüpunkt, keine Karte/Legende, kein Hinweis „kommt bald“, keine Umschaltoption. Selbst in leeren Zuständen keine Observer-Abhängigkeit als Fehler melden.
- Auch nicht in öffentlich generierter Hilfe/API-Referenz als verwendbare Funktion darstellen. Ein technisches Entwicklerdokument darf die vorbereiteten Schnittstellen nennen.
- Interne Struktur so halten, dass reale Observer später ergänzt werden können, ohne die anderen Funktionen umbauen zu müssen. Zusätzliche Aktivierung erfordert eine neue ausdrückliche Freigabe.

## Übersteuerte Anforderungen und Tests
- **RX-03–RX-09:** Für Release R1 nicht implementieren, nicht öffentlich; nur passende schlanke interne Datentypen anlegen. RX-01–RX-02 bleiben aktiv, soweit lokaler Companion echte Daten bereitstellt. RX-06 (Privatsphäre) bleibt als Sicherheitsvorgabe allgemein aktiv.
- **NET-01–NET-07:** Netzansicht ausschließlich aus lokalen/ausdrücklich freigegebenen realen oder als Demo markierten Importdaten; keine angeblich vollständige öffentliche Live-Netzkarte ohne Datenquelle.
- **HOP-12:** Abgleich mit fremden Observern zurückgestellt; andere Hop-Funktionen umsetzen, soweit technisch/versionsbedingt möglich.
- **ROUTE-04 bis ROUTE-07:** Nur aus eigener Node-/Testdatenquelle erreichbare Auswertungen, kein behaupteter Fremd-Observer-Vergleich.
- **PI-01 bis PI-10:** Schutz des laufenden Bots gilt ab sofort. Keine Pi-Integration in R1 – nur deaktiviertes Gateway-Interface, keine Beeinträchtigung/Änderung des Pi oder seines seriellen Anschlusses.
- **AT-06, AT-08, AT-09 und observerbasierte Teile weiterer Abnahmetests:** Auf späteres Release R2 verschoben, ohne sie als bestanden zu kennzeichnen; reale Hardware-Abnahmen bleiben explizit offen, wenn keine Hardware in Testumgebung.
- **Rollen:** R1 nur öffentlicher Benutzer (mit/ohne eigenen Node) und lokale Funktionen; Observerbetreiber-/Observer-Admin-Oberflächen entfallen vollständig. Admin-Rechte nur, falls das konkrete Backend tatsächlich Verwaltungsaktionen benötigt.

## Technische Randbedingungen
- **Produktiver Apache unter KeyHelp:** Der Betreiber hostet dort bereits bestehende Webseiten. Neues Frontend nur unter eigenständiger KeyHelp-Domain/Subdomain; API/WebSocket ausschließlich KeyHelp-kompatibel proxien. Keine globalen Änderungen. Ein Apache-VHost ist **kein automatisch verfügbares Backend**; Rechte und Hintergrunddienste sind vor Live-Installation zu prüfen.
- **R1-Technikstack:** React/TypeScript/Vite, Leaflet/MapLibre, **Go**, **SQLite**, **REST und WebSocket**; Docker Compose lokal für Tests, auf KeyHelp nur optional. PostgreSQL später, MQTT/Mosquitto in R1 aus. Details: `docs/DEPLOYMENT_KEYHELP.md`.
- Für den produktiven Pi bekannt: Raspberry Pi 4 B Rev 1.5, 1 GB RAM, ARM64, Hessen-Testbot unter `/opt/meshcore-hessen/hessen-testbot.py`, Uptime Kuma in Docker. **Keine Änderungen oder Portkonkurrenz**.
- Für lokale Nutzer wird nur die Browser-API verwendet, die tatsächlich unterstützt wird; keine ungeprüfte iOS-/Safari-Zusage.
- Bereits vorhandene Reichweiten-/Standortplanung der Projektseite bleibt unverändert.
- Software soll von Anfang an ohne Observer-MQTT und ohne Pi erreichbar und benutzbar sein.

## Fertigstellungsziel
Ein Ende-zu-Ende startbarer Analyzer mit wirklicher UI, Backend, lokalem Companion/Hop-Trace, Diagnose, lokaler Historie, Test-Fixtures, Tests, Apache-Deploymentbeispiel und deutscher Dokumentation, nicht nur ein optischer Prototyp.
