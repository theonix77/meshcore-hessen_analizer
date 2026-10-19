# REST-API und Statusstream

R1 verarbeitet serverseitig ausschließlich Betriebsmetadaten. Keine Registrierung, kein Upload lokaler Funkdaten und keine Fernsteuerung. API ist optional; das Frontend arbeitet ohne Backend.

| Methode / Pfad | Antwort |
|---|---|
| GET `/api/health` | `{"status":"ok"}` bei erreichbarer Datenbank; sonst 503 |
| GET `/api/status` | `status`, `source: "backend"`, UTC-`time`, `uptime_seconds`, `recorded_starts` |
| WebSocket `/ws/status` | Sofort und alle 15 Sekunden dieselben echten Betriebswerte |

Exakte Origin über `-origin` konfigurieren. Fremde Origin wird mit 403 abgelehnt. WebSocket benötigt eine passende Origin, maximal 32 gleichzeitige Verbindungen. Prozessweites HTTP-Limit: 600 Anfragen pro Minute (429, Retry-After 60). Es werden keine ungesicherten Forwarded-For-Header als Identitätsnachweis ausgewertet. Unbekannte Routen liefern 404, unzulässige Methoden 405. Keine schreibenden öffentlichen Endpunkte.

Alle Antworten sind `no-store`. UTC-Zeitangaben sind RFC3339. WebSocket liefert ausschließlich Dienststatus, keine Radio-Ereignisse. Clients müssen Abbruch und Fehler anzeigen und dürfen keine erfolgreichen Funkmessungen daraus ableiten.

Start: `analyzer -listen 127.0.0.1:8081 -db /privat/analyzer.db -origin https://analyzer.example.invalid`. Nicht-Loopback-Adressen werden zurückgewiesen.
