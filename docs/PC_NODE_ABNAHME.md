# PC-Node: Windows-Abnahme

**Ausschließlich der separat am PC angeschlossene Benutzer-Node.** Der Pi-Node gehört dem Hessen-Testbot; dort werden weder Ports noch Dienste verändert.

1. Am PC Chrome oder Edge mit geeigneter Web-Serial-Unterstützung verwenden. Browser-URL `http://localhost/meshcore-analyzer/` oder die korrekt gebaute XAMPP-Unterordner-URL, nicht `http://192.168.x.x/`.
2. Den eigenen PC-Node mit MeshCore-Companion-USB-Firmware verbinden. Den Windows-Geräte-Manager auf den seriellen Anschluss prüfen; nur **andere Anwendungen an genau diesem PC-Port** schließen. Kein Pi-Eingriff.
3. „Mein Node“ → USB verbinden → im Browserdialog den PC-Node auswählen. Bei korrektem Handshake werden Selbstinformationen und Firmware abgefragt. Testablauf laut offizieller Reihenfolge: `APP_START` → `DEVICE_QUERY` → `GET_CONTACTS`.
4. Bei Abbruch Port freigeben und manuell neu verbinden. Exakte Fehlermeldung festhalten: Secure Context, Browserunterstützung, Zugriff verweigert, kein Port, Öffnungsfehler, unvollständige Antwort oder Timeout.
5. Optional BLE testen, sofern Companion-Firmware und Browser dies unterstützen. Erst nach bestätigter Verbindung und echten Kontakten einen Hop-Test starten; „gesendet“ ist noch keine bestätigte Trace-Antwort.

**Für die noch offene Hardwareabnahme erforderlich:** Browser/Version, URL-Schema, PC-Gerät/Firmware, COM-Port und Wortlaut der Fehlermeldung. Keine Schlüssel oder privaten Nachrichten teilen. Simulierte Tests unter `src/node_connection.test.ts` und `src/transport.test.ts` ersetzen den realen Test nicht.

Primärquellen: https://docs.meshcore.io/companion_protocol/ und https://github.com/meshcore-dev/meshcore.js
