# Zusätzliche reale Open-Source-Integrationen – 27.10.2026

> Branch `assist/mqtt-observer-policy-20261027`, Draft-PR #6.
> Diese Arbeiten sind **nicht** im veröffentlichten R1-Download enthalten.
> Alle neuen Tests sind als Quelltext vorhanden, aber noch nicht vollständig
> mit Node 24 / Go 1.26.9 / MariaDB / Playwright ausgeführt.

## Zusammenführung und MQTT-Laufzeit – 28.10.2026

Der Stand aus Draft-PR #6 wurde mit der geschützten Adminverwaltung zusammengeführt. Der Backend-Laufzeitadapter verwendet `github.com/eclipse/paho.mqtt.golang` **v1.5.1** (EPL-2.0/EDL-1.0), erzwingt `mqtts://`, TLS-Zertifikatsprüfung, begrenzte Payloads und automatischen Reconnect. Konfiguration und Aktivierung sind ausschließlich nach Admin-Login plus verbrauchbarer Passwort-/E-Mail-Code-Step-up-Freigabe möglich. Benutzername und Passwort liegen AES-256-GCM-verschlüsselt in MariaDB; Browserantworten und Auditlog enthalten sie nicht.

Tatsächlich geprüft: TypeScript/Vite-Produktionsbuild, 236 Vitest-Tests und vollständige Go-/MariaDB-Suite gegen ein isoliertes XAMPP-Schema. Der erste parallele Playwright-Lauf erreichte 56 von 74 Tests; 16 frühe Navigationen liefen auf der Testmaschine in das 30-Sekunden-Limit, zwei alte SSH-only-Erwartungen wurden durch die neue Betreiberentscheidung überholt. Die SSH-only-Erwartung ist korrigiert. Ein serieller Wiederholungslauf zeigte weiterhin zwei kalte Navigationstimeouts, während der Backend-Status-Test anschließend bestand. Das ist keine vollständig grüne Browserabnahme; reale MQTT-Broker-, SMTP-, KeyHelp- und Funkhardwaretests bleiben offen.

## Open-Source-Herkunft und genauer Integrationsgrad

| Ursprungsmodul | Originalquelle und Lizenz | Eingebauter Programmpfad | Tatsächlicher Benutzerbezug |
| --- | --- | --- | --- |
| liteScope HashMatrix | `RikoDEV/litescope@f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9` – `frontend/src/components/HashMatrix.tsx`, MIT, riko.dev | `src/litescopeHashMatrix.ts`, `src/LiteScopeHashMatrixPanel.tsx`, `src/main.tsx` | „Regionen & Routing“, interaktive 1/2/4-Byte-Präfixgruppen, Hop-Test-Auswahl |
| liteScope Stats.bucketize | selbes Upstream-Commit – `frontend/src/utils/stats.ts`, MIT | `src/litescopeStats.ts`, `src/LiteScopeSignalAnalytics.tsx`, `src/main.tsx` | „Paketmonitor“, SNR/RSSI-Verteilung lokaler bzw. importierter Werte |
| liteScope RF-Anzeige | selbes Commit – `frontend/src/pages/Analytics.tsx`, MIT | `src/LiteScopeSignalAnalytics.tsx` und CSS | Auf bestehende Browser-Empfangslogs reduzierte Balkengrafik, ohne die Observer-/MQTT-Backend-Abhängigkeit |
| liteScope Hash-Farben | `RikoDEV/litescope@f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9` – `frontend/src/utils/colors.ts::hashColor`, MIT | `src/litescopeHashColor.ts`, `src/LiteScopeHashMatrixPanel.tsx` | Gleiche Präfixe erhalten stabile Markierungsfarben, ohne daraus Mess- oder Routingbeweise abzuleiten |
| Offizielles MeshCore SDK ADVERT | `meshcore-dev/meshcore.js@26193c059fcd1d0524f1ad5b19fd88287ecc5c61` – `src/advert.js`, MIT, Liam Cottle | `src/meshcoreAdvertPublic.ts`, `src/protocol.ts::packet` | Öffentliche Typ-/Funktionsflags, sichtbar im manuellen Paket-JSON bei ADVERT |
| Offizielles MeshCore SDK MeshCorePath | selbes Upstream-Commit – `src/meshcore_path.js`, MIT | `src/officialMeshCorePath.ts`, `src/protocol.ts::packet` | Pfadkennungen werden für Paketmonitor und Routing zentral durch SDK-adaptierten Parser erzeugt |
| Offizielles MeshCore SDK Konstanten | `meshcore-dev/meshcore.js@26193c059fcd1d0524f1ad5b19fd88287ecc5c61` – `src/constants.js`, MIT, Liam Cottle | `src/officialMeshCoreConstants.ts`, `src/transport.ts`, `src/node.ts`, `src/protocol.ts` | BLE-UUIDs, serielles Framing und ausgewählte Companion-/Trace-Befehle verwenden offizielle statt duplizierter Konstanten |
| Vorherige Übernahmen | liteScope `parseHexSections`, meshcore.js `src/packet.js`, MIT | `src/litescopePacketSections.ts`, `src/meshcorePacketLayout.ts` | Weiterhin in Paket-Details und Parser aktiv |

