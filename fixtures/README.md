# Synthetische Protokoll-Fixtures

`receive-log.json` enthält erfundene, ausdrücklich als Testdaten vorgesehene Companion-RX_LOG-Frames (0x88). Keine echten Personen, Standorte, Nachrichten oder Schlüssel.

Die zwei Frames prüfen negative/positive SNR, RSSI, Flood und Transport-Flood mit Zwei-Byte-Hashes. Import im Paketmonitor ist lokal und als Import markiert. Importierte Trace-Antworten können keinen aktiven Funktest bestätigen.

Weitere Byte-Fixtures entstehen in `src/protocol.test.ts`; ihre Herkunft ist die dokumentierte Companion-Struktur. Sie sind kein Ersatz für Geräteabnahmen.
