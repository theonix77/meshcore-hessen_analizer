# Open-Source-Referenzen und Wiederverwendung – Stand 25.10.2026

Dieser Vergleich dient der technischen und lizenzrechtlichen Auswahl wiederverwendbarer Bausteine. Er ersetzt keine Integration: Die erste reale Wiederverwendung ist bereits im Produktcode umgesetzt und unter [OPEN_SOURCE_LITESCOPE_PACKET_LAYOUT_R1.md](OPEN_SOURCE_LITESCOPE_PACKET_LAYOUT_R1.md) dokumentiert.

**Ergänzung 27.10.2026:** Die MIT-lizenzierte liteScope-`HashMatrix` ist jetzt zusätzlich als echte interaktive Komponente in die Routingseite integriert: [Implementierungs-/Lizenznachweis](OPEN_SOURCE_LITESCOPE_HASH_MATRIX_R1.md). Die Änderung ist ein **ungetesteter Entwicklungsstand**, kein Bestandteil der unveränderten veröffentlichten R1-Pakete.

## Verbindlich geprüfte Quellstände

- **CoreScope**: `Kpa-clawbot/CoreScope@cb38ac356cce6bf4b70317d5481a526ecd0ea401`. `LICENSE` ist GPL-3.0. Der Decoder in `cmd/ingestor/decoder.go` sowie Routing-/Health-Auswertungen in `cmd/server/routes.go` und `cmd/server/direct_heard.go` sind deshalb nicht in den R1-Code kopiert worden. Eine Übernahme würde eine vorherige verbindliche Lizenzentscheidung für das Gesamtprojekt erfordern.
- **liteScope**: `RikoDEV/litescope@f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9`. `LICENSE.md` ist MIT. Die Frontendfunktion `frontend/src/components/PacketDetailPanel.tsx::parseHexSections` ist als abgegrenzter R1-Baustein adaptiert worden. Zusätzlich wurde `frontend/src/components/HashMatrix.tsx` (256-Bytegruppen, Präfixkollisionen und Details) als React-/CSS-Komponente für die lokalen Companion-Kontakte übernommen und mit dem bestehenden manuellen Hop-Test verbunden. Der weitere MIT-lizenzierte Baustein `frontend/src/utils/stats.ts::bucketize` und eine reduzierte RF-Ansicht aus `frontend/src/pages/Analytics.tsx` sind jetzt im Paketmonitor mit echten lokal vorhandenen, separat nach Herkunft gefilterten SNR-/RSSI-Daten integriert. Der Go-Decoder `backend/internal/decoder/decoder.go` trägt einen CoreScope-Portierungsvermerk und wurde trotz Repository-MIT-Lizenz wegen der ungeklärten Herkunft nicht übernommen. Weitere liteScope-Funktionen wie PacketTrace, RF-/Node-Analytics, Observeransicht und Live-Map hängen an der serverseitigen MQTT-/SQLite-Beobachtungsschicht und werden in R1 nicht aktiviert.
- **MeshCore Beacon**: `MeshCore-Beacon/beacon-server@826fa942e6391e75bc697a04d2ae28f719f01df6`. `LICENSE` ist AGPL-3.0. MQTT-Ingest, Observerpersistenz, REST/WebSocket und Mehrbeobachter-Auswertung passen funktional zur späteren zentralen Ausbaustufe, werden für R1 aber weder kopiert noch aktiviert.
- **Mesh Health Check**: `yellowcooln/meshcore-health-check@38a95584f2b7c81832a492e3f040476cf4254187`. Im geprüften Commit existiert weder `LICENSE` noch `LICENSE.md`; `package.json` ist `private: true`. Der Code enthält interessante Pfad-, RSSI-/SNR-, Repeater-, Scope- und Mehrbeobachterlogik, ist aber ohne nachgewiesene Lizenz nicht kopierbar und außerdem MQTT-/Observer-basiert. Er bleibt eine funktionale Referenz.
- **HopRadar** bleibt ausschließlich Funktionsreferenz. Ohne nachgewiesen kompatible Open-Source-Lizenz wird daraus kein Code übernommen.

## Weitere Integration der offiziellen MIT-Bibliothek meshcore.js (27.10.2026)

Zusätzlich zum zuvor adaptierten `src/packet.js` sind die konkret lizenzprüften `src/advert.js` (öffentliche Flags, keine Rohdaten/Koordinaten), `src/meshcore_path.js` (Pfad-Hashes für Routing und Paketmonitor) und `src/constants.js` (BLE-/USB-/Companion-Codekonstanten) aus `meshcore-dev/meshcore.js@26193c059fcd1d0524f1ad5b19fd88287ecc5c61` als direkt verwendete Module adaptiert. Eingebundene Stellen: `src/protocol.ts`, `src/transport.ts`, `src/node.ts`. Die vollständige SDK-Eventlaufzeit wurde **nicht** ungeprüft ausgetauscht, da sonst bestehende serielle Sicherheits- und Disconnect-Behandlung verloren ginge. Einzelheiten: [Lizenz-/Integrationstabelle](OPEN_SOURCE_WEITERE_INTEGRATIONEN_2026-10-27.md).

**Status:** Alle neuen Module stehen im Draft-Branch ohne vollständigen Build/Hardwareabnahme, `main` und bestehende Releases unverändert.

## R1-Entscheidung

Für die lokale R1-Anwendung sind der liteScope-Paketdetailbaustein **und** die angepasste liteScope-Hash-Matrix rechtlich und technisch geeignete, MIT-lizenzierte Module. Die Matrix benötigt keine MQTT-/Observer-Datenquelle und ist an die vorhandene lokale Kontaktliste und Hop-Test-Routenauswahl angebunden. Die vorhandenen Schnittstellen in `src/protocol.ts` bleiben erhalten; ergänzt wird nur die optionale öffentliche Abschnittsmetadatenstruktur für den Paketmonitor.

Die weitergehenden Observer-/Mehrbeobachterfunktionen aus liteScope, Beacon und Mesh Health Check werden nicht als neue Eigenimplementierung nachgebaut. Sie bleiben für die gesondert freizugebende zentrale Observer-/MQTT-Ausbaustufe vorgemerkt.

## Bereits vorhandener Analyzer

Der MeshCore-Hessen-Analyzer besitzt weiterhin lokale Geräteinformation, Kontakte, Paketparser, Route-/Hashanalyse, Trace/Antwortkorrelation, SNR-/RSSI-Ereignisse, Historie, Filter, Karte sowie CSV/JSON-Export. Die Open-Source-Prüfung ersetzt diese funktionsfähigen Teile nicht durch schlechtere Fremd- oder Eigenimplementierungen. Externe Stationen, Reichweiten oder Funkweiterleitungen dürfen nicht aus Hashlisten erfunden werden; geplante Kartenpfade sind keine bestätigten Funkverbindungen.
