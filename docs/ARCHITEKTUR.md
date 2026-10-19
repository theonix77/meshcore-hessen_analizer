# Architektur und Protokollentscheidungen

## Datenwege

React/TypeScript/Vite stellt die gesamte lokale Anwendung bereit. `transport.ts` kapselt bewusst angeforderte Web-Bluetooth-/Serial-Zugriffe. `protocol.ts` dekodiert ausschließlich benötigte Companion-Daten und Paketmetadaten mit Längenprüfungen. `node.ts` verwaltet die sequenzielle Geräteabfrage, bounded Ereignisliste und Trace-Zustände. Persistenz/Import/Export liegen getrennt in `storage.ts` und `recordings.ts`.

Die Go-API kennt keine Node-Kontakte, Nachrichten, Schlüssel oder Funkbefehle. MariaDB/MySQL ist die primäre Datenbank für Betriebsereignisse, Admin-Konten, Codeprüfungen, Sessions, Ratelimits und Auditereignisse. REST und WebSocket liefern echten Backendstatus. `Store` trennt Backendstatus und Persistenz. Im aktuellen Release ist MariaDB/MySQL verbindlich; SQLite ist keine Hauptdatenbank.

## Sicherheits- und Administrationsschicht

`backend/store.go` nutzt den offiziellen Go-MySQL-Treiber mit parametrierten Abfragen und versioniertem SQL-Schema. `backend/auth.go` verarbeitet Adminanmeldungen mit Argon2id (19 MiB, 2 Durchläufe), E-Mail-Einmalcode über TLS-SMTP, MAC-Schutz des Codes, DB-gestützten Anfragelimits, Sessions und CSRF. Keine produktive Freigabe: Rollenverwaltung, Wiederherstellung und Admin-Backup fehlen derzeit noch.

## SDK-Entscheidung

Die offizielle `@liamcottle/meshcore.js` 1.15.0 wurde anhand ihres Repository-Quellcodes geprüft (MIT). Sie bietet WebBleConnection/WebSerialConnection, aber der BLE-Schreibpfad verschluckt Fehler, der USB-Schließpfad cancelt den wartenden Reader nicht, und die vorhandene Trace-Hilfsfunktion startet ihren Timeout erst nach einer Sendebestätigung. Der Trace-Parser behandelt Pfadbytes als Hopanzahl und unterstützt dadurch Mehrbyte-Trace-Hashes nicht korrekt.

R1 verwendet deshalb einen kleinen eigenen TypeScript-Adapter gegen das offizielle Protokoll, ohne fremden Implementierungscode zu übernehmen. Er verwendet 115200 Baud und das dokumentierte Serial-Framing (`<`, Länge LE16, Frame; Antworten `>`). BLE verwendet Nordic-UART-Service 6e400001…, RX 6e400002…, TX 6e400003… und bestätigte Schreibvorgänge. Fragmentierte Serial-Eingaben und fehlerhafte Längen werden getestet.

Die App fordert keine Schlüssel oder Kanalinhalte an. Initialisierung: DeviceQuery (22, Zielprotokoll 3), AppStart (1), GetContacts (4). Nur lesende Initialisierung. Kontakt-/Firmwarewerte sind Geräteangaben, keine unabhängig bestätigten Eigenschaften.

## Trace

CMD_SEND_TRACE_PATH = 36: Tag LE32, Auth LE32 (0), Flags, Pfadbytes. RESP_SENT = 6 enthält Tag und geschätzten Timeout. PUSH_TRACE_DATA = 0x89 enthält Pfad-Bytelänge, Flags, Tag, Auth, Pfadbytes, SNR je Hash und abschließenden lokalen SNR. SNR ist signed int8 / 4.

Die ausgewählte Route wird als symmetrischer Umlauf gesendet: A,B,C,B,A. Der lokale Companion steht **nicht** im Repeaterpfad: nach vollständigem Pfaddurchlauf empfängt er das abschließende Paket. Das folgt der Behandlung in `Mesh::onRecvPacket`. Ein passender Tag allein genügt nicht: Flags, Auth, Pfad und Frame-Länge müssen passen. Sendebestätigung und Funkantwort bleiben unterschiedliche Zustände. Tags sind zufällige Korrelationswerte, keine kryptografische Authentifizierung; unbekannte Hashkollisionen bleiben möglich.

Sendebetrieb erlaubt maximal 16 Repeater der Hinroute und 178 Pfadbytes. Einbyte-Hashes sind Standard; 2/4/8-Byte-Trace-Hashes sind bei erkennbarer Firmwareversion ab 1.11.0 auswählbar. Die Versionsangabe stammt vom Gerät; reale Firmware-Abnahme bleibt erforderlich. Bekannte Kollisionen blockieren den Test. Analyse unterstützt getrennt davon Paketpfade mit 1/2/3-Byte-Hashes und Trace-Pfade mit 1/2/4/8-Byte-Hashes. Diese Formate dürfen nicht verwechselt werden. Unbekannte oder ältere Firmwareversionen sperren aktives Mehrbyte-Trace-Senden.

Kein Sendewiederholungsautomat; mindestens 15 Sekunden Abstand, ein aktiver Test, maximal 120 Sekunden auf eine Funkantwort warten. Abbruch stoppt das lokale Warten, nicht bereits ausgesendete Pakete.

## Karten und Herkunft

Leaflet zeigt lokale Kontaktkoordinaten und eindeutige Hashzuordnungen. Ohne Position keine Marker. Keine externen Kartenrequests, Standortfreigabe oder Netzabdeckungssimulation. Grüne Linien sind empfangene Trace-Pfade mit lokaler Hashzuordnung; graue gestrichelte Linien sind nur geplant. Import bleibt als Import markiert. Namen und Herkunft werden als Textknoten eingesetzt, nie als HTML.

## Interne spätere Erweiterungen

`backend/internal/future` enthält ausschließlich deaktivierte Observer-/Pi-Interfaces. Beide Konstanten sind false. Keine Listener, MQTT-Verbindungen, Datenaufnahme, Verwaltungsendpunkte oder öffentliche UI. Eine Aktivierung benötigt eine neue Projektfreigabe. Der produktive Pi wurde nicht angesprochen.

## Primärquellen (geprüft am 19.10.2026)

- https://github.com/meshcore-dev/meshcore.js — README, package.json, constants.js, connection.js, WebBLE-/WebSerial-Transport.
- https://docs.meshcore.io/companion_protocol/ — Companion/BLE.
- https://docs.meshcore.io/packet_format/ — Paketheader, Transportcodes und Pfadkodierung.
- https://github.com/meshcore-dev/meshcore_py/blob/main/src/meshcore/commands/messaging.py — send_trace und Trace-Flags.
- https://github.com/meshcore-dev/MeshCore/blob/main/examples/companion_radio/MyMesh.cpp — CMD_SEND_TRACE_PATH, onTraceRecv, Kontakt-/SelfInfo-Antworten.
- https://github.com/meshcore-dev/MeshCore/blob/main/src/Mesh.cpp — Umlauf/Weiterleitung von Trace-Paketen.

Die Quellen werden nicht als Nachweis einer tatsächlich angeschlossenen Firmware missverstanden. Reale Hardwareabnahme bleibt erforderlich.
