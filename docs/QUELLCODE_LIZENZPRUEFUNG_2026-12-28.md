# Quellcode- und Lizenzprüfung – 28.12.2026

Status: statische Teilprüfung, keine Laufzeitabnahme und keine Importfreigabe für ungeprüfte Dateien. Betreiberentscheidung vom 28.12.2026 gilt: alle Module implementieren, bisher deaktivierte Module OFF, Aktivierung ausschließlich im authentifizierten Admin-Panel.

## Geprüfte Repository-Stände
Die folgenden SHAs wurden über GitHub Git Trees abgerufen; Lizenzdateien und README wurden separat gelesen. Vor Import Dateien nochmals am festen Commit prüfen.
| Repository | Stand | Lizenzdatei / Blob |
|---|---|---|
| Kpa-clawbot/CoreScope | e4add9b8cfd915a3dd17ce4b374d34127f777cfc | GPL-3.0 LICENSE f288702d2fa16d3cdf0035b15a9fcbc552cd88e7 |
| RikoDEV/litescope | 51fc6526abe2db08e40276a6691839db81b282a5 | MIT LICENSE.md 96d6d804ceffa669ba2f7d6b6b415fd65c993ab9 |
| MeshCore-Beacon/beacon-server | d4d5d3b327f399ef2fc76b318d249c697ea8168f | AGPL-3.0 LICENSE 8f168df40d2d603c0554531fa2448d9dbfd11764 |
| MeshCore-Beacon/beacon-web | 3e36c23543b1aec4fa586fdbe6c77f0cca0feaba | AGPL-3.0 LICENSE 8f168df40d2d603c0554531fa2448d9dbfd11764 |
| yellowcooln/meshcore-health-check | 1d5beaa43547ba28c9bf868647ae464a599231f7 | GPL-3.0-only LICENSE f288702d2fa16d3cdf0035b15a9fcbc552cd88e7 |
| meshcore-dev/meshcore.js | af77cb02e7e089ec0ac9258a069a8fa2457b2255 | MIT LICENSE ffc5f15f2148ccd1154015fe937dc627e4456b4c |
| meshcore-dev/meshcore_py | feb3f28582d6a029cc1a42785fca0ca4e6e6fd3d | MIT LICENSE e9de1dd0b15250b6f1ae216d764374f1b6aa8309 |
| theonix77/meshcore-hessen_analizer | afe11194533019a2fdf31576a4a7b08a6bf787b1 | MIT LICENSE 94092aa9a8664016d2065396b7adfccfb5beca27 |

