### Gegenprüfung: Kanaltext-Sendeantwort 0x00 vs. 0x06 (keine unbelegte Änderung)

Die offizielle Companion-Webdokumentation nennt bei `SEND_CHANNEL_MESSAGE` `PACKET_MSG_SENT (0x06)`. Der ältere Companion-Radio-Protokolleintrag unterscheidet dagegen ausdrücklich Kanaltext (Erfolg `RESP_CODE_OK / 0x00`) von Direktnachrichten (`RESP_CODE_SENT / 0x06`). [GitHub-Issue #3221](https://github.com/meshcore-dev/MeshCore/issues/3221) dokumentiert diese Abweichung einschließlich Firmware-Code `writeOKFrame()` für Kanaltext. Der Analyzer wartet in `src/node.ts` beim ausdrücklich bestätigten Kanaltextversand bereits auf `0x00`; dies wurde **nicht** aufgrund der widersprechenden Dokumentationszeile geändert. Mit künftiger Firmware-/Geräteabnahme konkret erneut prüfen; kein angenommener Erfolgswert und keine automatische Mehrfachsendung.

Quellen: [Companion Protocol](https://docs.meshcore.io/companion_protocol/), [Companion Radio Protocol](https://github.com/meshcore-dev/MeshCore/wiki/Companion-Radio-Protocol), [Issue #3221](https://github.com/meshcore-dev/MeshCore/issues/3221).


## 30.10.2026 – Offizieller Companion-Empfang 0x1B bis Filter, JSON, CSV und Reimport integriert

**Neue tatsächliche Funktionsintegration:** Die offizielle MeshCore-Companion-Schnittstelle kennt `RESP_CODE_CHANNEL_DATA_RECV = 0x1B` für empfangene Kanal-Datagramme. Bisher enthielt der lokale Analyzer zwar die bekannten RX-Log-, TRACE-, ACK- und Statusereignisse, aber keinen eigenen 0x1B-Decoder und keine zugehörige datensparsame Darstellung. Neu integriert sind `src/localChannelDatagram.ts`, der Response-Code in `src/officialMeshCoreConstants.ts`, die echte Browser-Node-Ereignisverarbeitung in `src/node.ts`, der Monitor `src/MonitorPanel.tsx`, `src/monitorFilters.ts`, JSON/CSV in `src/privacy.ts`/`src/monitorExport.ts` und die streng validierte Metadaten-Wiedereinfuhr in `src/recordings.ts`. Der Pfad funktioniert sowohl bei tatsächlich vom Companion gelieferten BLE- als auch USB-Rahmen, ohne Serverregistrierung oder Funkübertragung.

**Protokollgrenze:** Der 0x1B-Rahmen enthält einen signierten SNR-Bytewert in 1/4 dB, Kanalindex, kodiertes Empfangspfadfeld, `data_type` als little-endian uint16 sowie die Datenlänge. Empfangs-`path_len=0xff` bedeutet **direkt**, nicht Flood wie auf der Senderichtung. Ein Flood-Rahmen liefert nur die **kodierte Pfadbeschreibung**, niemals tatsächliche Hashbytes; der Analyzer darf daraus keine bestätigte Hopfolge bilden. Bytes ab Offset 9 (vertrauliche/undokumentierte Kanalnutzdaten) werden nicht gespeichert oder exportiert; RSSI und Senderkennung sind in diesem Responseformat nicht vorhanden und werden nicht erfunden. Maximale Datengrenze und kodierte Pfadlänge werden streng geprüft.

**Regressionen als Code ergänzt:** Parser mit Direkt/Flood/Pfadfehlern, Vorzeichen-SNR, Datenlänge und Reserved Bytes; NodeClient-Empfang samt falschem Rahmen; sichere JSON/CSV/Import-Whitelist auch gegen zusätzliche private Felder; Filter nach echtem Datagrammtyp. **Nicht als erfolgreich ausgeführt behauptet:** kompletter Vitest-/TypeScript-/Playwright-Durchlauf und echte Hardwareabnahme. Keine Änderung an `main`, Pi, TestBot oder Produktivsystem.

Offizielle Primärquelle: [MeshCore Companion Protocol – Receive Channel Data Datagram](https://docs.meshcore.io/companion_protocol/#receive-channel-data-datagram), außerdem [MeshCore-Paketlayout](https://github.com/meshcore-dev/MeshCore/blob/main/docs/packet_format.md).

## 30.10.2026 – Unabhängige MQTT-/Observer-Schalter ohne unbeabsichtigten Mitschnitt

**Zusätzliche Schutzkorrektur:** Die verbindliche Betreiberfreigabe erlaubt die ausdrücklich aktive **MQTT-Transportverbindung ohne aktivierten Observer**. Zuvor wurde auch in dieser Konstellation automatisch ein Observer-Paketabonnement eingerichtet und Funkempfangsmetadaten wurden in MariaDB geschrieben. `backend/integration_runtime.go` trennt diese Fälle jetzt: Mit `mqtt_enabled=true`, aber `observer_enabled=false`, darf der TLS-MQTT-Transport verbinden, es wird jedoch **kein** `SUBSCRIBE` auf Funkpaket-Topics ausgeführt und kein Observer-Mitschnitt gestartet. Der nur administrative Status lautet `mqtt_verbunden_observer_aus`; MHC-Tests bleiben ohne Observer-Abonnement technisch blockiert.

Ein neuer TLS-Mockbroker-Test kontrolliert die tatsächlich gesendeten MQTT-Pakete: Auf erfolgreiches CONNECT darf bei ausgeschaltetem Observer kein SUBSCRIBE folgen. **Noch kein bestätigter nativer Testlauf**, keine produktive Änderung.

## 30.10.2026 – MHC-Receipt-SQL gegen verspätete Schreibvorgänge abgesichert

**Zusätzlicher Endzustands-Guard:** `backend/observer_ingest.go` erlaubt die transaktionale MHC-Belegzuordnung nur noch bei einer zum Datenbankzeitpunkt wirklich laufenden Sitzung **ohne** `stopped_at`, `interrupted_at` und `completed_at`. Ein zuvor vom Matcher akzeptierter MHC-Frame darf bei einer verzögerten oder konkurrierenden SQL-Transaktion keine Quittung für eine bereits unterbrochene Sitzung erzeugen. Die Funk-Metadatenzeile wird weiterhin gespeichert; lediglich der unberechtigte MHC-Sitzungsbeleg wird unterdrückt. Ein neuer Go-/MariaDB-Fall reproduziert eine bereits gesetzte Unterbrechungsmarkierung bei weiterhin zukünftigem `ends_at`.

Diese Absicherung ist im Entwicklungsbranch eingecheckt; ein tatsächlich ausgeführter MariaDB-Regressionslauf bleibt Voraussetzung für Freigabe.

## 30.10.2026 – MHC-Unterbrechung bei fehlgeschlagener Datenbankpersistenz

**Zusätzliche Korrektur:** Bricht die Speicherung einer validierten Observer-MQTT-Zustellung durch einen temporären Datenbankfehler ab, muss ein aktiver MHC-Messzeitraum unterbrochen werden. Der Empfang kann sonst tatsächlich stattgefunden haben, ohne als Beobachterbeleg in MariaDB vorzuliegen; eine spätere leere Ergebnisliste wäre kein belastbarer negativer Empfangsbefund. `backend/integration_runtime.go` stößt deshalb in diesem Fall den vorhandenen generationsgebundenen Unterbrechungspfad an. Die QoS-1-Zustellung wird bei temporärem DB-Fehler weiterhin **nicht quittiert**; erst dauerhafte Speicherung oder ein dauerhaft ungültiger Payload erlaubt die Quittierung. Regression für erfolgreiche Verarbeitung, dauerhaft ungültigen JSON-Inhalt sowie temporären SQL-/Deadline-Fehler ergänzt.

Auch hier gilt: Die neue Regression wurde eingecheckt, aber ein vollständiger nativer Go-/MariaDB- und realer MQTT-Durchlauf ist noch offen.

## 30.10.2026 – MHC-Gesamtempfang: alle Broker und QoS-1-SUBACK müssen bestätigt sein

**Neu in PR #7 implementiert:** Eine MHC-Testsitzung lässt sich nicht mehr schon bei einem einzigen verbundenen MQTT-Broker starten. Der Runtime-Manager hält pro konfiguriertem Broker und pro Verbindungsgeneration ein separates Bestätigungsflag; das Flag wird erst nach einem SUBACK mit tatsächlich gewährtem **QoS 1** gesetzt. Fehlgeschlagene/noch ausstehende Abonnements, ein Brokerverbindungsverlust, ein veralteter Callback oder fehlende Clientverbindungen führen zu **nicht bereit**, niemals zu einem vollständigen Messfenster. Neue Tests prüfen mehrere unterschiedlich bestätigte Broker, abweichende Verbindungsgenerationen und die bisher ungültige Einbroker-Testradio-Frame-Fixture.

Der MHC-Start gibt bei unvollständigem Broker- und SUBACK-Status HTTP 409 zurück. Die Historie meldet eine noch laufende Sitzung nur bei bestätigter Gesamtbereitschaft. Jede nicht vollständig bestätigte Brokerkonfiguration darf daher keinen negativen Empfangsbefund allein aufgrund einer leeren Observerliste erzeugen. Ein auf Anwendungsebene ausgebliebener MQTT-Empfang bleibt grundsätzlich **kein Beweis**, dass das RF-Paket nicht gesendet oder weitergeleitet wurde.

Die Version `github.com/eclipse/paho.mqtt.golang@v1.5.1` liefert `SubscribeToken.Result()` für den vom Broker gewährten QoS. Quellen: [Paho Go v1.5.1 Paketdokumentation](https://pkg.go.dev/github.com/eclipse/paho.mqtt.golang@v1.5.1) und [OASIS MQTT 3.1.1](https://docs.oasis-open.org/mqtt/mqtt/v3.1.1/os/mqtt-v3.1.1-os.html).

**Prüfgrenze:** Der vollständige Go-/MariaDB-/Frontend-/Playwright-Testlauf und die reale Mehrbroker-/Funkhardwareabnahme sind nach wie vor nicht ausgeführt; keine Produktivfreigabe.

## 30.10.2026 – Korrektur: kein verlustbehafteter MQTT-DUP-Fingerprintabgleich

**Implementiert in PR #7:** Der bisherige Quasi-Deduplizierungspfad in `backend/observer_ingest.go` wird nicht mehr verwendet. Er verwarf jede mit DUP markierte MQTT-Zustellung, wenn innerhalb eines Tages schon eine Beobachtung mit gleicher Brokerquelle, Observerkennung, Topic und Frame-Hash gespeichert war. Das konnte echte wiederholte Funkempfänge derselben Quelle mit unterschiedlichem RSSI/SNR auslöschen. Der Nachweis der getrennten Brokeridentität allein genügte nicht.

Gemäß **OASIS MQTT 3.1.1 §3.3.1.1** darf ein Empfänger aus DUP=1 nicht schließen, dass er die vorherige Kopie tatsächlich erhalten hat. Eine wiederkehrende Frame-Hashfolge ist ebenfalls keine eindeutige Empfangsereignis-ID. Daher wird aktuell jede autorisierte und validierte MQTT-Zustellung persistiert, auch bei DUP=1. Dies ist bewusst **at-least-once**, nicht „genau einmal pro Funkempfang“. Zählungen von MQTT-Beobachtungszeilen dürfen nicht als beweisbar einmalige Funkempfänge interpretiert werden. In einem Folgeausbau ist eine dauerhafte, vom Publisher belegbar stabile Ereignis-ID oder ein geeignet gesicherter Sitzungs-/Transportbezug für exakte Deduplizierung nötig. Keine erfundene Genau-einmal-Garantie.

Die neuen Go-/MariaDB-Regressionen prüfen getrennte Broker, wiederholte gleiche Frame-Daten mit unterschiedlichen Empfangssignalen und konsequente Ablehnung ungültiger DUP-Zustellungen. **Nicht als ausgeführt behauptet:** kompletter Go-/MariaDB-Durchlauf, End-to-End-MQTT/Companion-Hardwareabnahme.

Quellen: [OASIS MQTT 3.1.1 §3.3.1.1](https://docs.oasis-open.org/mqtt/mqtt/v3.1.1/os/mqtt-v3.1.1-os.html#_Toc398718039).

## 30.10.2026 – Fortsetzung R1: MariaDB-Migrationswiederanlauf und isolierte Mehrbroker-Empfänge

**Neu auf PR #7 implementiert (nach `e3618f48`):**

1. `backend/observer_migration_resume.go` prüft bei einem fehlenden Versionsmarker der Observer-DDL-Versionen **018, 019, 021, 022** die bereits vorhandene MariaDB-Struktur gegen erwartete Spaltentypen/NULL-Eigenschaften, den erforderlichen Default `match_mode=frame` und vollständige, nicht eindeutige Indexspalten. Nur **vollständig** vorhandenes DDL darf seinen Versionsmarker erhalten; teilweise oder abweichende Installationen brechen mit Fehlermeldung ab. Die Migrationshistorie ist zusätzlich auf fehlende Zwischenversionen geprüft.
2. `backend/observer_mhc_schema.go` validiert die sicherheitsrelevanten MHC-Tabellen, Spalten und Fremdschlüssel aus Migration **020** nach `CREATE TABLE IF NOT EXISTS` und **vor** der Markerfreigabe. Kein stillschweigendes Abnicken einer bereits existierenden, aber unvollständigen MHC-Tabelle. Regressionstests prüfen installierte Strukturen und die reine Versions-/Teilschemaentscheidung. **Keine Tests löschen mehr Einträge aus `schema_version`**.
3. `backend/observer_ingest.go` bezieht bei QoS-1-DUP-Abgleich die pseudonymisierte Brokerquelle `source_id` ein. Vorher konnten identische Frames von zwei getrennten Brokern bei gesetztem DUP-Flag einer Quelle fälschlich zusammenfallen; jetzt bleiben die beiden Quellen unterscheidbar. Ein neuer MariaDB-Test sendet ein identisches Frame von zwei Brokerquellen und prüft, dass je Quelle genau eine Zeile persistiert wird. **Noch offenes präzises Delta:** OASIS MQTT 3.1.1, §3.3.1.1, erklärt ausdrücklich, dass DUP allein **keine** sichere Aussage über eine vorherige Nachrichtenzustellung darstellt; echte transportgenaue Identifikation erfordert zusätzliche Packet-ID-/Sitzungsidentität. Der bestehende inhaltsbasierte DUP-Abgleich ist deshalb noch nicht als perfekte Deduplizierung freigegeben.
4. `backend/integration_runtime.go`: Die dauerhafte MHC-Abschlussbestätigung erhält begrenzte Wiederholungen bei vorübergehend gestörter MariaDB oder geringer Zeitabweichung. Die SQL-Bedingungen untersagen nachträgliche Abschlüsse ausdrücklich bei `stopped_at` beziehungsweise `interrupted_at`. Synthetischer Test für unterschiedliche Speicher- und SQL-Ablaufzeiten ergänzt.

**Primärquellen gegengeprüft:** [MariaDB – implizite Commits bei DDL](https://mariadb.com/docs/server/reference/sql-statements/transactions/sql-statements-that-cause-an-implicit-commit), [INFORMATION_SCHEMA.COLUMNS](https://mariadb.com/docs/server/reference/system-tables/information-schema/information-schema-tables/information-schema-columns-table), [INFORMATION_SCHEMA.STATISTICS](https://mariadb.com/docs/server/reference/system-tables/information-schema/information-schema-tables/information-schema-statistics-table), [OASIS MQTT 3.1.1 – DUP §3.3.1.1](https://docs.oasis-open.org/mqtt/mqtt/v3.1.1/os/mqtt-v3.1.1-os.html#_Toc398718039).

**Freigabestatus:** Alle Änderungen als echte Commits in PR #7; `main` unverändert. Ohne kompletten Go-/MariaDB-, Frontend-, Playwright- und realen MQTT-/Companion-Test keine Freigabe. Lokaler Container hat Go 1.23.2 und kein DNS für das private GitHub-Repository. Belegte Prüfungen in diesem Durchlauf: offizieller DDL-/Metadata-/MQTT-Spezifikationsabgleich sowie lexikalische Go-Quellprüfung, aber kein vollständiger nativer Build.


## 30.10.2026 – Fortsetzung: Integritätsgesicherte MHC-Testfenster und HopRadar-Übernahme

Auf PR #7 wurden die folgenden Datenflüsse **im Code implementiert**, ohne `main` oder die Produktivumgebung zu ändern:

- **MHC-Testsitzungen:** 30er-Historienseiten jetzt mit lossless decimal-string `next_cursor` und `has_more` nachladbar; öffentliche Pfadgruppen auf höchstens 50 begrenzt und mit `paths_truncated` gekennzeichnet. Verschachtelte API-Observer-/Pfad-/Statusdaten werden vor Anzeige und CSV validiert, verspätete automatische Abfragen überschreiben keine älteren nachgeladenen Seiten.
- **Observer-Netz → liteScope → HopRadar:** Eine Ed25519-signaturgeprüfte ADVERT-Kennung darf nur dann eine lokale Repeaterroute auslösen, wenn exakt derselbe vollständige 64-Hex-Public-Key im Companion als Repeater existiert. Hashpräfix-Übereinstimmungen, Namen oder Observer-only-Knoten reichen nicht.
- **MHC-Evidenz:** Migration 021 speichert `stopped_at`. Migration 022 ergänzt `completed_at` und `interrupted_at`. Ein fehlender Empfang wird erst dann als abgeschlossener Negativbefund gewertet, wenn der komplette Testzeitraum tatsächlich abgearbeitet **und dauerhaft bestätigt** wurde. MQTT-Verbindungsverluste, fehlgeschlagene Abonnements, MQTT-Neustarts oder Prozessabbrüche ergeben `interrupted` statt eines erfundenen vollständigen Tests. Der Aktivierungsschlüssel wird bei Abbruch/Neustart/Erreichen der Frist aus der aktiven Matcher-Tabelle gelöscht.
- **Regressionen:** Go-/MariaDB-Gegenproben für normale Zeitfenster, Unterbrechung, manuellen Abbruch, Schlüssellöschung und Pagination; Playwright-Test für die verschiedenen Beweiszustände; vorhandene kurzzeitige Timertests gegen CI-Flakiness angepasst.
- **Tatsächliche lokale Prüfungen:** Die beiden 16-/32-Byte-Golden-Frame-Vektoren wurden unabhängig mit Node.js `crypto` auf AES-128, HMAC, Hash und entschlüsselten Testcode verglichen. Geänderte Go-Dateien wurden auf ausbalancierte Syntaxklammern und Importdubletten, TS-Module auf relative Importpfade kontrolliert. **Kein vollständiger Go-/MariaDB-/Vitest-/Playwright-/Hardwaredurchlauf**: Private Repository-Klonung per Container-DNS blockiert, lokales Go 1.23.2 statt der Repositoryvorgabe 1.26.9. Dies bleibt ein offenes Release-Gate.


## Fortsetzung 30.10.2026 – modulübergreifender HopRadar-Routenübergang und MHC-Datenintegrität

Der tatsächliche neue Datenweg verbindet **signierte Observer-ADVERT-Node-ID → MIT-liteScope-Hashmatrix → lokale Companion-Kontaktliste → HopRadar-Routenplaner**. Die Übernahme ist ausschließlich bei voller 32-Byte-Public-Key-Identität und lokaler Repeaterrolle möglich, nie bei bloßer Hashpräfixgleichheit. Der Button zur Routenübernahme erscheint für nicht lokal bekannte Observer-Repeater nicht. Neue Dateien: `src/verifiedLocalRepeater.ts`; Verbindungen in `main.tsx`, `Admin.tsx`, `ObserverNetworkExplorer.tsx`, `LiteScopeHashMatrixPanel.tsx`. Positiv-/Negativ-Unitfälle und ein Playwright-Negativfall sind enthalten. Die reine Auswahl sendet weiterhin keinen Funk.

Die **MHC-Testsitzungshistorie** wird serverseitig bis 30 Datensätze je Seite mit geprüftem, verlustfreiem BIGINT-Dezimalkursor nachgeladen. Der Browser kann weitere Seiten ausdrücklich abrufen, ohne ganze Datenbestände unbeschränkt auf einmal zu laden. Öffentliche Pfadbelege sind auf 50 Gruppen begrenzt und tragen dann ein sichtbares Trunkierungskennzeichen, auch im CSV. Neu `src/mhcHistoryPage.ts` prüft vor Anzeige/Export die komplette verschachtelte API-Antwort auf IDs, Zeitwerte, Status, Receiver, Signalwerte, 1–4-Byte-Pfad-Hashes, eindeutige Datentypen und Seitencursor. Ein strenger isolierter TypeScript-Compile und positive/negative Parserchecks wurden mit kopierter Helperlogik durchgeführt, nicht der vollständige Frontend-Build.

**Migration 021** trennt vorzeitig vom Admin gestoppte Tests (`stopped_at`) von wirklich bis zum geplanten Ende gelaufenen Tests. Das Status-API liefert `stopped` und kennzeichnet unempfangene Zielobserver als `undetermined`, damit manuelles Abbrechen keinen falschen Negativbefund ergibt. UI, Quotenberechnung und Go-/MariaDB-Regressionen sind ergänzt. MHC-Testaktivierung und MQTT-Reload werden über dieselbe Sperre serialisiert, um nachträglich installierte Kanalschlüssel bei zeitgleichem MQTT-Neustart zu verhindern; Reload löscht aktive Testkanalschlüssel. Ein Browser-Fixturefehler mit bereits abgelaufener fester Testzeit wurde korrigiert.

**Noch nicht freigegeben:** Diese neu erzeugten Go-/MariaDB- und Playwright-Tests sind nicht als tatsächlich vollständig ausgeführt nachgewiesen; ebenso wenig das komplette Go-/TypeScript-Build, echte BLE-/Serial-Companions, Observer-Mehrbrokerlast oder die KeyHelp-/XAMPP-Pakete. Datenbankmigration 021 muss auf einem isolierten lokalen Testsystem geprüft werden. `main`, produktive MQTT-Konfiguration und TestBot bleiben unverändert.


## Zusätzliche Integration und Protokollkorrektur – liteScope / Mesh Health Check (29.10.2026)

**liteScope:** Die bereits lokal eingesetzte MIT-Hashmatrix ist im geschützten Observer-Netz-Explorer nun zusätzlich mit den tatsächlich von MariaDB gelieferten, Ed25519-signaturgeprüften öffentlichen ADVERT-Node-IDs gekoppelt. `src/verifiedAdvertStations.ts` akzeptiert nur eindeutige vollständige 64-Hex-IDs; die bestehende Matrix gruppiert 1/2/4-Byte-Public-Key-Präfixe und öffnet per Klick `ObserverNodeDetail`. Bei abgeschnittenen Ergebnislisten wird die Evidenzgrenze sichtbar, aus Kollisionen werden weder Funkstrecken noch tatsächliche Sender abgeleitet. Ergänzt wurden Vitest- und Playwright-Regressionen und eine komplette Mock-Datenantwort.

**MHC-Kanalschlüssel:** Offizielle MeshCore-Companions verwenden regelmäßig 16-Byte-PSKs; im Firmware-`BaseChatMesh::setChannel` wird der Schlüssel für den HMAC auf 32 Byte nullaufgefüllt, während der öffentliche Kanalhash bei einem 16-Byte-PSK nur aus den 16 ursprünglichen Bytes gebildet wird. Der neue Go-MHC-Prüfer akzeptiert deshalb ausdrücklich autorisierte 16- oder 32-Byte-Schlüssel; die UI erwartet entsprechend 32 oder 64 Hexzeichen. Ein unabhängig mit Node.js/AES/HMAC erzeugter echter 128-Bit-PSK-Funkframe ist im Go-Goldentest hinterlegt. Bekanntes Public-PSK und Nullschlüssel werden aus dem privaten Testkanalmonitor ausgeschlossen. Einmaliger lokaler Testversand wird vor der Companion-Aktion verbraucht, damit selbst ein Timeout keine zweite unbeabsichtigte Sendung autorisiert.

**Tests:** 3 neue oder korrigierte Go-Krypto-/Browser-/Matrix-Fälle sowie Testfixtures sind programmiert; die vollständige reale Backend-, Frontend-, Playwright- und Hardwareausführung ist weiterhin **nicht** nachgewiesen. PR #7 bleibt Draft; `main`, TestBot und Produktivserver unverändert.

## Nachgereichte MHC-End-to-End-Integration (29.10.2026)

Der bislang fehlende MHC-Code-Datenweg ist jetzt im bestehenden Analyzer programmiert: freiwilliger manueller Sendecode am eigenen Companion; ausdrücklich autorisierte maximal zehnminütige Admin-Testsitzung mit Passwort- und E-Mail-OTP; temporärer 32-Byte-Testkanalschlüssel, v1-GroupText-AES/HMAC-Prüfung nur bei exakt passender zufälliger Kennung; transaktionale Verknüpfung der wirklich empfangenen MQTT-Pakete mit Observer-Receipts und speicherbarem Sessionstatus.

Dateien: backend/observer_mhc_crypto.go, observer_mhc_sessions.go, observer_ingest.go, integration_runtime.go, migrations/020.sql, store.go, src/MHCSessionPanel.tsx, src/mhcReport.ts und zugehörige Go-, Vitest- und Playwright-Regressionstests.

Der Code enthält keine Kopie des nicht freigegebenen Originalprojekts Mesh Health Check. Kein privater oder fremder Kanal wird ohne ausdrückliche Adminentscheidung entschlüsselt. Schlüssel und Klartext erhalten keine Datenbankspalte, aktive Schlüssel werden beim Stop, Ablauf oder MQTT-Neustart gelöscht. Die konfigurierbare Observer-Retention entfernt auch abgelaufene MHC-Sitzungsmetadaten und ihre Zuordnungen.

Die Oberfläche zeigt Ziel- und tatsächlich beobachtete Observer, Empfangszähler, RSSI/SNR, Beobachtungszeiten, öffentliche Hashpfade und CSV. Funkzustellung und kausale Weiterleitung werden ausdrücklich nicht behauptet.

Teststand: synthetischer AES-/HMAC-Protokoll-Smokecheck im lokalen Container erfolgreich; automatische Go-/MariaDB-, Vitest-, Playwright- und Hardwaretestfälle sind hinterlegt, aber aufgrund fehlender Repository-Klonmöglichkeit in diesem Durchlauf nicht vollständig ausgeführt. Die tatsächliche Multi-Broker-/Companion-Abnahme, Migration 020 auf echtem MariaDB-System sowie XAMPP-/KeyHelp-Abnahmetests bleiben offene Release-Gates. Der CI-Runner ist nicht als Codeprüfung zu werten. PR #7 bleibt Draft, main/Pi/TestBot unverändert.


## Weitere Konsistenz- und Sicherheitskorrekturen (29.10.2026, Nachmittagsdurchlauf)

Ausgangs-HEAD dieses Durchlaufs: `caee8b5b`. Nachfolgende Änderungen
sind im bestehenden Draft-PR #7 gepusht, nicht in `main`:

- **Versionsgebundener Parser:** `packetHeaderMetadata` wertet
  TRACE-Tag, interne TRACE-Hashliste und ADVERT-Identität/Signatur/
  Koordinaten nur noch für den dokumentierten v1-Payload aus. Öffentliche
  Headerfelder zukünftiger Versionen bleiben erkennbar, aber ihre
  Nutzdaten werden nicht als v1 interpretiert (`fba55f70`).
- **MeshCore-Paketgrenzen:** Der offizielle `Packet::readFrom` verlangt
  mindestens ein Payload-Byte. Go-MQTT-Parser und TypeScript-Paketlayout
  lehnen nun einen bloßen Header/Pfad ohne Payload ab; die betreffenden
  bisherigen Header-only-Testfixtures sind entsprechend korrigiert
  (`87b459af`). Die 64-Byte-Pfadgrenze bleibt bestehen.
- **Vollständige Kandidatenzählung:** Statt nur die limitierten
  Kandidaten zu zählen, liefert die geschützte Pfadvarianten-API einen
  separaten Datenbank-`COUNT(*)` ohne Anker, mit 250-Zeilen-Anzeigelimit.
  Tests decken mehr als 250 Datenbankbeobachtungen ab (`2331007f`).
- **SQL-Filter vor LIMIT:** Der opt-in-Filter
  `changed_only=1` für abweichende Raw-Frames greift
  **serverseitig** vor `COUNT` und `LIMIT`, nicht erst auf den ersten
  250 Ergebnissen im Browser. Nicht erlaubte Filterwerte werden mit
  400 zurückgewiesen; UI, CSV und Playwright-Fixture sind angepasst
  (`8e1f3db4`, `1e4bdb30`, `6b06c2b0`).
- **Observer-Zeitraumwechsel:** Ein Wechsel der Statistikstunden oder
  angezeigten Observerliste invalidiert den früheren Zwei-Observer-
  Vergleich und seine ausstehenden Ergebnisse. Die Antwort muss exakt
  zum angefragten Modus, Observerpaar und Zeitfenster gehören; E2E-
  Testfall ergänzt (`2acf3374`, `4a62fb5f`).
- **Health-Check-Integrität:** Gespeicherte `expected_observers`
  müssen ein gültiges, eindeutiges JSON-Stringarray sein.
  JSON-`null`, ungültige Kennungen/Duplikate oder beschädigte Daten
  verursachen einen Fehler statt einer fälschlich leeren Zielgruppe.
  Fehler in `rows.Err()` und `Close()` bei Pfad- oder
  Empfangsresultaten führen zur Fehlermeldung statt zu unvollständigen
  Quoten. Zusätzlich Go-Unit- und MariaDB-Regressionstest
  (`a4e44267`, `d4ff92e8`, `ddd728da`).
- **UI-Race:** Der Filter für Pfadkandidaten ist während der laufenden
  Datenbankabfrage gesperrt (`17767ba7`).

**Noch keine Gesamtfreigabe:** Neue Tests befinden sich im Repository,
sind hier aber nicht als ausgeführt/bestanden verifiziert.
Unverändert ausstehend: vollständiger Go-/MariaDB-Lauf inklusive
Migrationen 018 und 019, TypeScript/Vitest/Playwright-Build, konkrete
XAMPP-/KeyHelp-Installationsabnahme, echte Funkhardware und die
ausdrücklich genehmigte MHC-GroupText-Codekorrelation. Keine
unbelegten Wege oder Zustellungen behaupten, keinen privaten
Kanalinhalt entschlüsseln, `main`/Pi/TestBot unangetastet lassen.


# Integrationsfortsetzung 29.10.2026 – tatsächlicher Code, keine Gesamtfreigabe

Ausgangspunkt: PR #7 / `bf3b3050763fe35596d8274941bec5f22b58b983`.
Entwicklungsbranch: `assist/observer-complete-integration-20261028`.
Die folgende Arbeit wurde direkt auf GitHub gespeichert. Sie ergänzt den früheren Stand und bedeutet **keinen vollständigen Funktionsparitäts- oder Release-Nachweis**.

**Zusätzlicher Stand 29.10.2026:** Der PR hat inzwischen weitere lokale Companion-Kanal-/Statistikfunktionen aus einem parallelen Codex-Lauf erhalten. Diese sind separat gegen die offizielle SDK-Referenz und Hardware zu prüfen. Mit Commit `a7d908c` wurde außerdem die Mesh-Health-Zielauswahl erweitert: Statt pauschal zehn zuletzt aktive Observer zu übernehmen, kann der Betreiber nun bis zu zehn beliebige tatsächlich zuletzt beobachtete Observer per Checkbox ausdrücklich auswählen. Kein automatischer Versand, keine Änderung der Server-Persistenz und keine MHC-Code→GroupText-Korrelation. Ergänzender Frontendtest `src/observerHealthManualSelection.test.ts`; noch nicht ausgeführt.

## Weitere Integrationsarbeiten auf PR #7 (Folgedurchlauf)

Der folgende Code ist gepusht, aber die Tests sind **neu angelegt, nicht
als ausgeführt oder bestanden nachgewiesen**:

- `a3890de`: MHC-Mehrtestvergleich korrigiert: Quoten aus tatsächlich beobachteten eindeutigen Ziel-Observern statt ungleicher Anzahl MQTT-Empfänge, explizites Nicht-bestimmbar für offene bzw. nicht definierte Zielgruppen, globaler abgesicherter CSV-Vergleich. `src/healthHistory.ts`.
- `9b1e876`: geschützte Observer-Empfangszeile als vom Admin ausdrücklich ausgewählter Health-Check-Entwurf, vollständiger Paketfingerabdruck sowie konservatives Zweiminutenfenster. Keine Behauptung, dass ein ausgelesenes Paket eine eigene Sendung war; kein Auto-Funkversand. `src/observationHealthDraft.ts`.
- `86d9b6a`: E2E-Tests für geschützten UI-Paket→Health-Check-Weg und robuste Fehlerbehandlung der Health-API-/Observer-Ziel-Liste.
- `1acdb8a`: vollständige Funktionsmatrix um diese Datenwege ergänzt.
- `5c4e8e6`: ausdrücklich ausgelöster rein lokaler HTML-Schnappschuss eines Testresultats mit Quote/Zielzahl, **ohne** Observer-Namen/IDs, Paket-Hashes, Broker, Pfade, Geheimnisse oder private Texte. **Kein** öffentlich abrufbarer Freigabelink, keine zweite Weboberfläche und keine automatische Veröffentlichung.
- `d987d5d`, `75c478c`: isolierte Playwright-Testfixtures vervollständigt und die geschützte Observer-Statistik zusätzlich fail-closed gegen fehlende Diagnose-/Scope- und Paketprofildaten.

**Verbleibende eigentliche MHC-Parität:** Eine zufällige lokale Kennung `MHC-…` kann zwar mit bewusst bestätigtem eigenen Kanalversand vorbereitet werden; eine automatische, beweisbare **Kennung → autorisiert decodiertes GroupText-Paket → vollständiger Paketfingerabdruck → gespeicherte Observer-Receipts**-Korrelation existiert noch nicht. Das entschlüsselte Testkanalgeheimnis darf nicht stillschweigend in die normale Observer-Verarbeitung übernommen werden. Für diese Freigabe gelten die Betreiber-/Datenschutzvorgaben (separat genehmigter eigener Testkanal, gesicherte Konfigurations-/Step-up- und Geheimnisverwaltung, keine dauerhafte Klartextspeicherung). Vorher **nicht** als komplett erklären.

**Testausführung:** Auf dem GitHub-Branch wurden Dateien und relative Modulpfade geprüft; ein vollständiger lokaler `npm test`, `npm run build`, Playwright- und Go-/MariaDB-Testdurchlauf ist in diesem connectorbasierten Bearbeitungsschritt nicht verfügbar und daher weiterhin **offen**. CI-Blockade vor Jobstart nicht als Codefehler umdeuten. `main`, Pi, Hessen-TestBot, produktive Datenbanken/Server unverändert.

## Zusätzliche Arbeit: Quellidentität und Companion-Zeit (29.10.2026)

- `48f8ad68` (`backend/observer_health.go`, `observer_health_selector_test.go`, `ObserverHealthChecks.tsx`): bei kombinierten SHA-256-Fingerprint- und TRACE-Tag-Selektoren müssen **beide** Identitäten für dieselben Empfangs- und Pfadzeilen zutreffen; ohne Selektor wird geschlossen abgebrochen. Bestehende einzelne Auswahlverfahren bleiben kompatibel. Die UI räumt beim Wechsel auf ein Trace-Tag einen alten Fingerprint weg und umgekehrt. Mit einem zusätzlichen MariaDB-Fixture-Test werden fremde Pakete mit gleichem Trace-Tag und Pakete mit gleichem Fingerprint, aber anderem Trace-Tag abgegrenzt. **Isolierten Go-Helfertest** lokal ohne Datenbank ausgeführt: `go test` PASS; der **volle MariaDB-Fixture-Test ist noch nicht ausgeführt**.
- `7d54ec43` (`src/localCompanionClock.ts`, `node.ts`, `main.tsx`, `officialMeshCoreConstants.ts`): offizielle MIT-SDK-Funktion GET_DEVICE_TIME (Command 5 → CURR_TIME 9) als **nur auf Klick lesende** Browser-/Companion-Uhrzeitdiagnose. Anzeige von Gerätedatum, geschätztem Versatz zur Browseruhr und Mindestunsicherheit aus halbierter Roundtrip-Zeit plus 500 ms Sekundenauflösung; niemals SET_DEVICE_TIME oder Funktransmission. Neuer `localCompanionClock.test.ts` mit gültigem/ungültigem Frame, RTT-Grenze und gemocktem NodeClient-Transport. **TypeScript-, Vite-, Vitest- und Hardwaretests noch nicht ausgeführt.**

Diese zwei Abschnitte dienen der Fehlzuordnungs-/SDK-Vervollständigung, **nicht** als Nachweis der kompletten sechs Quellen oder der automatischen MHC-GroupText-Testcode-Korrelation. Vor Abschluss sind die tatsächlichen GitHub-Dateien mit lokaler Go-/MariaDB-/Frontend-/Browserumgebung zu testen und CI-/Hardware-Gates separat zu protokollieren.

## Pfadunabhängige Beobachtungskandidaten – Integrationsstand 29.10.2026

Konkreter Datenfluss: freigegebenes MQTT-Raw-Frame am geschützten
Subscriber → nur während des Parsens extrahierter öffentlicher Header und
opaker Payload → SHA-256 nach MeshCore-Referenz
`meshcore-dev/MeshCore@81dbae592ffad40b4212bc0b37e82b38da08f4bc/src/Packet.cpp`
(`SHA256(packet_type || payload)`, bei TRACE
`SHA256(packet_type || path_len || payload)`) → neue nullable
MariaDB-Spalte `packet_content_hash` mit Index auf `received_at`
(**Migration 018**, in `backend/store.go` eingebettet) →
ausschließlich admin/2FA-geschützter
`GET /api/admin/observer/path-candidates?id=` →
bestehende `ObserverReceiptPanel`-UI mit ausdrücklich ausgelöster Kandidatensuche.
Der Zwei-Observer-Vergleich hat getrennte,
optional wählbare Modi **exakte Raw-Frame-SHA-256** versus
**pfadunabhängige Paketinhalt-SHA-256**.

Commits dieses Durchlaufs (alle auf Draft-PR #7, kein produktiver Eingriff):
- `6552a9ab`: Ingest-Normalisierung, Migration 018 und Go-Parserregression.
- `55ceb912`: neue serverseitige geschützte Pfadkandidaten-API, zeitlicher ±30-s-Filter und DB-Regressionstests einschließlich Legacy-NULL.
- `b9b82c12`: vorhandene Empfangsdetail-UI inklusive opt-in-Pfadkandidaten und Playwright-Mock.
- `d66866dd`: Beacon-kompatibler Zwei-Observer-Modus Frame/Inhalt mit serverseitig auf zwei erlaubte SQL-Spalten festgelegtem Query, NULL-Ausschluss, 30-s-Korrelation und Datenbank-Regressionstests.
- `9e7a3944`: Migration 018 tatsächlich in die Go-Embed- und versionierte Migrationsliste aufgenommen; Schema-Regressionsprüfung.
- `3949a048`: fehlertoleranter UI-Moduswechsel mit Schutz vor verspäteten Vergleichsantworten sowie API-Rollen-/ID-Negativtests.

**Abgrenzung:** Der Inhalt wird nicht entschlüsselt, sondern nur in Form
eines SHA-256-Digests verarbeitet. In MariaDB verbleiben ausschließlich
dieses Digest und die bisherigen freigegebenen Empfangsmetadaten, keine
Rohpakete, Kanalgeheimnisse oder Klartexte. Ein inhaltsgleicher Hash kann
aus Wiederholungen/Mehrfachsenden oder identischen Inhalten entstehen –
er belegt weder tatsächliche Kanten, Absender, Route noch Zustellung.
Zeitbezug: serverseitige DB-Empfangszeit, maximal ±30 Sekunden.
Die neue Identität ist **nur für bekannte v1-Frames** freigeschaltet;
v2/future/unknown und historische Rows bleiben unzugeordnet.
Alte historische Rohframes sind absichtlich nicht rückholbar.

**Noch nicht ausgeführt:** vollständiger Go-/MariaDB-Testlauf inkl.
Migration 018, Frontend-Build, Vitest/Playwright, Mehrbroker- und
Hardwareabnahme. Neue Tests sind commitet, nicht als bestanden belegt.
Die komplette MHC-Testkanal-GroupText-Markerentschlüsselung bleibt
ausdrücklich offen und wird nicht durch Payload-Hashing ersetzt.

## Weitere Pfad-Evidenz und Protokollgrenzen (29.10.2026)

- `927b8000`: `src/observedPathCandidates.ts` und `ObserverPathCandidates.tsx` analysieren nur explizit beobachtete öffentliche Hashfolgen gleicher Breite, zeigen identische/praefixverwandte/abweichende Folgen ohne Kanten-/Reichweitenbehauptung. Angezeigte Zeilen können auf bewussten Klick als lokal erzeugtes CSV mit `csvField`-Formelschutz exportiert werden. Unit-Test gegen Hashbreitenfehler, gemeinsame Präfixe und CSV-Injektion ergänzt.
- `d37dce3d`: bestehender Playwright-E2E-Paketvergleich um die Pfadpräfix-Anzeige, Changed-Frame-Filter und wirklichen Dateiexport erweitert; Test wurde **nicht ausgeführt**.
- `0e3faeac`: Go-MQTT-Pfaddecoder wendet wie Browser/SDK das tatsächliche `MAX_PATH_SIZE` von **64 Bytes** an; früher waren fälschlich 189 Bytes möglich. Regressionstests für 66 Bytes (ungültig) und 64 Bytes (gültig) ergänzt.

Noch offen bleiben die tatsächlich auszuführenden MariaDB-018-/Schema-,
Unit-/Frontend-/Browser-/HW-Tests. Live-Observer und produktive Systeme wurden
nicht aktiviert oder verändert. Ein bloß identischer Payload-Hash beweist
keine tatsächliche Weiterleitung.

## Health-Check mit ausdrücklich bestätigtem Inhaltskandidatenmodus (29.10.2026)

Die **bereits bestehende** geschützte MHC-Testhistorie unterstützt nun
zwei klar getrennte Zuordnungsarten: bisherige exakte Roh-Frame-/TRACE-
Paketidentität und alternativ den nur auf ausdrücklichen Adminwunsch
gewählten **pfadunabhängigen Inhaltskandidatenmodus**.

Konkreter Datenweg:
- In der Admin-Empfangstabelle einen vorhandenen Testpaketempfang anklicken;
  nur dann steht die zweite Zuordnungsart zur Auswahl.
- `POST /api/admin/observer/health-checks` nimmt in diesem Modus
  eine DB-Beobachtungs-ID, den vollständigen 32-Byte-SHA-256-Fingerprint und
  ein maximal 30 Minuten langes Zeitfenster an; der Server lädt selbst den
  gespeicherten Inhaltsdigest, vergleicht Anker-Raw-Hash und Zeitfenster
  bytegenau und erlaubt weder freie Client-Inhaltskennungen noch eine
  zusätzliche widersprechende TRACE-Kennung.
- **Additive Migration 019** ergänzt `observer_health_checks.packet_content_hash`
  und `match_mode`, ist in `backend/store.go` eingebettet und lässt
  bestehende Health-Checks mit dem Default `frame` unverändert.
- `GET`-Historie wendet den gespeicherten, auf den selektierten
  Paketeingang zurückführbaren Hash bei der Receiver-/Pfadauswertung an.
  Die UI, Einzel-CSV, Gesamtvergleichs-CSV und der nichtöffentliche HTML-Bericht
  kennzeichnen Inhaltskandidaten ausdrücklich **nicht** als exakte
  Funkframe- oder Zustellnachweise.

Commits: `5bd4f0c1` (Backend/Schemakette),
`3472f0ed` (Formular),
`cfd3eab9` (Go-/MariaDB-Regression inkl. Fremd-ID und abweichendem
Fingerprint), `9f61a3f8` (Playwright-POST-Vertrag),
`b6860ee4` (Historien-/CSV-/HTML-Evidenzkennzeichnung),
`d6d58fe3` (Migration 019 Schema-Test).

Dieser Modus **ersetzt nicht** die originale noch offene
`MHC-Textkennung → autorisiert entschlüsselter GroupText → Fingerprint`-
Korrelation. Freigabe von Testkanalgeheimnissen,
entsprechende Datenschutzrechte und echtes Hardware-/Observer-Testverfahren
sind dadurch weder angenommen noch simuliert. **Neue automatisierte Tests
sind angelegt, aber nicht als ausgeführt oder erfolgreich nachgewiesen.**

## Echte Observer-Liste → Full-Fingerprint → Health-Check (29.10.2026)

Beim Durchgehen des kompletten Datenwegs fiel auf, dass die allgemeine
geschützte Observer-Liste absichtlich nur **16 Hexzeichen** des
Paket-SHA-256 ausliefert. Der bisherige Klick zur Health-Check-Vorauswahl
hatte daher in realen Daten **keinen 64-stelligen Fingerabdruck** und konnte
den Parser nicht passieren. Der frühere E2E-Mock verwendete dagegen
unrealistisch einen kompletten Fingerprint.

Korrigiert im Commit `29391ca8`: Nur nach ausdrücklichem
Klick auf eine konkrete Empfangszeile wird der bereits admin/2FA-geschützte
`observer/receipts?id=...`-Endpunkt angefragt, der jetzt neben dem
kurzen Ausgabewert ein `full_packet_fingerprint` aus derselben
MariaDB-Ankerzeile ausliefert. Client prüft exakt die angeforderte Empfangs-ID,
64 Hexzeichen, Konsistenz mit dem zuvor angezeigten kurzen Präfix und den
vorliegenden Empfangszeitstempel; erst danach wird das Health-Check-Formular
gefüllt. Die allgemeine Paketliste gibt **weiterhin nur das gekürzte
Digest** aus, keine Klartexte, Rohframes, Schlüssel oder Zusatzmetadaten.
Der geänderte Playwright-Mock simuliert nun tatsächlich **16 statt 64
Hexzeichen** in der Listen-API und 64 nur in der angefragten Detail-API.
Go-Regressionstest prüft beide Ausgabebreiten. **Tests sind noch nicht
als tatsächlich ausgeführt nachgewiesen.**

## Neue Commits und Datenwege

| Commit | Integration | Durchgängiger Codeweg |
| --- | --- | --- |
| `b672c8c` | Mesh Health Check: aktive Observer-Zielgruppen und datensparsame Zielgruppenquote | MariaDB-Empfangszeilen → geschützte GET-API `/api/admin/observer/health-targets` → React-Zielauswahl → bewusste Übernahme der Kennungen → bestehender Health-Check |
| `d3bd006` | Mesh Health Check: echte Empfangszeitfolge und zielgruppenbezogener Teststatus | DB-Empfangszeiten → Health-Check-API → zeitlich sortierter Vergleich/CSV; nicht gewählte Observer erzeugen keinen falschen Zielgruppen-Erfolg |
| `d12b23e` | meshcore.js: rein lesende Batterieabfrage | Nutzerklick → lokaler Companion-Befehl 20 → Antwortcode 12 mit uint16-LE-mV → Anzeige ohne Ladeprozent |
| `c814e52` | HopRadar-Funktionsreferenz: lokaler RX-Pfadradar | Browserlokale echte RX-Log-Metadaten → letzter öffentlicher Pfad-Hash → lokale Kontakthash-Kandidaten/Kollisionen → Monitoring |
| `e778af8` | Beacon: Zeitfenster-beschränkte Paketüberschneidung zweier Observer | MariaDB-SHA-256 → bedingtes 30-Sekunden-Rezeptionsfenster → getrennte/überlappende Hash-Gruppen → Adminvergleich |

## Quellbelege und Lizenzgrenzen

- **Mesh Health Check**: `yellowcooln/meshcore-health-check@8ac330b8206c94d2c5d5d0836939cf30207a283e`. Dort wird ein gesendeter GroupText-Testcode durch entsprechend konfigurierte Kanalentschlüsselung mit MQTT-Empfängen korreliert. Im geprüften Commit keine ausgewiesene Repository-Lizenz. **Keinen Originalcode kopiert**. Bisher bewusst nur freigegebene Metadaten, SHA-256-Paketfingerabdruck und öffentliche Trace-Tags. Ein vollständiger GroupText-Testcode-Ablauf ist **weiterhin offen** und darf nicht durch unautorisierte Entschlüsselung privater Inhalte simuliert werden.
- **Offizielles SDK**: `meshcore-dev/meshcore.js@26193c059fcd1d0524f1ad5b19fd88287ecc5c61`, `src/constants.js` und `src/connection/connection.js` (MIT, Lizenztext bereits unter `third_party/meshcore-js/LICENSE.md`). Der zusätzliche Befehl liest lediglich zwei Batteriespannungsbytes; kein Funkversand, kein Schlüsselzugriff, kein Backend-Upload.
- **HopRadar**: `https://hopradar.net/` ist nur eine visuell überprüfte Funktionsreferenz; keine freie Quellcodelizenz bestätigt. Der neue RX-Pfadradar ist eine eigenständige, nur lokal arbeitende Implementierung. Der letzte öffentliche Pfad-Hash ist **keine** Identifikation des tatsächlich sendenden Repeaters. Kein Wiederaufbau von Gelände-, Fresnel- oder Reichweitenplanern.

## Neue Tests, Prüfstand und Sicherheitsgrenze

Ergänzte Tests:
- `backend/observer_health_targets_test.go`: Rechte, Filter und wirklich gespeicherte Aktivitätskandidaten.
- `backend/observer_health_status_test.go`: fehlende Ziel-Empfänge dürfen durch fremde Observer nicht als Erfolg gelten.
- `src/observerHealthCoverage.test.ts`: keine fiktive Quote ohne explizite Zielgruppe, keine vorzeitige Quote bei offenem Fenster.
- `src/healthReceiptTiming.test.ts`: zeitliche Sortierung und fehlende Zeitstempel.
- `src/meshcoreBattery.test.ts`: offizielles mV-Layout, Frame-Grenzen, nur lokaler Request.
- `src/localRxLastHashes.test.ts`: echte lokal empfangene RX-Logs, Zeitbegrenzung, Hashkollisionen, Import-/Demo-Ausschluss.
- `backend/observer_compare_time_test.go`: identischer Fingerprint in getrennten Beobachtungszeiten ist kein Beleg für gleichzeitigen Empfang.

**Tatsächlich ausgeführte Prüfung in dieser Fortsetzung:** GitHub-Commit-/Tree-Kontrolle und Prüfung aller neuen relativen TypeScript-Importe auf bestehende Dateien (0 fehlende Referenzen). **Nicht ausgeführt:** volle Go-/MariaDB-Suite, Go-Race/Vet, TypeScript/Vite/Vitest, Playwright, Browser-/Hardware-/Betriebslasttest. Die Testdateien sind neu geschrieben, aber **nicht als bestanden zu deklarieren**. GitHub-CI scheiterte zuletzt bereits vor dem ersten Jobschritt; keine künstliche Freigabe.

## Verbindlich offene Arbeit

1. Zuerst vollständige lokale/isolierte Tests der neuen Dateien ausführen, Format/Build prüfen und gefundene Fehler beheben.
2. Mesh Health Check: vollständige Paritätsentscheidung für kurzlebige Testcodes, verschlüsselte Gruppentextzuordnung, Observer-Pfade, ausgewählte/regionale Empfänger, Freigabe und begrenzte Ergebnislinks. Verbotene private Inhaltsaufzeichnung nicht stillschweigend freigeben.
3. Offizielle SDKs: weitere tatsächlich benötigte, lizenzkonforme Companion-Funktionen einzeln am Original prüfen; keine zweite konkurrierende Transportverwaltung. Physische BLE-/USB-Abnahme fehlt weiterhin.
4. HopRadar: verbleibende erlaubte lokale Analyse-/Chat-/Kanal-Funktionsziele anhand öffentlich nachprüfbarer Bedienung vergleichen; kein geschlossener Originalcode und keine duplizierte Netzplanung.
5. CoreScope, liteScope und Beacon auf verbliebene Unterschiede zum bereits integrierten Code prüfen und alle nicht gedeckten Datenwege schließen.
6. **Alle sechs Originalgruppen und das gesamte Pflichtenheft erst anschließend vollständig abnehmen.** PR #7 bleibt Draft und `main` unverändert; keine Produktiv-/Pi-/TestBot-Änderungen.

Diese Datei ist eine Übergabe zur lückenlosen Fortsetzung des realen Integrationsauftrags, keine Abkürzung zu einer Abschlussmeldung.


## Weitere Integration nach der letzten Übergabe (29.10.2026)

### Offizielles MeshCore-SDK – lokale Kanäle und manuell bestätigter Versand
Commit `064d9ef` und nachfolgende Testkorrektur `6999bb3`:
- Offiziell dokumentierte Companion-Befehle `GET_CHANNEL=31`, `SEND_CHANNEL_TXT_MSG=3`, Antwort `CHANNEL_INFO=18` / Geräte-OK `0`.
- `src/localChannels.ts`: exakte Kanalantwort mit 32-Byte-C-Name + 16-Byte-Geheimnis, letzteres nur flüchtig im empfangenen Rahmen und nicht im Ergebnis.
- `src/node.ts`: Lesen nur am verbundenen eigenen Node; Textversand ausschließlich auf manuelle Bestätigung nach vorherigem Laden eines Kanals, 15-Sekunden-Abstand zu Sendetests, maximal 80 UTF-8-Bytes als eigene Sicherheitsgrenze.
- `src/LocalChannelPanel.tsx`: separate lokale Anzeige, Kanalwahl, bestätigter Textversand und nicht personenbezogener Status; keine Server-/Historien-Speicherung des Nachrichtentextes.
- `src/localChannels.test.ts`: Wire-Format, Geheimnis-Redaktion, Fehler, Nutzereingabe und simulierte lokale Sendung.

### Offizielles MeshCore-SDK – Gerät/Funk/Pakete
Commit `c4fda5c`:
- `GET_STATS=56` / Antwort `24`, Typen 0/1/2 (Core/Radio/Packets) aus `meshcore.js@26193c0` verifiziert.
- `src/localDeviceStats.ts` validiert Längen und Vorzeichen, `src/LocalDeviceStatsPanel.tsx` zeigt auf Klick ausschließlich Zähler des eigenen Geräts, keine externe Telemetrie.
- `src/localDeviceStats.test.ts` bildet die dokumentierten Statistikfelder und ungültige Frames ab.

### Mesh Health Check – ausschließlich lokaler Testtext vorbereitet
Commit `8383ff0`:
- `src/localTestMarker.ts` erzeugt zufällige Kennungen `MHC-...` (6–16 Hexstellen; UI aktuell 6).
- `src/LocalChannelPanel.tsx` übernimmt den Text ausschließlich auf Nutzerklick ins nicht persistierte Eingabefeld. Ein anschließender Versand bedarf erneuter ausdrücklicher Zustimmung.
- **Keine automatische GroupText-Matching-Sitzung**: Testcode ist nicht automatisch ein Paketfingerabdruck oder Trace-Tag. Das originale quellseitige Decrypt/Session-Matching bleibt offen und darf ohne aktiv freigegebenen Testkanal, verifizierten MAC und Privatsphärenprüfung nicht vorgetäuscht werden.

### Prüfstand
- Die neuen Quelländerungen sind auf dem bestehenden Draft-PR-Branch gepusht. Kein Merge nach `main`, kein Pi-/Bot-/Produktiveinsatz.
- **Lokal tatsächlich durchgeführt:** isolierte strenge TypeScript-Übersetzung zweier entsprechend den Repository-Modulen rekonstruierter Decoder und drei Runtime-Assertions (Kanalname/Index ohne Schlüssel, Wire-Format des Kanalversands, vorzeichenbehaftete Radio-Statistik).
- **Nicht durchgeführt:** vollständige `tsc -b`-/Vite-/Vitest-/Playwright-/Go-/MariaDB-Suite oder Hardwaretest. Die Repo-Testdateien sind eingecheckt, **nicht als bestanden zu bezeichnen**.
- Der Quellcode von Mesh Health Check hat im geprüften Stand keine nachgewiesene Lizenz; daraus wurden keine Textblöcke übernommen. Originale MeshCore-SDK-Referenz ist MIT mit vorhandenen Fremdlizenzhinweisen.
- Nächster Schritt: vollständige Tests, danach Priorität für die verbleibende, ausdrücklich autorisierte MHC-Kanalcode-/Gruppentext-Korrelation und die Restparität aller sechs Originalquellen.

## Offizielles MeshCore-SDK – manueller, inhaltsfreier Warteschlangenabruf (30.10.2026)

- Der offizielle MIT-SDK-Datenweg `SYNC_NEXT_MESSAGE=10` sowie die Antwortcodes 7/8/10/16/17 sind in den bestehenden `NodeClient` integriert.
- Die Oberfläche ruft nach ausdrücklichem Nutzerklick **genau einen** Warteschlangeneintrag ab. Es gibt kein automatisches Leeren und keinen Hintergrundabruf.
- `localMessageMetadata.ts` verarbeitet ausschließlich Format, Kontakt-/Kanalart, Texttyp, Bytezahl, direkte/Flood-Routingangabe, Senderzeit und – bei V3 – SNR. Nachrichtentext und Kontaktpräfix werden nicht dekodiert, zurückgegeben, gespeichert oder exportiert.
- Kanal-Datagramme verwenden weiterhin den bereits integrierten, ebenfalls inhaltsfreien 0x1B-Pfad. Ein leeres Warteschlangenende erzeugt kein scheinbares Empfangsereignis.
- Parser-, Privacy- und Node-Regressionen sind im Branch vorhanden. Sie sind ausschließlich für GitHub Actions vorgesehen und bis zu einem tatsächlich gestarteten grünen Lauf nicht als bestanden zu bezeichnen. Eine reale BLE-/USB-Geräteabnahme bleibt offen; ein manueller Abruf kann den jeweiligen Geräteeintrag als gelesen behandeln.

## Offizielles MeshCore-SDK / HopRadar-Referenz – manueller Direkttext (30.10.2026)

- `SEND_TXT_MSG=2` ist nach dem dokumentierten `meshcore.js@26193c0`-Wire-Format integriert: Plain-Text-Typ, erster Versuch, uint32-LE-Senderzeit, sechs Bytes Kontaktpräfix und begrenzter UTF-8-Text.
- Das Ziel muss exakt einem bereits vom eigenen Companion geladenen vollständigen 32-Byte-Kontakt entsprechen. Auswahl, Text und gesonderte Bestätigung erfolgen browserlokal.
- Der aktive Einzelversand teilt sich die 15-Sekunden-Sperre mit Kanaltext und Trace. Text wird weder als `LocalEvent` noch in Historie, Export oder Backend gespeichert. Nur der inhaltsfreie Status „an Companion übergeben“ gelangt in den lokalen Monitor.
- Eine `SENT`-Antwort des Geräts wird ausdrücklich nicht als Funkzustellung oder Empfang durch den Kontakt ausgegeben.
- Wire-Format- und Negativregressionen sind eingecheckt; vollständige GitHub-Actions- und reale BLE-/USB-/Funkabnahme bleiben offen.

## Offizielles MeshCore-SDK / HopRadar-Referenz – Kontaktstatus (30.10.2026)

- `SEND_STATUS_REQ=27` und `STATUS_RESPONSE=0x87` sind über den vorhandenen lokalen BLE-/USB-`NodeClient` verbunden.
- Die Funkanfrage ist ausschließlich nach Auswahl eines vollständigen, lokal geladenen Repeater-/Room-Kontakts und ausdrücklicher Bestätigung möglich. Sie nutzt die gemeinsame 15-Sekunden-Sperre für aktive Sendetests.
- Antworten werden nur bei passendem 6-Byte-Kennungspräfix dem aktiven Ziel zugeordnet. Der Parser deckt die dokumentierten Batterie-, Queue-, RF-, Paket-, Laufzeit-, Airtime-, Fehler- und Duplikatzähler inklusive optionaler neuerer Felder ab.
- Oberfläche und bewusste JSON-/CSV-Exporte kennzeichnen alle Werte als lokale Momentaufnahme. Eine Antwort ist kein dauerhafter Online-, Standort-, Weiterleitungs- oder Zustellnachweis.
- Reine Parser-, Eigentums-, Zielrollen- und Node-Korrelationsregressionen sind eingecheckt. Ohne tatsächlich ausgeführte GitHub Actions oder reale Companion-/Funkhardware wird kein Testerfolg behauptet.

## Offizielles MeshCore-SDK / HopRadar-Referenz – Kontakttelemetrie (30.10.2026)

- `SEND_TELEMETRY_REQ=39` und `TELEMETRY_RESPONSE=0x8B` sind mit vollständiger Zielauswahl, Companion-ACK, Kennungspräfix-Korrelation, Antwortzeitfenster und lokaler UI verbunden.
- Der Cayenne-LPP-Parser entspricht dem vom geprüften MIT-`meshcore.js@26193c0` tatsächlich unterstützten Teilumfang. Unbekannte Typen stoppen die Auswertung sichtbar; Rohpayload wird nicht persistiert.
- Werte bleiben browserlokal und können bewusst als JSON/CSV exportiert werden. Gemeldete GPS-Daten sind nur eine Telemetrie-Momentaufnahme und kein bestätigter aktueller Standort.
- Die Anfrage ist aktiv, einzeln bestätigt und nutzt dieselbe 15-Sekunden-Sendesperre. Ohne reale Funk- und ausgeführte GitHub-Actions-Abnahme wird kein Erfolg behauptet.

## HopRadar-Referenz – RX-Pfadradar Zeitfilter und Export (30.10.2026)

- Der vorhandene browserlokale RX-Pfadradar besitzt jetzt wählbare Zeitfenster von 15/60 Minuten sowie 6/24 Stunden.
- Weiterhin zählen ausschließlich echte lokale `LogRxData`-Ereignisse; Import- und Demodaten bleiben ausgeschlossen.
- Der bewusste CSV-Export enthält ausschließlich die aktuell sichtbaren aggregierten Hashgruppen und ist gegen Tabellenformeln abgesichert.
- Letzte Pfadhashes und lokale Präfixkandidaten bleiben ausdrücklich mögliche Zuordnungen, keine Identifikation eines Senders oder Beweis einer Funkstrecke.



## 31.10.2026 – Abschluss der zulässigen quellübergreifenden Integrationspakete

Nach dem vollständigen GitHub-Quellbauminventar wurden die Restlücken nicht als Einzelwidgets, sondern in verbundenen Datenwegen umgesetzt:

- Paket-/Routing-Audit einschließlich Hashbreiten-/Hopmatrix, Scope, Paket-/Routenprofilen, Wiederholungskandidaten, Routenkatalog, Filter und sicheren Exporten.
- Eindeutige und mehrdeutige Pfad-Nachbarauflösung, Node-Reach nach realen Observerregionen sowie pro Observer belegte RX-Punkte aus tatsächlich empfangenen signierten ADVERT-Koordinaten.
- Durchgängige Drilldowns Paket → Node/Observer/Health und Node → gespeicherter Paketbeleg; Observer-Coverage kann zu einem verifizierten Node zurückführen.
- Offizieller MeshCore-`GetNeighbours`-Datenweg bis zur kollisionssicheren lokalen Kontaktauflösung und freiwilligen HopRadar-Routenübernahme.

Die neuen Backendlisten sind zeitlich und mengenmäßig begrenzt. Karten zeigen Punkte statt angenommener Flächen; gleiche Frames oder Inhalte werden nicht als bewiesene Weiterleitung bezeichnet. Fremdcode aus GPL-/AGPL-/unlizenzierten Projekten wurde nicht in das MIT-Projekt kopiert.

Noch nicht als erfolgreich ausgeführt gelten der vollständige GitHub-CI-/MariaDB-/Frontend-/Playwright-Testlauf und reale Hardware-/Mehrbroker-/Hostingabnahmen. Draft-PR #7 bleibt offen; `main`, Produktivsysteme, Raspberry Pi und TestBot bleiben unverändert.

## Korrektur vom 31.10.2026 – LiteScope-Observer und HopRadar-Identität

Frühere Abschnitte dieses Protokolls, die eine serverseitige SHA-256-Observer-ID als vollständigen Ed25519-Public-Key behandeln, sind überholt und fachlich falsch. Korrektur gemäß `docs/VERBINDLICHE_INTEGRATIONSMATRIX_2026-10-29.md` (31.10.2026): Backend und UI vergleichen Routingpfade nur mit verifizierten öffentlichen ADVERT-Präfixen; die zentral beobachteten Knoten bleiben durch SHA-256 pseudonymisiert. `src/verifiedAdvertStations.ts` gibt deshalb keine erfundenen vollständigen Public Keys mehr zurück. Die neue `ObserverPrefixMatrix.tsx` nutzt die tatsächlich verfügbaren 1–3 Byte; für die HopRadar-Übernahme werden vollständige lokale Repeater-Public-Keys nur im Browser zu SHA-256 pseudonymisiert und exakt gegen die Observer-ID abgeglichen. Keine Funkübertragung, keine Kontaktübermittlung ans Backend. Die neu geschriebenen Tests sind noch nicht real ausgeführt.
