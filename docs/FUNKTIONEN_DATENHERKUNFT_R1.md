# R1 – Herkunft und Aussagekraft lokaler Analyzerdaten

## Datenbasis und Grenzen

Der Analyzer besitzt weiterhin **keinen automatischen Observer- oder Pi-Testbot-Import**. Empfangsereignisse und Kontakte stammen ausschließlich vom im Browser verbundenen Companion oder von ausdrücklich importierten Dateien. Für R1 werden sie nicht ungefragt an das Go-Backend gesendet. Die lokalen Browserdaten benötigen keine zusätzliche MariaDB-Tabelle.

Die optionale Eigenschaft `provenance` kann in neuen lokalen Datensätzen `local`, `imported`, `derived` oder `unknown` annehmen. Vorhandene JSON-Dateien **ohne** dieses Feld bleiben im Format `version: 1` lesbar. Herkunft wird bei alten Dateien anhand des bekannten Quellentyps konservativ eingeordnet. Ein bloß behauptetes `provenance: local` in einer importierten Datei ist niemals eine Live-Bestätigung: `importRecording` und `importTests` überschreiben die Herkunft mit `imported`.

| Datensatz | Was ist belegt? | Was ist ausdrücklich nicht belegt? |
|---|---|---|
| Live-Ereignis | Empfangs-/Statusmetadaten vom lokal verbundenen Companion | Nachweis einer Zustellung an Dritte oder Reichweite |
| Importiertes Ereignis | Aus Datei geprüfte, lokal rekonstruierte Paketmetadaten | Neue Funkbeobachtung oder zuverlässige aktuelle Uhrzeit |
| Kontaktstation | Gerätekennung, Typ, ggf. Koordinaten und vom Gerät gemeldeter Beobachtungszeitpunkt | Gegenwärtige Online-Erreichbarkeit |
| Geplante Route | Vom Nutzer gewählte Repeater-Reihenfolge | Dass die Funkstrecke tatsächlich existiert |
| Geräte-ACK | Companion bestätigt lokalen Sendeauftrag | Erfolgreiche Funkübertragung bis zum Ziel |
| Bestätigter Trace | Vom lokalen Companion empfangene, korrelierte Antwort mit geprüftem Tag/Pfad | Dauerhafte Funkverbindung oder freie Hashkollisionen |
| Importierter Trace | Historisches Dateiergebnis mit Quellenkennzeichnung | Vom gegenwärtigen Gerät empfangene Antwort |
| Hash-/Routingauswertung | Aus vorhandenen Headern/Hashes abgeleitete Zuordnung | Sichere Identität bei Kollisionen oder fremde Regionseinstellungen |

## Empfangsmonitor RX-02

Zeitfenster: alle, letzte Stunde, 24 Stunden, 7 Tage und eigener Zeitraum; Quellenfilter bieten nur in den tatsächlich vorhandenen Ereignissen belegte Kategorien. Suchfelder durchsuchen ausgewählte Ereignismetadaten, **nicht** private Nachrichtentexte. Zeitstempel, die nicht parsebar oder in der Zukunft liegen, erscheinen bei `Alle Zeiten` als unbekannt und werden nicht in aktuelle Zeitfenster aufgenommen. Beim Pausieren friert ausschließlich die Ansicht ein; Live-Ereignisse gehen weiterhin in den auf 1.000 Einträge begrenzten lokalen Puffer.

**JSON und CSV exportieren ausschließlich die gerade sichtbare, gefilterte Ansicht; bei Pause ihren eingefrorenen Stand.** JSON-Metadaten können erneut importiert werden; alle reimportierten Ereignisse tragen danach `Import`/nicht live verifiziert. Legacy-Importe mit `frames` bleiben unterstützt. CSV-Zellen werden gemeinsam mit `csvField` vor typischen Formeleinleitungen geschützt, aber nicht als vollständig tabellenprogrammsicher garantiert.

## Karte NET-02 / NET-03

Typ-, Alters- und **tatsächlich vorhandene** Quellenfilter sind kombinierbar. Besteht ausschließlich ein lokaler Quelltyp, wird kein irreführendes Auswahlfeld mehrerer Quellen angezeigt. Marker können nach Kennung ausgewählt werden; fehlende Namen, Zeitwerte und Koordinaten werden offen bezeichnet.

Grün markiert lediglich einen bekannten Kontakt, grau gestrichelt eine geplante Route und blau ausschließlich einen **eindeutig zugeordneten** Abschnitt einer gespeicherten, vom Companion bestätigten Trace-Antwort. Ausgeblendete kollidierende Kontakte dürfen niemals den Anschein einer eindeutigen Zuordnung erwecken. Kein Marker und keine Linie belegt einen aktuellen Online-Status. Es erfolgen keine externen Kartenkachelabfragen.

