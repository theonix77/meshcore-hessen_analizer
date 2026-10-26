# NODE-03 / NODE-05 – Geräteinformationen und Trace-Fähigkeiten

**Code:** `src/deviceInfo.ts`, `src/node.ts`, `src/main.tsx`. **Tests:** `src/deviceInfo.test.ts`, `src/node_connection.test.ts`. Stand: 20.10.2026 – **CI-Abnahme noch offen**.

## Nachgewiesene Companion-Felder

Die offizielle `PACKET_DEVICE_INFO`-Antwort `0x0D` enthält in Byte 1 die Versionsnummer des **DeviceInfo-Antwortformats**, nicht den semantischen Firmware-Versionsstring. Formatversion 3+ enthält (bei 80 Byte Mindestlänge) Kontakt-/Kanalgrenzen und Zeichenketten für Firmware-Build (Byte 8–19), Modell (20–59), Firmwareversion (60–79). Format 9+ kann Client-Repeat in Byte 80 melden, Format 10+ Path-Hash-Modus in Byte 81.

Das Feld BLE-PIN (Byte 4–7) wird absichtlich **weder an die GUI weitergegeben noch protokolliert**. Fehlende/abgeschnittene Antwortfelder führen zum Verbindungsfehler statt zu erfundenen Angaben. Der bisher `protocol` bzw. `protocolVersion` genannte numerische Legacy-Wert entspricht dem **DeviceInfo-Format** und beweist **keine** ausgehandelte globale Protokollversion; bestehende historische JSON-Felder bleiben aus Kompatibilitätsgründen unverändert. Die GUI benennt den Wert korrekt.

`PACKET_SELF_INFO` liefert öffentliche Gerätekennung, vom Gerät gemeldete Funkfrequenz/Bandbreite/SF/CR und Gerätename. Nullwerte für Frequenz/Funkparameter erscheinen in der Oberfläche als „Nicht geliefert“. Es werden keine Regionseinstellungen aus dem Standort abgeleitet.

## NODE-05 – konservative Funktionsfreigabe

- 1-Byte-Trace: nur wenn mindestens ein vollständiges DeviceInfo-Format 3 vorliegt **und** ein gültiger Firmware-Versionsstring bekannt ist.
- 2-/4-/8-Byte **Trace-Anfragen**: nur mit gemeldeter Firmware **ab v1.11.0** und bekanntem vollständigem DeviceInfo-Format 3+. Das ist die lokale Companion-Fähigkeit, nicht die Fähigkeit fremder Repeater.
- Unbekannte oder syntaktisch nicht verifizierbare Firmwareversion: **alle** Trace-Sendeaktionen gesperrt. Die Geräteanzeige erklärt warum.
- Der in DeviceInfo v10+ gemeldete Nachrichten-`pathHashMode` ist **nicht** die Trace-Hashbreite. Nachrichten-/Advert-Pfadhashes 1/2/3 Byte ab Firmware 1.14+ sind gesondert und werden nicht in Trace-Funktionen umgedeutet.
- Lokale Kontakte oder Advert-Hashes beweisen keine Firmwareversion entfernter Repeater; ein gesendeter Trace ist kein Funkzustellungsnachweis.

Offizielle Primärquellen (jeweils inhaltlich geprüft):
- https://docs.meshcore.io/companion_protocol/
- https://github.com/meshcore-dev/MeshCore/blob/main/docs/faq.md
- https://github.com/meshcore-dev/MeshCore/blob/main/src/Mesh.cpp

**Noch offen:** CI-Runs, echter Geräte-Handshake, Legacy-Firmware und Mehrbyte-Teststrecke. Es gibt keine automatische Funkfernsteuerung und keine Pi-/Observer-Integration.
