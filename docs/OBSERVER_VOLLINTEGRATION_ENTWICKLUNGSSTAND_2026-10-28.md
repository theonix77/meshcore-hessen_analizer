# Tatsächliche End-to-End-Integration des Observer-Analyzers – 28.10.2026

## Status und Konfliktschutz

Entwicklungsbranch: `assist/observer-complete-integration-20261028`, angelegt
auf dem zu diesem Zeitpunkt verifizierten PR-#6-HEAD
`ed516b5277dbebba874ad2aac5505e740d805565`.
**Nicht** in `main` und **nicht** produktiv freigegeben.

Codex hatte parallel acht **noch ausschließlich lokale** Änderungen einschließlich
`backend/migrations/008.sql`, `backend/observer_ingest.go`,
`backend/store.go` und weiterer Dateien begonnen. Sie waren zum
Arbeitsbeginn nicht auf GitHub und dürfen nicht durch diesen Branch
überschrieben werden. Ein Draft-Integrations-PR gegen den bisherigen
PR-#6-Branch erlaubt ein gezieltes, datei- und hunkweises Zusammenführen
nach Codex' Push, ohne Migrationen zu verlieren.

## Ursprünglicher Auftrag und rechtliche Grenzen

Die Gesamtanwendung bleibt React/TypeScript/Vite + Go + MariaDB/MySQL.
Open-Source-Vergleich:
- **liteScope** `RikoDEV/litescope@f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9`, MIT, Copyright riko.dev; dessen vorhandene MIT-Adapter für Hashmatrix, RF-Verteilung und Byteabschnitte bleiben aktiv.
- **meshcore.js** `meshcore-dev/meshcore.js@26193c059fcd1d0524f1ad5b19fd88287ecc5c61`, MIT, Copyright Liam Cottle; bereits integrierte Paket-/Header-, Path- und Transport-Adapter bleiben aktiv.
- **CoreScope** GPL-3.0; **MeshCore Beacon** AGPL-3.0: Architektur- und Datenflussvergleich ohne Übernahme deren Quellcode in das derzeitige MIT-Gesamtprojekt.
- **Mesh Health Check / HopRadar** ohne verifizierte Open-Source-Lizenz: kein Quellcode kopiert.
- **Paho MQTT Go** bleibt die bereits bestehende Open-Source-Abhängigkeit `github.com/eclipse/paho.mqtt.golang` in Version v1.5.1. Deren dokumentiertes `SetAutoAckDisabled(true)` wird zur korrekten QoS-1-Acknowledge-Grenze verwendet.

**Alle neuen `observer_*`-Dateien und React-Auswertungen hier sind eigenständige MIT-Projektimplementierungen** auf Grundlage der freigegebenen `observer_observations`-MariaDB-Metadaten, **keine heimliche GPL/AGPL-Codekopie**.

## Konkrete neue Datenwege im Code

1. **Getrennter geschützter WebSocket:** `backend/observer_stream.go` registriert
   `GET /api/admin/observer/stream` über `backend/main.go`.
   Exakte Origin-Prüfung, bereits vollzogene Passwort/E-Mail-OTP-Adminsession,
   Adminrolle, WebSocket-Verbindungslimit, alle zwei Sekunden ungepuffert
   abgerufene **bereits gespeicherte** Beobachtungen, begrenzte
   48er-Batches, Sendetimeout und Revalidation der Sitzung **ohne** die
   Idle-Zeit künstlich aufzufrischen. Bei Logout, Rollendowngrade,
   Kontodeaktivierung, Session-/DB-Ausfall wird die Verbindung geschlossen.
   Der öffentliche `/ws/status`-Kanal bleibt davon getrennt.
   Der Kanal überträgt weder MQTT-Topic noch Raw-Hex, Nachrichtentext,
   Public-Key, Koordinaten, Passwort oder CA-Schlüssel.
2. **React-Echtzeit:** `src/ObserverLiveStream.tsx` wird ausschließlich im
   geschützten `MQTT & Observer`-Adminbereich über `src/Admin.tsx`
   gemountet. Reale Nachrichten werden dem vorhandenen datensparsamen
   Observer-Tabellenzustand hinzugefügt (maximal 200 Zeilen);
   periodischer REST-Historienabruf bleibt als Abgleich erhalten.
   Bei Close-Code 1008 wird die Adminsession UI-seitig beendet;
   Netzwerkfehler haben begrenzten Wiederverbindungs-Backoff.
