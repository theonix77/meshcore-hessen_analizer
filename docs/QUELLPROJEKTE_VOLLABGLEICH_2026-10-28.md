# Vollabgleich der verbindlichen Quellprojekte – 28.10.2026

Dieser Abgleich ist die Arbeitsgrundlage für die weitere Integration. Er ersetzt die frühere Annahme, einzelne übernommene UI-Helfer seien bereits eine vollständige Analyzer-Integration. Alle Repositories wurden am 28.10.2026 als flacher, unveränderter Checkout unter `.tmp/upstream-audit/` geprüft. Dieser temporäre Auditordner gehört nicht zum Produkt und wird nicht ausgeliefert.

## Verifizierte Stände und Lizenzgrenzen

| Projekt | geprüfter Commit | Lizenzbefund | Verbindliche Entscheidung |
| --- | --- | --- | --- |
| CoreScope | `660cbbf5ff22177dd37b81de227a04f1977655f1` | Repository-Lizenz GPL-3.0; einzelne `package.json`-Angabe ISC übersteuert nicht die Repository-Gesamtlizenz | Funktionen und Datenflüsse vergleichen; kein Quellcodeimport in das derzeit MIT-lizenzierte Gesamtprojekt ohne neue Gesamt-Lizenzentscheidung |
| liteScope | `f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9` | MIT, Copyright 2026 riko.dev | Abgrenzbare MIT-Frontendmodule dürfen mit Attribution adaptiert werden; der als CoreScope-Port bezeichnete Go-Decoder bleibt ausgeschlossen |
| Beacon Server | `942115117bc3a08b45f8354d7712e7a6e53ba95d` | AGPL-3.0, Copyright 2026 Beacon Contributors | Architektur und Datenmodell als Referenz; kein Codeimport in den MIT-Bestand |
| Beacon Web | `e9b5705115059cff29922a918c21b6662ea0e51c` | AGPL-3.0-or-later | UI-Funktionsvergleich, kein Codeimport |
| Mesh Health Check | `8ac330b8206c94d2c5d5d0836939cf30207a283e` | keine LICENSE/COPYING-Datei, Paket `private: true` | Funktionsreferenz; keinerlei Codeübernahme |
| meshcore.js | `26193c059fcd1d0524f1ad5b19fd88287ecc5c61` | MIT, Copyright 2025–2026 Liam Cottle | Bereits abgegrenzte Konstanten/Parserteile mit Attribution integriert; weitere Nutzung nur versionsbezogen |
| meshcore_py | `105f407b85b19709ffff8616d3bf1e83b79c0b9a` | MIT, Copyright 2025 Florent de Lamotte | Protokoll- und Trace-Referenz; kein Python-Laufzeitdienst erforderlich |
| HopRadar | kein offenes Repository verifiziert | keine bestätigte Quellcode-Lizenz | ausschließlich sichtbare Funktionsreferenz, kein Codeimport |

## Funktionsabgleich