## Tests und offene Abnahmen

Relevante Tests: `src/monitorFilters.test.ts`, `src/recordings.test.ts`, `src/mapFilters.test.ts`, `src/mapEvidence.test.ts`, `src/provenance.test.ts`, `src/storage.test.ts` sowie `tests/browser.spec.ts` (Desktop/Mobil). CI-Lauf [39426892084](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/39426892084), Commit `ca125555`: 64 Frontend-Unit-Tests, 34 Chromium-Prüfungen sowie Backend/MariaDB erfolgreich.

Das ist **keine** reale Companion-, Funk-/Hop-, SMTP-, XAMPP- oder KeyHelp-Abnahme; diese bleiben ausstehend. Die zusätzlich eingeblendete Herkunftszählung bei Routingübersichten wurde nach diesem CI-Stand ergänzt und wird separat gegengeprüft.


## DATA-03 – korrekte Empfangs- und Versionsmetadaten (20.10.2026)

Das Dashboard zählt lokal bestätigte Trace-Antworten getrennt von importierten und ungeprüften Tests. Die Empfangskurve verwendet nur lokale RX-/Advert-/Trace-Ereignisse im Zeitfenster, nicht Importe oder Statusmeldungen. SNR=0 ist ein echter möglicher Messwert, ein fehlender SNR bleibt fehlend.

Optionale Felder: firmware, protocolVersion, timeBasis, uncertainty und replyAt bei Trace-Antworten. Der lokale Zeitstempel ist die Browser-Empfangszeit und keine beglaubigte Funk-Sendezeit. Die Companion-Protokollversion ist nicht die Funkpaket-Payload-Version. Importdateien bleiben Formatversion 1; unbekannte Metadaten bleiben unbekannt. CI-Nachweis 39431580400 erfolgreich. Der neue Demo-Bereich schreibt keine NodeClient-Ereignisse und keine Testhistorie.

## NODE-03/05 und RX-06: Provenienz- und Kompatibilitätsgrenzen (21.10.2026)

Die Byte-1-Angabe der Companion-`PACKET_DEVICE_INFO`-Antwort beschreibt das **Geräteinfoformat**, nicht die Firmware-Semver und nicht eine beliebig umfassende Trace-Fähigkeitszusage. Die Geräteoberfläche zeigt dieses Format entsprechend an. Ein gesetzter Nachrichten-Pfadhash-Modus (v10+) sagt **nichts** über kompatible Trace-Pfadbreiten oder die Softwarestände fremder Repeater aus.

Trace-Fähigkeiten werden daher bei ungültigen, unbekannten und vorveröffentlichten Firmwareangaben gesperrt; selbst bei passender lokaler Firmware ist ein Funkweg **erst mit der konkreten passenden Trace-Antwort** belegt. Für die lokale Companion-Trace-Vorschau sind 1/2/4-Byte-Pfade vorgesehen; 8-Byte-Traces werden mangels belastbaren veröffentlichten End-to-End-Nachweises nicht angeboten. Der 1-/2-/3-Byte-Nachrichten-Pfadhash-Modus gehört zu einer **anderen Kodierung** als der Trace-Befehl. Referenz: https://docs.meshcore.io/companion_protocol/ und https://github.com/meshcore-dev/MeshCore/blob/main/docs/packet_format.md.

RX-06: Empfangsimporte bleiben historische, nicht live verifizierte Daten. Die sichtbaren Monitor-JSON-/CSV-Exporte enthalten ausschließlich festgelegte technische Felder, keine freien Nachrichteninhalte, fremde Geheimfelder oder durch manipulierte Ereignistypen untergeschobene private Zeichenfolgen. Rohdaten und privates Gerätmaterial werden nicht an das Backend übertragen.


## Testhistorie und RX-06 – Exporthärtung ab 21.10.2026

JSON, CSV, Diagnose-TXT und die optionale lokale Historienpersistenz nutzen eine gemeinsame datensparsame Whitelist aus `src/storage.ts`. Insbesondere werden `reply`-Zusatzfelder nicht unkontrolliert serialisiert, und freie `detail`-/`uncertainty`-Texte gehen nicht in die exportierte bzw. dauerhaft gespeicherte Version ein. Historische Dateien können weiterhin geladen werden; importierte Testergebnisse gelten danach ausnahmslos als **importiert**, nicht als erneut gemessene Funkantwort. Die freien Fehlertexte sind nach Export/Reload absichtlich nicht wiederherstellbar; der Diagnosebericht ist deshalb eine datensparsame technische Zusammenfassung, kein vollständiger Fehlerlog. Datenkonsistenz und SNR-Regressionsfälle sind ergänzt, Gesamt-CI und reale Geräteabnahme offen.