3. **Aggregate über echte MariaDB-Beobachtungen:**
   `backend/observer_summary.go` registriert
   `GET /api/admin/observer/summary?hours=1|6|24|168`.
   Der Endpunkt verlangt ausdrücklich die Rolle `admin`; keine
   öffentliche Route, keine Nachrichtentexte.
   Abfragen: Observer/Region/letzter Empfang/Anzahl und durchschnittliche
   RSSI-/SNR-Werte, stündliche aggregierte Empfangszahlen, Packet-/Route-Codes
   und Mehrbeobachter-Gruppen nach identischem vollständigen SHA-256-
   Fingerabdruck **im selben konservativen 30-Sekunden-Fenster**.
   Begrenzungen: 100 Observergruppen, 169 Stundenklassen, 64
   Packet-/Routingcodegruppen, 50 Mehrbeobachter-Gruppen.
   Codes und Kennungen sind Beobachtungsmetadaten,
   **keine** Nachweise für Weiterleitung, Funkreichweite oder Zustellung.
4. **Statistik-React-UI:** `src/ObserverSummary.tsx` und CSS erweitern
   dieselbe Adminseite: Auswahl 1/6/24/168 Stunden, lokale Observer-
   und Regionsfilter, stündliche Aktivitäten, Durchschnitts-RSSI/SNR,
   Packet-/Routegruppen und konservative Fingerabdruckvergleiche.
   Auswertung ausschließlich nach Login/OTP, außerhalb des öffentlichen
   React-Navigationsbereichs.
5. **Audit-Fail-Closed für MQTT-/Observer-Konfiguration:**
   `backend/admin_integrations.go` schreibt
   `integration_config_changed` **in derselben MariaDB-Transaktion**
   wie die Konfiguration und das Verbrauchen des Step-up-Grants.
   Ein Audit-Insert-Fehler führt zu Rollback und 503, statt
   unsichtbar ein bereits committedes Change zu akzeptieren.
   Andere ältere Audit-Aufrufer bleiben gesondert zu prüfen.
6. **Echte MQTT-Quittierungsgrenze:** `backend/integration_runtime.go`
   verwendet Paho-v1.5.1-`SetAutoAckDisabled(true)`.
   Eine QoS-1-Nachricht wird nur nach erfolgreicher datensparsamer
   Speicherung oder bei eindeutig dauerhaft ungültigem Input quittiert.
   Bei transienten MariaDB-Fehlern keine stille Quittierung.
   `backend/observer_ingest_errors.go` unterscheidet zunächst die
   drei im vorhandenen Ingest-Pfad definierten permanenten Reject-Gründe.
   **Vor dem Merge** diesen Klassifikator mit Codex' jüngstem
   `observer_ingest.go` aus Migration 008 abgleichen und bei neuen
   validierenden Reject-Typen entsprechend aktualisieren.
   Eine garantierte Wiederzustellung ist bei QoS 0/ohne Brokerpersistenz
   ausdrücklich nicht nachgewiesen; für QoS 1 ist Brokerzustand relevant.

7. **MQTT-Lifecycle und Fail-Closed:** `backend/integration_runtime.go`
   serialisiert `reload`/Shutdown über ein separates Mutex und
   beendet den vorigen Subscriber **vor** dem Lesen neuer Konfiguration.
   Ein DB-/Schlüsselfehler lässt daher nicht den vorherigen MQTT-Client
   stillschweigend aktiv. Die Initialverbindung verwendet keinen
   unbegrenzten Hintergrund-`ConnectRetry`, während ein nach
   erfolgreicher Verbindung verlorener Link weiterhin Paho-
   `AutoReconnect` nutzen kann. Alte MQTT-Callback-Generationen
   dürfen neue Dienststatuswerte nicht überschreiben. Ein neuer
   Parallel-Restart-Regressionstest ist ergänzt.

## Ergänzung 29.10.2026: Einzelpaket-Empfangsbeweise und Export

- `backend/observer_receipts.go` bietet `GET /api/admin/observer/receipts?id=N`
  ausschließlich für angemeldete Admins. Der ausgewählte Datensatz wird
  über **seinen vollständigen 32-Byte-SHA-256-Fingerabdruck** in der MariaDB
  mit anderen Empfangsbeobachtungen innerhalb von ±30 Sekunden korreliert.
  Ergebnis: tatsächliche Empfangszeiten/Offsets, Observer/Region und
  gegebenenfalls RSSI/SNR; höchstens 250 Beobachtungsdetails, zusätzliche
  Gesamtanzahl zur Begrenzungsanzeige. Das API überträgt **kein** Raw-Hex,
  keine Nachricht, keinen MQTT-Topic, Schlüssel oder Standort.
- `src/ObserverReceiptPanel.tsx` und `src/Admin.tsx` erlauben den
  **manuellen Drilldown aus der bisherigen Empfangshistorie**. Wird nur ein
  Observer gefunden, wird ausdrücklich **kein Weiterleitungsfehler**
  behauptet. Ein Fingerprintvergleich ist auch bei zwei Empfängern
  keine bestätigte Zustellung und keine Route.
- `src/observerCsv.ts` war bereits im Draft-Branch implementiert;
  `src/ObserverSummary.tsx` bindet jetzt einen expliziten Download-Button
  für die **aktuell gefilterte** aggregierte Observer-Ansicht ein.
  CSV-Strings werden vor Spreadsheet-Formeleinschleusung geschützt.