Der unveränderte originale Lizenztext der Entwickler liegt unter
`third_party/litescope/LICENSE.md` bzw. `third_party/meshcore-js/LICENSE.md`,
mit Copyright- und Anpassungsangaben in den betroffenen Quelldateien und
`THIRD_PARTY_NOTICES.md`. Zusätzliche NPM-Abhängigkeiten oder ein neuer Webdienst
wurden nicht eingeführt.

## Datenschutz und Messwahrheit

- Die Hash-Matrix zeigt nur bereits lokal bekannte Public-Key-Kontakte, keine Live-Netzkarte, keine aktuelle Erreichbarkeit und keine nachgewiesene Funkweiterleitung.
- RSSI und SNR stammen aus dem lokalen Empfangsprotokoll oder einer ausdrücklich importierten, separat gekennzeichneten Aufzeichnung. Empfangs-SNR ist **nicht** Hop-SNR. Ungültige Werte werden nicht in den Klassen dargestellt.
- ADVERT wertet ausschließlich öffentliche Flags aus, **nicht** Public-Key, Signature, Koordinaten, Namen oder Text. Die Signatur wird **nicht verifiziert**; angezeigte Rollen sind unbestätigte Behauptungen aus einem Paketheader.
- `publicPacketMetadata` und `publicEventMetadata` bleiben bewusst auf der bestehenden Export-Whitelist. Die ADVERT-Details werden bei Monitor-JSON/CSV-Export nicht mitgespeichert.
- Keine automatische Verbindung oder Funkübertragung und kein erzwungener Admin-Login für lokale Analysen.
- Raspberry Pi und der laufende Hessen-TestBot bleiben unangetastet.

## Was damit ausdrücklich noch NICHT integriert ist

- Die vollständigen Observer-, MQTT-, Netzwerk-Datenbank- und Mehrbeobachter-Module von CoreScope, liteScope und Beacon. Das aktuelle R1-Frontend hat hierfür keine freigegebene aktive Datenquelle.
- Die vollständig geschützte MQTT-/Observer-Adminverwaltung aus den **16 bisher ungepushten Codex-Dateien** (Migration `006.sql`, API, Verschlüsselung und UI). Diese Dateien wurden vom Betreiber als 272-MB-ZIP bereitgestellt, aber die lokale Dateiausführung war während der Versuche nicht zugänglich; daher kein sicherer Abgleich.
- HopRadar-Originalcode (Open-Source-Lizenz nicht nachgewiesen) und Mesh Health Check (Lizenz fehlt). Nur frei lizenzierter Code darf übernommen werden.
- GPL-/AGPL-Code aus CoreScope oder Beacon, bevor die Lizenzpflichten und die gemeinsame Anwendung vereinbar dokumentiert und eingehalten sind.

## Nachweise und Pflichtprüfungen

Neue Unit-Dateien:
`src/litescopeHashColor.test.ts`,
`src/officialMeshCoreConstants.test.ts`,
`src/litescopeHashMatrix.test.ts`,
`src/litescopeStats.test.ts`,
`src/meshcoreAdvertPublic.test.ts`,
`src/officialMeshCorePath.test.ts`.
Neue Playwright-Dateien:
`tests/litescope-hash-matrix.spec.ts`,
`tests/litescope-rf-analytics.spec.ts`.

Noch auszuführen, **kein behauptetes PASS**:

```bash
npm ci
npm test
npm run build
npm run build -- --mode xampp
npm run test:e2e -- --workers=1
npm audit --audit-level=high
cd backend
go test -count=1 ./...
go vet ./...
go test -race -count=1 ./...
```

Für DB/Admin sind eine isolierte MariaDB-Testdatenbank und die tatsächlichen
Codex-Dateien erforderlich. Danach Sicherheitsnegativtests, echte USB/BLE,
SMTP, XAMPP und KeyHelp separat abnehmen.

Der Draft-PR bleibt offen. `main`, Release-Tags und Produktionssysteme bleiben unverändert.
