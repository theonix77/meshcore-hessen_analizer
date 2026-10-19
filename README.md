# MeshCore Hessen – Analyzer & Hop-Tester

> **Hosting/Datenbank R1:** Produktivserver **Apache/KeyHelp + MariaDB/MySQL**; XAMPP-Tests unter Windows ebenfalls MariaDB/MySQL. Die frühere SQLite-Entscheidung ist durch [DATENBANK_MARIADB_R1.md](docs/DATENBANK_MARIADB_R1.md) aufgehoben. PR #2 wird noch angepasst; keine bereits abgeschlossene Datenbankumstellung behaupten.

Selbst hostbares Open-Source-Projekt für MeshCore mit deutschsprachiger Weboberfläche. **Aktuell wird die erste Version ohne aktive Observer entwickelt.**

> **Projektstand:** Entwicklung vorbereitet; Codex-Auftrag und Pflichtenheft vorhanden. Eine fertige Webanwendung oder erfolgreiche Hardware-Tests werden hier nicht behauptet.

## Projektziel

- **Hop-Tester über den eigenen Companion-Node:** Bluetooth/USB, Trace-Tests, Hop-Auswertung, SNR-Werte und Routenhistorie.
- **Netzwerkanalyse:** Lokaler Live-Empfang, Paket- und Routinganalyse, Regionen/Scopes, Repeater und historische Messwerte. Ohne verfügbare reale Daten keine erfundene öffentliche Live-Netzkarte.
- **Fehlersuche:** Klare Trennung von beobachteten Paketen, bestätigten Zustellungen und nur vermuteten Funkwegen.
- **Vorhandene Netzplanung erhalten:** Keine Neuentwicklung der Planungsfunktionen der MeshCore-Hessen-Webseite.
- **Selbst hostbar:** Bereits genutzter **Apache-Server unter KeyHelp** (separate Subdomain, vorhandene Websites bleiben unberührt); Go-Backend/SQLite nur bei geeigneten Rechten als separater Dienst.
- **Hessen-Testbot erhalten:** Raspberry Pi mit angeschlossenem Companion bleibt zunächst unverändert. Keine konkurrierenden seriellen Verbindungen oder öffentlich zugängliche Sendefunktion.

## Datenquellen

1. Persönlicher Companion-Node des Benutzers (lokal im Browser, ohne automatischen Upload).
2. **Observer sind für Release R1 deaktiviert und öffentlich unsichtbar.** Nur interne Schnittstellen-Platzhalter ohne MQTT-Datenaufnahme.
3. **Raspberry Pi/Hessen-Testbot bleiben unverändert.** Eine spätere Anbindung wird technisch dokumentiert, aber in R1 nicht aktiviert.

Ein Observer erfasst ausschließlich Pakete, die am jeweiligen Standort empfangen werden. Das belegt weder eine vollständige Netzsicht noch automatisch die Zustellung einer Nachricht.

## Dokumentation

- [Aktuelle Entwicklungsfreigabe R1](docs/UMSETZUNGSFREIGABE.md)
- [Verbindliche KeyHelp-/Apache-Hostingvorgaben](docs/DEPLOYMENT_KEYHELP.md)
- [Verbindliche MariaDB/MySQL-Entscheidung und XAMPP-Tests](docs/DATENBANK_MARIADB_R1.md)
- [Admin- und Sicherheitsfreigabe R1](docs/SICHERHEIT_ADMIN_R1.md)
- [Einmalauftrag für Codex](docs/CODEX_MASTER_AUFTRAG.md)
- [AGENTS.md: verbindliche Entwicklungsregeln](AGENTS.md)
- [Pflichtenheft](docs/Pflichtenheft.md)
- [Observer – Zweck und Grenzen](docs/Observer.md)

## Datenschutz und Sicherheit

Keine privaten Schlüssel, Zugangsdaten oder persönlichen Nachrichten in Git einchecken. Beobachtungen und Standorte werden nicht automatisch öffentlich veröffentlicht. Aktive Tests über den Raspberry Pi sind nicht öffentlich freigegeben.

## Open-Source-Status

**Ziel ist eine Open-Source-Veröffentlichung.** Das Repository ist derzeit privat. Die endgültige Softwarelizenz ist noch nicht festgelegt; vor einer öffentlichen Codeveröffentlichung wird eine passende Lizenzdatei ergänzt.

## Technische Referenzen

- [Offizielle MeshCore-Dokumentation](https://docs.meshcore.io/)
- [MeshCore-Python-Bibliothek](https://github.com/meshcore-dev/meshcore_py)
- [meshcore-packet-capture](https://github.com/agessaman/meshcore-packet-capture)