- Neue `backend/observer_receipts_test.go` und erweiterte
  `tests/observer-summary.spec.ts` dokumentieren die vorgesehenen
  Negativ-/Funktionsprüfungen. **Sie wurden in der lokalen Chatumgebung
  noch nicht ausgeführt** und dürfen nicht als PASS gezählt werden.
- Fachliche Gesamtbestandsaufnahme sämtlicher ursprünglicher sechs
  Referenzfamilien: [verbindliche Integrationsmatrix
  29.10.2026](VERBINDLICHE_INTEGRATIONSMATRIX_2026-10-29.md).
  **Keine dieser Familien darf allein wegen ihrer aktuell vorhandenen
  Teiladapter als vollständig erledigt ausgegeben werden.**

## Tests, und was diese Tests tatsächlich abdecken

Neue/erweiterte Dateien:
- `backend/observer_stream_test.go`: anonyme Verweigerung, falsche
  Origin, echte Admin-Session, DB-Ingest → WebSocket-Beobachtung,
  Rollendowngrade → Stream-Ende, keine Raw-/Topic-Daten in Liveframes.
- `backend/observer_summary_test.go`: zulässige Zeitfenster,
  echte SQL-Aggregate auf zwei Observern, Mehrfachfingerabdruck und
  verweigerter anonymer API-Zugriff.
- `backend/integration_runtime_test.go`: gleichzeitig angeforderte\n  Dienst-Reloads und Stop für deaktivierte Konfiguration.\n- `backend/observer_ingest_errors_test.go`: permanent ungültige
  Payloads vs. nicht zu quittierende transiente SQL-Fehler.
- `tests/observer-summary.spec.ts`: synthetischer Admin-Login,\n  geschützte Statistikanzeige, Regions-/Observer-/Zeitraumfilter\n  und sichere Behandlung unvollständiger Backendantworten;\n  keine Verwendung echter Broker- oder Personendaten.\n- `backend/admin_integrations_test.go`: erwartetes
  Audit-Ereignis beim erfolgreichen Konfigurationswechsel.

**Wichtig – reproduzierbare Testgrenze:** Diese Tests sind im Branch
committed; in dieser Chat-Laufzeit schlugen die vollständige lokale
Container-/Shell-/Python-Ausführung wiederholt mit `ClientError` fehl.
Deshalb sind keine neuen Go-/MariaDB-, Vitest-/Playwright-, XAMPP-
oder KeyHelp-Läufe als erfolgreich behauptet. Die gemeldeten 236
Vitest- und 76 Browser-PASS beziehen sich auf den vorherigen
PR-#6-HEAD, nicht auf diesen Branch.

Vor Merge/Freigabe sind zwingend unter der projektseitigen Go-
und Node-Toolchain mindestens folgende Schritte nötig:

```bash
cd backend
go test -count=1 ./...
go test -race -count=1 ./...
go vet ./...
cd ..
npm ci
npm test
npm run build
npm run build -- --mode xampp
npm run test:e2e -- --workers=2
npm audit --audit-level=high
```

Die neuen Go-Tests benötigen wie der bestehende Backend-Testumfang
eine isolierte MariaDB-Testdatenbank mit korrekt gesetzter
Konfiguration. Reale SMTP-, Broker-, Hardware- und produktive
KeyHelp-Abnahme bleibt offen.

## Weitere Gesamtsystem-Integrationen (nicht behaupten, sie seien fertig)

- Codex' Migration 008, Topic-/Observer-Authentizität,
  1/2/3-Byte-Pfadmetadaten und bestehenden Zeitreihenfilter
  zunächst konfliktfrei zusammenführen.
- Admin- und Observer-Berechtigungen, Reconnect/Race, Atomizität
  und alle Auditpfade vollständig testen und soweit nötig härten.
- Hash-/Node-Zuordnung nur, soweit datenschutzkonform und
  aus **belegbaren** Merkmalen möglich; unklare Hashes bleiben
  mehrdeutig. Keine Repeater-Positionen erfinden.
- Eine geschützte beobachtete Netzkarte nur bei freigegebenen,
  echten Positionsdaten; keine automatische Veröffentlichung.
- Aufbewahrungs-/Löschkonfiguration über frische Step-up-
  Freigabe und Audit vollständig integrieren (derzeit 30
  Tage automatische Löschung nur in `store.go`).
- Die 76 Anforderungen im Pflichtenheft gegen den tatsächlich
  vollständig integrierten Code prüfen. Echtgeräte-/Pi-Grenzen
  bleiben von Produktivfreigabe abhängig.
- Erst **nach** Abschluss aller zulässigen Funktionen die
  vollständige Abnahme durchführen und Release erstellen.

**Keine Änderungen an `main`, produktivem KeyHelp, Pi-/Hessen-TestBot,
bestehenden Release-Tags oder produktiven Datenbanken.**