## Konkrete Lizenzbefunde
- liteScope backend/internal/decoder/decoder.go (Blob e3290d2b417ab6bb9f58950100820a0416a879c4) nennt ausdrücklich Portierung aus CoreScope. Nicht importieren, bis historische Herkunftslizenz oder gesonderte Freigabe nachgewiesen ist. Andere Dateien einzeln prüfen.
- Mesh Health Check wechselte mit [Commit cf471954](https://github.com/yellowcooln/meshcore-health-check/commit/cf471954d8e315a2a7069210ba719dbc2ecb7319) am 10.11.2026 auf GPL-3.0-only. Der unmittelbare Vorgänger [87c7bc5c](https://github.com/yellowcooln/meshcore-health-check/tree/87c7bc5cb0d1f8a1df64d47ff27dd9f187fd4598) ist Version 1.4.2, LICENSE und package.json bestätigen MIT. README der aktuellen Version bestätigt Fortgeltung der MIT-Lizenz für frühere Veröffentlichungen, nicht für neue GPL-Änderungen. Historischer server.js Blob 323d3ea872863e7e2b90bc8f836a68e9c9c3fa7d enthält createCode, linkSessionHash, isSameActiveMessageAlias, serializeSessionRecord und Observer-Funktionen. Historischer lib/mesh-health-core.js Blob e74a9058c409123846541036d00fcf30e728dc62 enthält Pfad-/Hash-Helfer. Bevorzugte Kandidaten für gezielte MIT-Portierung nach Prüfung von Drittcode und Abhängigkeiten.
- CoreScope GPL und Beacon AGPL nicht als MIT-Code übernehmen. Copyleft-konforme Integration erfordert dokumentierte Lizenzentscheidung; keine eigenmächtige Relizenzierung. Unabhängige MIT-Arbeit fortsetzen.
- HopRadar: Quellcode/Lizenz und vollständiger aktueller Funktionsumfang noch nicht verifiziert; keine Kopie.
- Vorhandene MIT-Adaptionen im Analyzer: src/litescopePacketSections.ts und src/meshcorePacketLayout.ts, mit Herkunft und Lizenzkopien laut THIRD_PARTY_NOTICES.md. Vollständiges SDK nicht eingebunden.

## Statische Delta-Matrix
| Funktion | Quelle | Bestand / Entscheidung |
|---|---|---|
| MQTT | liteScope backend/cmd/ingestor/main.go; CoreScope mqtt_watchdog.go, ingest_buffer.go | Analyzer backend/go.mod ohne MQTT-Client, future/interfaces.go nur Konstanten. MIT-Ingest-Teile prüfen, MariaDB-Port und Admin-Lifecycle erforderlich. CoreScope Pilotvergleich offen. |
| Decoder | CoreScope cmd/ingestor/decoder.go; liteScope decoder.go; meshcore.js src/packet.js | Analyzer öffentliche Header/Pfadmetadaten vorhanden. Offizielle MIT-Referenz bevorzugen; CoreScope-Port nicht ungeprüft kopieren. |
| Observer-Ansicht | liteScope frontend/src/pages/Observers.tsx; Beacon ObserverComparison.tsx | liteScope-Quelltext abgerufen, MUI/API-Abhängigkeiten; gezielte Integration prüfen, keine zweite Web-App. |
| Paketpfade | liteScope PacketTrace.tsx; Beacon PacketPathMap.tsx | Lokale traceComparison.ts und routeAnalysis.ts vorhanden; zentrale Beobachtungsperspektiven ergänzen. |
| Empfangstests | Health Check 1.4.2 server.js | MIT-Historienstand als Kandidat, Testcode/Zuordnung/Session/Observer-Auswahl portieren; keine automatische Funkübertragung. |
| Zentrale Speicherung | liteScope SQLite; CoreScope SQLite; Beacon PostgreSQL | MariaDB/MySQL erhalten; SQL und Migrationen gezielt anpassen. |
| Pi | meshcore_py | Adapter getrennt, kein Zugriff auf Produktiv-Pi. |
| Lokaler Hop-Test | HopRadar, meshcore.js, meshcore_py | Vorhandene lokale Funktionen erhalten; vollständiger Funktions- und Protokollabgleich offen. |
| Modulsteuerung | eigener Admin-Bestand | future/interfaces.go enthält ObserverEnabled, MQTTEnabled, PiGatewayEnabled konstant false; echte Admin-Steuerung fehlt. OFF beibehalten, erst isoliert testen. |

## Offene Prüfungen
Vollständiger CoreScope/liteScope-Pilot mit identischen Fixtures, Build und Benchmark; alle Anforderungs-IDs und Quellfunktionen abgleichen; historische CoreScope-Decoderlizenz prüfen; transitive Lizenzen und Assets prüfen; Beacon-Quelltexte im Detail prüfen; HopRadar-Oberfläche prüfen; offizielle SDK-Versionen und Trace-Formate testen; vollständige Integration und Sicherheitsabnahme. Keine Tests ausgeführt, keine Fremdcodeimporte, keine Aktivierung und keine produktiven Änderungen in diesem Prüfschritt.

## Nachprüfung: historische CoreScope-MIT-Basis
GitHub-Lizenzhistorie: 592061ec7e1ccb33d660ef0cadfd691ec5a304cf (05.04.2026 06:32:28 UTC, MIT, LICENSE-Blob e9cddf14dc9a39ed5e3ecb96460f4ef4dafbe3e3), b5b6faf90a878fd903e412480d95cd9c5cf4e6f5 (06:35:38, Apache-2.0), be9257cd26478b4631458d1daa577b53850dfa15 (06:36:03, GPL-3.0). Alle drei historischen Lizenzdateien und Decoder abgerufen. cmd/ingestor/decoder.go ist in allen drei Ständen identisch (Blob 99b80619d96efd387d7ebf0eede7073d524db741, 740 Zeilen). Historischer MIT-Stand enthält außerdem cmd/ingestor/decoder_test.go, cmd/server/decoder.go und cmd/server/decoder_test.go. Damit ist der historische CoreScope-Decoder ein konkreter Wiederverwendungskandidat, vorbehaltlich Drittcodeprüfung und aktueller Protokolltests.

Der erste liteScope-Decoder (84d7b4431a2a52aec8040e54510400f05a7d4c34, 31.05.2026) nennt bereits CoreScope als Quelle, entstand nach dessen GPL-Wechsel und enthält zusätzliche Funktionen (u.a. isValidPathLen, decodeMultipart, decodeControl). Die genaue CoreScope-Quellrevision bleibt unbekannt; keine pauschale MIT-Freigabe dieses Ports. Historischen CoreScope-MIT-Decoder direkt als Pilot prüfen, nicht den unklaren Port. Historische und aktuelle Decoder anhand identischer Fixtures vergleichen: Header, Transport, Pfadlänge/Hashbreite, ADVERT, ACK, TRACE, GRP_TXT einschließlich MAC-Validierung, fehlerhafte/trunkierte Pakete, MULTIPART/CONTROL und unbekannte Typen. Fehlende moderne Funktionen mit offiziellen MIT-Protokollreferenzen abgleichen. Keine historischen Decoder ungeprüft produktiv verwenden. Praktische Tests noch nicht ausgeführt; keine Lizenzänderung oder Modulaktivierung.

## Zusätzliche Funktionsreferenz
https://analyzer.hessenmesh.de/#map?map=live — Betreiberreferenz für Funktionsumfang und Bedienung. Tatsächliche Funktionen durch Live-Inspektion erfassen und gegen Pflichtenheft abgleichen; keine Lizenz oder Quellcodefreigabe unterstellen. Live-Inspektion noch offen.


## Umsetzung und tatsächlicher Prüfnachweis am 31.12.2026

Historische MIT-CoreScope-Vektoren aus `cmd/ingestor/decoder_test.go`, Commit `592061ec7e1ccb33d660ef0cadfd691ec5a304cf`, in `fixtures/corescope-public-original.json`; Go-/TypeScript-Decoder tatsächlich geprüft. Keine Kopie des unklar lizenzierten liteScope-Go-Ports und keine GPL-/AGPL-Quellübernahme. MIT-Python-Referenz `105f407b85b19709ffff8616d3bf1e83b79c0b9a` im isolierten CI-SDK-Test; ergänzende MIT-LPP-Typbeschreibung und Referenzwerte aus `smlng/pycayennelpp@28f2ba4fba602527d3369c9cfbce16b783916933`, Original-Lizenztext im Projekt. Siehe [THIRD_PARTY_NOTICES](../THIRD_PARTY_NOTICES.md) und [Gateway](../gateway/README.md). Die neue technische Prüfung ist erfolgreich; vollständiger Originalparser-/Funktionsvergleich und alle externen Abnahmen bleiben offen. [R1-Verifikation 52950846220](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52950846220), Quellcommit `03373a72f3fab774b479a6b576cddd3080ff8683`: 447/447 Unit-Tests (101 Dateien), 211/211 ausgeführte Playwright-Tests (drei bewusst ausgelassene doppelte Mobil-Projektläufe der gezielt auf 320/390/700 px gesetzten Desktop-Viewport-Tests), 4/4 Compose-TLS- und 4/4 isolierte offizielle Python-SDK-Tests erfolgreich. TypeScript/Vite, XAMPP-Build, Go-Race, Vet, govulncheck, npm-Audit (0 Schwachstellen) und echter MariaDB-Backup/Restore (19 Tabellen, Schema 25) erfolgreich.
