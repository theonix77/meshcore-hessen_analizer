# R1: MIT-lizenzierte liteScope-Paketbyteabschnitte

## Herkunft und Lizenz

Quelle: `RikoDEV/litescope@f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9`, Original `frontend/src/components/PacketDetailPanel.tsx` / `parseHexSections`, Copyright (c) 2026 riko.dev, **MIT**. Der unveränderte MIT-Lizenztext liegt unter `third_party/litescope/LICENSE.md`; die Attribution steht zusätzlich in `THIRD_PARTY_NOTICES.md`.

Nicht übernommen wurden der CoreScope-abgeleitete liteScope-Go-Decoder, CoreScope-GPL-Code, Beacon-AGPL-Code oder nicht nachweislich lizenzierter Mesh-Health-Check-Code.

## Tatsächliche Produktintegration

`src/litescopePacketSections.ts` adaptiert die liteScope-Byteabschnittserkennung auf den bereits vorhandenen MeshCore-Hessen-Binärparser. Ausgegeben werden nur Abschnittsname, Offset und Länge für Header, optionale Transportcodes, Pfadheader/-hashes sowie verifizierbare v1-ADVERT-Felder. Rohbytes, verschlüsselte Nachrichteninhalte und private Schlüssel werden nicht in diese Metadaten übernommen.

`src/protocol.ts` bindet die Abschnitte optional in das bestehende `Packet`-Ergebnis ein. `src/MonitorPanel.tsx` zeigt sie als öffentliche Paketstruktur an. `publicPacketMetadata` exportiert `sections` weiterhin nicht, sodass die bestehende datensparsame Export-Allowlist unverändert bleibt.

Die ursprünglichen Integrationscommits sind `30c3d546` (Adapter, Tests, Lizenz/Herkunft), `ab6bdf0e` (Parseranbindung), `6ac2c4ea` (Monitoranzeige) und `70416b5c` (Third-Party-Notice).

## Gegencheck gegen MeshCore

Die offizielle MeshCore-Paketspezifikation bestätigt: 1-Byte-Header, optionale 4-Byte-Transportcodes, 1-Byte-Pfadheader, 1–3 Byte breite Pfadhashes, maximal 64 Pfadbytes und maximal 184 Payloadbytes; der 4-Byte-Pfadhashcode ist reserviert.

Beim Gegencheck am 25.10.2026 wurden zwei konservative Korrekturen nachgezogen. `c210cdac` / `059b62ab` verhindern, dass abgeschnittene ADVERT-Erweiterungen mit gesetztem Name-Flag fälschlich als Name ausgezeichnet werden. `ab4e20f6` / `273ff86e` korrigieren die maximale gültige Gesamtpaketlänge von 253 auf **254 Byte** (1 + 4 + 1 + 64 + 184) und ergänzen dafür einen Grenzwert-Regressionsfall.

## Tests und Grenzen

Für die ursprüngliche Integration wurden isolierte Adapter- und `packet()`-Prüfungen ausgeführt. Nach den beiden Gegenchecks wurde der aktuelle Adapter zusätzlich mit TypeScript 5.8.3 unter `--strict` kompiliert und mit Node.js 22.16.0 gezielt geprüft: ein gültiges 254-Byte-Maximalpaket wird akzeptiert, 255 Byte werden verworfen, die Metadatenvalidierung akzeptiert das gültige 254-Byte-Layout und ein abgeschnittenes ADVERT bleibt opak. **4/4 gezielte Assertions bestanden.**

Das ist kein Ersatz für den nativen Repository-Lauf mit Node 24, TypeScript 5.9.3, Vitest, Vite und Playwright. GitHub Actions startet für die aktuellen Commits weiterhin keine Testschritte; R1 bleibt deshalb nicht freigegeben. Observer/MQTT, Raspberry-Pi-Testbot und Produktivsysteme bleiben unverändert.
