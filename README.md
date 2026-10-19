# MeshCore Hessen – Analyzer & Hop-Tester

Geplantes, selbst hostbares Analysewerkzeug für MeshCore mit deutschsprachiger Weboberfläche.

> **Projektstand:** Konzept und Pflichtenheft. In diesem Repository ist noch keine lauffähige Analyzer-Implementierung veröffentlicht.

## Projektziel

- **Hop-Tester über den eigenen Companion-Node:** Bluetooth/USB, Trace-Tests, Hop-Auswertung, SNR-Werte und Routenhistorie.
- **Netzwerkanalyse:** Observer-Daten, Live-Empfang, Paket- und Routinganalyse, Regionen/Scopes, Repeater und historische Messwerte.
- **Fehlersuche:** Klare Trennung von beobachteten Paketen, bestätigten Zustellungen und nur vermuteten Funkwegen.
- **Vorhandene Netzplanung erhalten:** Keine Neuentwicklung der Planungsfunktionen der MeshCore-Hessen-Webseite.
- **Selbst hostbar:** Apache als HTTPS-/Reverse-Proxy; Backend-Dienste und Datenerfassung separat.
- **Hessen-Testbot erhalten:** Raspberry Pi mit angeschlossenem Companion bleibt zunächst unverändert. Keine konkurrierenden seriellen Verbindungen oder öffentlich zugängliche Sendefunktion.

## Datenquellen

1. Persönlicher Companion-Node des Benutzers (lokal im Browser, ohne automatischen Upload).
2. Freiwillig angebundene Observer (passive Funkbeobachtungen, optional über MQTT).
3. Optional der bestehende Raspberry Pi mit Hessen-Testbot – erst nach Prüfung der tatsächlich verfügbaren Daten und einer konfliktfreien Zugriffsschicht.

Ein Observer erfasst ausschließlich Pakete, die am jeweiligen Standort empfangen werden. Das belegt weder eine vollständige Netzsicht noch automatisch die Zustellung einer Nachricht.

## Dokumentation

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