| Funktionsgruppe | CoreScope | liteScope | Beacon | Health Check | Stand im Hessen Analyzer nach diesem Integrationsschritt |
| --- | --- | --- | --- | --- | --- |
| TLS-MQTT-Aufnahme | vorhanden | vorhanden | vorhanden, mit begrenzter Queue | vorhanden | Paho v1.5.1, TLS-only, Admin-Step-up, Größenlimit und Reconnect vorhanden |
| Empfangspersistenz | Pakete/Beobachter | Tx + getrennte Beobachtungen | Paket + mehrere Beobachtungen | Testcode/Observer | **Migration 007:** datensparsame Beobachtung pro Observer; kein Klartext/Rohpaket in MariaDB |
| Mehrbeobachter-Zuordnung | vorhanden | Fingerabdruck/Deduplizierung | Beobachtungszählung | vorhanden | zeitlich begrenzte SHA-256-Fingerabdruck-Zuordnung; ausdrücklich keine Zustellbestätigung |
| Live-Feed/Historie | vorhanden | `Packets`, Stream | WebSocket-Events | Dashboard | lokaler Browserfeed vollständig; interne Observer-Historie im geschützten Adminbereich begonnen |
| Paketdetails | Decoder/Routes | `PacketDetailPanel`, `PacketTrace` | Paket-/Pfad-API | Paketdiagnose | liteScope-Abschnittsmetadaten und MeshCore-Parser vorhanden; zentraler Raw-Decoder bleibt noch getrennt zu vervollständigen |
| Hash/Kollisionen | vorhanden | `HashMatrix` | Pfadauflösung | Codes/Scopes | MIT-Hashmatrix mit 1/2/4 Byte und manueller Hop-Auswahl integriert |
| Signalstatistik/Zeitverlauf | vorhanden | Analytics | Signal-/Serien-API | Observervergleich | lokales Histogramm vorhanden; interne RSSI/SNR-Beobachtungen jetzt persistent, Zeitreihen-UI noch auszubauen |
| Nodes/Observer | vorhanden | Nodes/Observers | Nodes/Obserververzeichnis | nächste Observer | lokale Kontakte vorhanden; interne Observerliste aus Empfangsdaten ableitbar, öffentliche Ansicht absichtlich verborgen |
| Karte | vorhanden | Map/LiveMap | MapView | Standortverfeinerung | lokale bestätigte Daten und Opt-in-OSM vorhanden; keine observerbasierte öffentliche Livekarte |
| Suche/Filter/Export | vorhanden | Spotlight/Filter/Storage | FilterBar/DataTable | Filter | Paketmonitor umfangreich; zentrale Adminfilter und aggregierter Export noch auszubauen |
| Admin/Sicherheit | begrenzt | keine vergleichbare 2FA-Verwaltung | eigene Adminmodule | begrenzt | MariaDB, Passwort + E-Mail-Code, Step-up, RBAC, CSRF, Rate-Limits, Audit und verschlüsselte Secrets vorhanden |

## Neu integrierter Datenfluss

`MQTT TLS → Topic-/JSON-/Raw-Hex-Validierung → datensparsame Metadaten → MariaDB 007 → geschützte Admin-Auswertung`

Gespeichert werden ausschließlich Observerkennung, Region, Topic, Server-Empfangszeit, optional plausible gemeldete Zeit, SHA-256-Paketfingerabdruck, optionale numerische Paket-/Routentypen, plausible RSSI/SNR-Werte und Paketgröße. Nicht gespeichert werden Raw-Hex, entschlüsselte Inhalte, beliebige JSON-Felder, Namen aus der Nutzlast, Schlüssel oder Koordinaten. Die Aufbewahrung ist derzeit auf 30 Tage begrenzt; die Admin-API liefert höchstens 200 aktuelle Einträge.

Die Implementierung ist eine kleine projektspezifische Eigenimplementierung auf Basis des öffentlich dokumentierten MQTT-Topic-/JSON-Verhaltens. Es wurde dafür kein GPL-/AGPL-/unlizenzierter Quellcode kopiert. Die Funktionsideen Mehrbeobachter-Erhalt, getrennte Beobachtungen und datensparsame Read-Modelle wurden mit den genannten Originalprojekten gegengeprüft.

## Noch ausstehende Integrationsarbeit

1. Paketheader und Pfade serverseitig mit einem rechtmäßig nutzbaren, versionsgebundenen MeshCore-Decoder auswerten, ohne Nachrichteninhalte zu speichern.
2. Interne Observer-Zeitreihen, Filter, Node-/Repeater-Aggregate und Mehrbeobachtervergleich vervollständigen.
3. Echte freigegebene Ereignisse über den vorhandenen WebSocket-Hub übertragen; öffentliche Ausgabe bleibt bis zur gesonderten Datenfreigabe aus.
4. Aufbewahrungs- und Löschkonfiguration in der geschützten Admin-GUI ergänzen.
5. Reale Broker-, SMTP-, Hardware- und KeyHelp-Abnahme nach Zugang/Freigabe durchführen.

Diese Liste ist ausdrücklich kein Fertigstellungsnachweis. Sie verhindert, dass die bereits grünen Tests erneut mit vollständiger Funktionsintegration verwechselt werden.
