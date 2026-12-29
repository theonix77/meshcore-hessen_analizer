# R1 – nachweisbar offene Funktionslücken und Abnahmegrenzen

Stand der Codeprüfung: 28.12.2026 (technisch geprüfter Quellcommit), Entwicklungsbranch `assist/observer-complete-integration-20261028`, Quellcommit `a144806f2700c4738453034febda84ace24dc8ac`. Diese Liste ist **kein** vollständiger Soll-Ist-Abschluss aller Upstreams. Sie ergänzt das [Pflichtenheft](Pflichtenheft.md), die [verbindliche Integrationsmatrix](VERBINDLICHE_INTEGRATIONSMATRIX_2026-10-29.md) und den [Funktionsparitätsauftrag](CODEX_FUNKTIONSPARITAET_GESAMTPRUEFUNG_2026-10-31.md). Alle sechs Referenzbereiche sind in der einen Anwendung vertreten; das ist nicht dasselbe wie vollständige Funktionsparität.


## Aktualisierung am 29.12.2026

Geografische MHC-Zielauswahl, RF-/TX-Airtime-Auswertung, mehrteiliger Scope-Audit mit zentraler Kandidatensuche und gerichtete Trace-Wiedergabe sind auf Codeebene verbunden. Die nachfolgenden historischen Prüfstände bleiben zur Nachvollziehbarkeit unverändert; für offene automatische Datenversorgung und die tatsächliche Abnahme gelten die neuen Abschnitte am Dokumentende.

## Konkrete noch offene bzw. teilweise realisierte Funktionen

| ID | Referenz, Originalbeleg | Ist im Analyzer | Noch fehlend / nächste Umsetzung | Status |
| --- | --- | --- | --- | --- |
| REST-01 | CoreScope [Scope-Audit am Quellcommit 660cbbf5](https://github.com/Kpa-clawbot/CoreScope/blob/660cbbf5ff22177dd37b81de227a04f1977655f1/public/scope-audit.js) | `ObserverSummary.tsx` / `observer_summary.go` aggregieren beobachtete Scope-/Transportcodes; `RoutingBaselinePanel.tsx` vergleicht manuell berechtigt erfasste Sollwerte mit einzelnen lokalen Paketheadern. | Autorisierte Deklarationen pro Repeater, vorläufiger Soll-Ist-Abgleich mit gespeicherten, zeitlich und eindeutig aufgelösten Flood-Pfadbelegen, zentraler begrenzter Kandidatenabruf, Suche und JSON-Export implementiert. Zentraler, vom Betreiber ausdrücklich freigegebener Deklarationskatalog implementiert. Automatische verifizierte Deklarationsquelle aus dem Funknetz und vollständige netzweite Erfassung weiterhin offen. | Teilfunktion integriert; Gesamtabnahme ausstehend |
| REST-02 | liteScope [SpotlightSearch.tsx am Quellcommit f4ac86b](https://github.com/RikoDEV/litescope/blob/f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9/frontend/src/components/SpotlightSearch.tsx) | Lokale Schnellsuche und neue nur für Admins sichtbare zentrale Schnellsuche über tatsächlich gespeicherte Empfangsbelege. Der vorhandene Backend-Filter sucht serverseitig in Paketfingerabdruck, Observer, Region, Node-Pseudonym und signaturverifizierten ADVERT-Namen; 25 Belege pro Seite mit exakten 64-Bit-Cursorn. Verknüpfungen zu bestehenden Paket-, Node- und Observer-Details; keine unbestätigten Node-Namen oder Identitätslinks. | Die Suche listet Empfangsbelege, nicht eine unabhängige vollständige Datenbank aller realen Nodes oder eine private Inhaltssuche. Gesonderte Upstream-Paritätsdetails verbleiben unter REST-08. | Implementiert und technisch geprüft (387 Unit-, 168 Browser- und 4 TLS-Integrationstests) |
| REST-03 | Mesh Health Check [Zielgruppenauswahl und Retarget-Funktionen im Original, 8ac330b8](https://github.com/yellowcooln/meshcore-health-check/blob/8ac330b8206c94d2c5d5d0836939cf30207a283e/public/app.js) (`sessionCanRetarget`, `scheduleSessionRetarget`, `renderRegionFilter`) | Der vorhandene geschützte `ObserverHealthTargets.tsx`-Katalog ist jetzt auch direkt in `MHCSessionPanel.tsx` integriert: Zeitfenster, Region, Auswahl bis zehn und ausdrückliche Übernahme in die HMAC-Ziele. Für einen laut letztem Bericht laufenden Test ohne Empfang lässt sich ein unabhängiger Ersatztest mit übernommenen, editierbaren Zielen vorbereiten. Schlüssel, Zustimmung und Step-up sind erneut erforderlich; der alte Test und seine Belege bleiben unverändert. | Kein vertrauenswürdiger geografischer Standortkatalog (REST-05). Die bisherige Sitzung bleibt bis zum Ablauf oder ausdrücklichem Stop weiter aktiv und kann nach der letzten Abfrage Empfänge erhalten; die UI behauptet keinen atomaren Wechsel oder nachträgliche Änderung. Das Original ruft createSession() auf. Ein gegebenenfalls verlangter atomarer Stopp-und-Neustart wäre eine gesonderte Serveroperation mit Race-/Audit-Prüfung. | Zielauswahl und unabhängiger Ersatztest implementiert; vollständige Browserregression bestanden (52351838815) |
| REST-04 | CoreScope/Beacon – Observer-Airtime/RF-Presets, Relay-Airtime, Radio-Parameter (inventarisiert in [UPSTREAM_VOLLINVENTAR](UPSTREAM_VOLLINVENTAR_2026-10-30.md)) | Lokale Companion-Radio- und Paketzähler vorhanden; zentrale RF-Empfangswerte und öffentliche Header getrennt. | Geschützter RF-/TX-Airtime-Flottenvergleich mit separat bestätigten, temporär lokalen Messdaten, Profilfiltern und JSON-Export implementiert. Zentrale verschlüsselte Verwaltung autorisierter Messkataloge implementiert; ohne verlässliche Observer-Radio-/TX-Zählerdaten keine automatische Befüllung aus dem Funknetz. | Teilfunktion integriert; automatische Datenquelle offen |
| REST-05 | CoreScope/liteScope/Beacon – direkte Funklinks, Entfernung, Abdeckungskarten; MHC nahe Observer und Regionwahl (Original [app.js](https://github.com/yellowcooln/meshcore-health-check/blob/8ac330b8206c94d2c5d5d0836939cf30207a283e/public/app.js): `renderNearbySelection`, `renderObserverMap`) | Belegte Stationspunkte, abstrahierte Pfadfolge, Observer-Reach und Empfangsregionen. | Geschützter geografischer Standortimport, exakte Kandidatenverknüpfung, Luftlinie, Umkreis, Punktkarte und Übernahme bis zehn Observer implementiert. Zentraler geschützter Betreiberkatalog implementiert; reale freigegebene Standortdaten und automatische Befüllung aus einer verifizierten Standortquelle fehlen. | Teilfunktion integriert; tatsächliche Datengrundlage offen |
| REST-06 | Offizielle SDKs [Cayenne-LPP am Quellcommit 26193c05](https://github.com/meshcore-dev/meshcore.js/blob/26193c059fcd1d0524f1ad5b19fd88287ecc5c61/src/cayenne_lpp.js) | `localTelemetry.ts` dekodiert die tatsächlich vom Original geparsten Typen und weitere dort definierte feste Typen. | Typ 240 (Polyline) ist im Original zwar als Konstante beschrieben, aber nicht im dortigen Parser implementiert. Variable Kodierung und Zulässigkeit von Standortverläufen sind gesondert zu prüfen; bis dahin bewusst unsupported statt fehlerhafter Dekodierung. Keine Behauptung vollständiger Parität mit jeder Firmware oder Erweiterung. | Protokoll-/Datenschutzprüfung offen |
| REST-07 | HOP-15 im Pflichtenheft – optionale automatisierte Wiederholung | Einzeltest mit expliziter Bestätigung, gemeinsamer Sendesperre und History/Compare. | Keine automatisch wiederholten Funkübertragungen implementiert. Ein begrenzter Wiederholmodus wäre eine eigenständige Funkaktionsfreigabe und müsste gegen die bindende Einzeltestregel, Sendelimits und reale Firmware geprüft werden. Keine automatische Sendung als Nebenwirkung einer Analyse. | Option nicht umgesetzt |
| REST-08 | HopRadar/alle Referenzen | Lokaler Hop-/Trace-/RX-Datenweg, RF-Statistik, Karte, Vergleich, Exporte; geschützte Zentralfunktionen, neue ROUTE-07-Diagnose. | Vollständigen Originalablaufvergleich bis auf einzelne Bedienfunktionen, Fallbacks, Filter, Querverbindungen und Exportgrenzen weiterführen. Bisherige Tests und die Modulanzahl reichen dafür nicht; kein frei kopierbarer HopRadar-Code nachgewiesen. | Gesamtparität nicht bestätigt |

## Bewusst nicht freigegebene Funktionen – keine versteckte Implementierung

- Öffentliche Observer-/MQTT-Konfiguration, öffentliche MHC-Freigabelinks und Serverentschlüsselung privater Kanaltexte, Rohdaten oder privater Schlüssel sind gemäß [Betreibervorgaben](VERBINDLICHE_BETREIBERVORGABEN_2026-10-27.md) nicht freigegeben.
- Geschätzte Repeaterstandorte oder angebliche RF-Links aus Pfad-Hashes sind nicht zulässig. Keine Wiederholung der ohnehin vorhandenen Netz-/Reichweiten-/Geländeplanung.
- Kein Eingriff am produktiven Raspberry Pi oder Hessen-TestBot; die spätere Gateway-Integration ist nach [Entwicklungsfreigabe](UMSETZUNGSFREIGABE.md) zurückgestellt. Produktive Freischaltung von MQTT/Observer nur durch Betreiber im geschützten Adminbereich.
- GPL-/AGPL-/nicht lizenzierter Fremdcode wird nicht ungeprüft zusammengeführt. Funktionslücken sind, soweit erlaubt, mit kompatiblen Bausteinen oder eigener Implementierung zu schließen.

## Externe Abnahmen (getrennt von Code-Funktionslücken)

- Reale USB-/BLE-Companion-Geräte, Firmwareversionen, Funkantworten, Hop-SNR und lokale Sendebeschränkung.
- Echte SMTP-/E-Mail-OTP-Zustellung und Betreiber-Recovery unter Zielbedingungen.
- Produktive Mehrbroker-/Observerlast, Datenaufbewahrung und Fehler-/Wiederanlaufverhalten unter realer Last.
- Tatsächliche XAMPP-/KeyHelp-Installation mit Apache HTTPS/WebSocket, Zielsystemberechtigungen und realer Datenbank.
- Vollständige manuelle visuelle Abnahme aller Ansichten und unterstützten Bildschirmgrößen sowie vollständiger Quellen-/Pflichtenheft-Paritätsnachweis.

**Weiterarbeitsregel:** REST-02 (zentrale geschützte Suche) und REST-03 (Zielkatalog und unabhängiger Ersatztest) sind im technisch geprüften Stand implementiert. Die tatsächliche Gesamtparität und externe Abnahme bleiben offen.  REST-01, REST-04 und REST-05 benötigen eine tatsächlich zulässige Datengrundlage; Funktionen ohne reale Daten dürfen nicht als verifiziert ausgegeben werden.

## Weiterarbeit am 28.12.2026

- Bestehende Scope-Aggregation und lokalen Routing-Soll-Ist-Vergleich eingelesen.
- Commit `c03be8f7eecb08b771186475b41f7574004897d6`: `src/ObserverSummary.tsx` um kombinierbare Suche nach Scope-Zustand, Transportcode und Routingtyp sowie Trefferanzeige erweitert. Der bestehende Audit-CSV-Export verwendet die gefilterten Scope-Profile. Eigenimplementierung ohne Fremdcodeübernahme.
- REST-01 bleibt teilweise offen: autorisierte deklarierte Konfiguration und verifizierte Repeater-Zuordnung fehlen weiterhin. Die Suche erfasst nur geladene, gegebenenfalls begrenzte Aggregate.
- Build, Browserregression und visuelle Abnahme für diesen neuen Commit noch nicht ausgeführt; frühere Testergebnisse gelten nicht als Nachweis für die Änderung.

### Weitere Umsetzung: lokaler Routing-Mehrfachvergleich

- `fee164a04511c982bf21dbff60b8df57f780400a`: Mehrfachauswertung ausdrücklich ausgewählter Paketbeobachtungen mit getrennten Ergebniszahlen und bestehenden Herkunfts-/Datenschutzgrenzen.
- `762c1a543d0af8ad1b60ad138160ec8717b7cab9`: Unit-Testfälle für Ergebniszahlen, ungültige Header, leere Auswahl und Ausschluss privater Texte ergänzt.
- `dc80d733ad13a08a4a0cb9b962336182939a799e`: Integration in RoutingBaselinePanel mit Mehrfachauswahl, Ergebnisübersicht, Zurücksetzen und lokalem JSON-Export. Nur im aktuellen Filter verfügbare Beobachtungen werden ausgewertet.
- Eigenimplementierung; keine Fremdcodeübernahme, keine Serverübertragung, keine Funkaktion. Keine automatische Repeater-Zuordnung. REST-01 bleibt teilweise offen, insbesondere zentrale deklarierte Konfiguration und verifizierte Zuordnung.
- Build, Testausführung und visuelle Prüfung stehen für diese Änderungen noch aus.

### Weitere Umsetzung: MHC-Zielkatalog

- `f8e4e352bb1a2651b489a3b6c37eb18678a82bf8`: Suche nach Observer-Kennung, Sortierung nach Beobachtungszeit, Empfangsanzahl oder Kennung, sichtbare und ausgeblendete Auswahlzahlen sowie Rücksetzen der Auswahl in `ObserverHealthTargets.tsx`. Auswahl bleibt explizit und auf zehn begrenzt; Suche wirkt nur auf die höchstens 50 geladenen Kandidaten. Keine geografische Zuordnung oder automatische Funkaktion. Eigenimplementierung.
- Build, Regressionstest und visuelle Abnahme ausstehend; REST-05 bleibt offen.

### Designweiterentwicklung

- `02467334fb5dd9a8715c0d1abd187b17d269ee20`: gemeinsames Stylesheet `src/style.css` für beide bestehenden Themes weiterentwickelt. Markenakzent, Überschriftenhierarchie, kompaktere Filter und Kennzahlen, Tabellen, Mehrfachauswahl, dunkle Karten-Tooltips sowie responsive Desktop-/Mobilabstände angepasst.
- Gestaltungsziel: professionelle technische Arbeitsoberfläche mit vorhandener MeshCore-Hessen-Farbpalette, ohne dekorative Effekte oder neue externe UI-Abhängigkeiten. Keine Änderung der Berechtigungen oder Fachlogik.
- Visuelle Abnahme, Kontrastprüfung im gerenderten Kontext, Browserregression und aktuelle Screenshots für README noch ausstehend. CSS-Commit allein ist kein Nachweis einer vollständigen Designabnahme.

### Navigation und Live-Karten-Design

- `c7cbf48b2cf38a0d0091f24390b84db4d9463e9e`: [Designvorgaben](DESIGNVORGABEN_ANALYZER.md) mit Betreiberreferenz pyMC:Console und Live-Hop-Karten-Sollumfang hinterlegt.
- `db4e7d2ebf4073a8925056b4bd936342283fe075`: kompakte Navigation mit grüner aktiver Umrandung und Statusbereich.
- `224a92f9110293418eb28bafd78bfcdd50b3c808`, `d3aa4bd8a36aebe4bc12526e322d5c7d4b7e7ae1`: lokale Trace-Karte mit grünen statt blauen belegten Abschnitten, aktualisierter Legende und themeabhängigem dezentem Leuchteffekt. Keine Live-Animation implementiert, keine Änderung der Belegprüfung.
- Build, Browser-Tests, visuelle Abnahme, Logo/Versionsintegration und vollständige Live-Hop-Animation weiterhin offen.

### Weitere Kartenintegration

- `95dd104948edf05c798f4dfc64205339a371efd6`: Auswahl einzelner validierter historischer Trace-Antworten auf der bestehenden Stationskarte. Keine automatische Funkaktion, keine neuen Standortannahmen.
- `82b5dd1f54b1108ea06d488e4cca43edf00052fa`: statische Hervorhebung ausgewählter Trace-Abschnitte in beiden Themes.
- Live-Animation, zeitgetreue Wiedergabe, Browser-/Buildprüfung und visuelle Abnahme weiterhin offen. Logo-Dateien vom Betreiber bereitgestellt, binärer Transfer ins Repository noch nicht erfolgt.


### 29.12.2026 – geografische MHC-Zielauswahl (REST-05)

- Originalabläufe `renderNearbySelection`, `selectNearbyObservers` und `renderObserverMap` aus Mesh Health Check, festgeschriebener Commit `8ac330b8`, erneut geprüft. Eigenimplementierung, keine Kopie unlizenzierter Quellen.
- Im vorhandenen geschützten Zielkatalog: ausdrücklich autorisierter temporärer JSON-Standortkatalog mit exakter Observer-Kennung, numerischen Koordinaten, Herkunft und Prüfdatum; eindeutige IDs, Größen- und Datumsgrenzen. Nur exakte Übereinstimmungen mit realen geladenen Empfangskandidaten (maximal 50) werden verwendet. Bezugsort und Umkreis manuell wählbar, Großkreisentfernung berechnet, Punktkarte ohne externe Kartenanfragen und Tabelle mit Herkunft. Ein gesonderter Klick markiert bis zu zehn nächste Observer; bestehende Auswahl, Übernahme, Admin-Step-up und Sendegrenzen bleiben erhalten.
- Standortdaten bleiben im Komponenten-Arbeitsspeicher; keine Speicherung, keine automatische Standortbestimmung, keine Serverübertragung oder neue öffentliche Route. Nur die ausdrücklich übernommenen Observer-IDs gelangen ins vorhandene MHC-Formular. Standortbestätigung durch Betreiber, keine unabhängige Verifizierung oder Funkreichweitenbestimmung durch Software.
- REST-05: geografischer Auswahl-/Vergleichsablauf für eine freigegebene lokale Datengrundlage implementiert; zentraler automatisch befüllter Standortkatalog und tatsächliche Betreiberstandorte bleiben offen. Unit-Regressionen ergänzt; Ausführung und visuelle Prüfung ausstehend.


### 29.12.2026 – RF- und TX-Airtime-Flottenvergleich (REST-04)

- Original CoreScope `public/rf-params.js` (deklarierte Frequenz/BW/SF/CR) und `public/observer-airtime.js` (gemessener TX-Anteil) am Commit `660cbbf5` erneut geprüft. Eigene Implementierung ohne GPL-Codeübernahme. Keine geschätzte Sendezeit aus Empfangsanzahl, Paketgröße, RSSI oder SNR.
- Geschützte Observer-Netzwerkanalyse um RF-Messwertimport im Browser-Arbeitsspeicher erweitert: eindeutige exakt geladene Observer-Kennung, Quelle, abgeschlossenes UTC-Messintervall, Frequenz/BW/SF/CR und optionale gemessene TX-Airtime in ms. Werte- und Zeitvalidierung; explizite Berechtigungsbestätigung, gefilterte Tabelle, Profilfilter, Observer-Detailverknüpfung und lokaler expliziter JSON-Export. Nur bei tatsächlich angegebener TX-Messung wird deren Zeitanteil berechnet; fehlende Werte bleiben unbekannt. Keine Speicherung, Serverübertragung, Funkkonfigurationsänderung, gesetzliche Duty-Cycle-Prüfung oder automatische Messwertbeschaffung.
- REST-04: RF-/Airtime-Auswertungsablauf mit freigegebenen extern erhobenen Daten implementiert; zentral automatisierter Import von belegten Radio-Presets und TX-Zählerdaten weiterhin offen. Keine realen Operator-Messwerte mitgeliefert. Unit-Regressionen eingecheckt, GitHub-Ausführung ausstehend.


### 29.12.2026 – Scope-Soll-Ist-Auswertung mehrerer Repeater (REST-01)

- CoreScope `public/scope-audit.js` am festgehaltenen Commit `660cbbf5` erneut geprüft: deklarierte Regions-/Wildcard-Konfiguration, Vergleichsfenster, fehlende/undeclared Scope-Belege. Unabhängige Eigenimplementierung gemäß MIT-Projektentscheidung.
- Geschützte gemeinsame Observer-Analyse bietet einen temporären autorisierten Deklarationskatalog mit vollständigen SHA-256-Node-Pseudonymen, Quelle, Deklarationszeit, erwarteten Hex-Transportcodes, Wildcard und ausdrücklich ausgewählten exakten MariaDB-Empfangs-IDs. Keine Regionsnamen aus Codes abgeleitet. Bis zu 20 Repeater und insgesamt 20 unterschiedliche Belege, nur bestehende geschützte Einzelbeleg-API; kein neuer öffentlicher Endpunkt, kein Rohdatenzugriff und keine Veränderung an Funkgeräten oder DB. Auswertung nur bei dokumentierter eindeutiger Präfixzuordnung, vollständigem Auflösungskatalog, passender Protokollversion und Zeitfenster nach Deklaration. Flood/Transport-Flood getrennt; abweichende oder ausbleibende Beobachtung ist kein Beweis falscher Repeater-Konfiguration. Suche, Prüfhinweisfilter, Detailverknüpfungen und lokaler JSON-Export integriert. Unit-Regressionen ergänzt. Automatische netzweite Erfassung verifizierter deklarierter Konfiguration fehlt weiterhin; keine vollständige Weiterleitungs-/Scope-Parität behauptet.
- Zwischenprüfung: R1-Verification `52450660933` und `52450975696`: Frontend/XAMPP-Build bestanden, alle sechs neuen Geo-/RF-Unit-Tests bestanden. Vorhandene `ObserverHealthChecks.integration.test.ts` konnte wegen Leaflets Window-Zugriff beim Modulimport nicht geladen werden. Ursache behoben: Leaflet erst beim Mount der geografischen Karte importieren, sauber bei Unmount freigeben. Erneute vollständige CI erforderlich. Beide Backendjobs (Go-Race/Vet/govulncheck/MariaDB-Backup/Restore) bestanden. Erste Designläufe erfolgreich, neue optionale Ansichten noch nicht manuell visuell abgenommen.


### 29.12.2026 – gerichtete Trace-Wiedergabe (HopRadar / Kartenanforderung)

- `traceReplay.ts` teilt die bestehende tatsächliche Trace-Validierung und vollständige Kontaktauflösung; nur benachbarte, eindeutige, sichtbare Standortpaare, keine Überbrückung fehlender Koordinaten oder Hashkollisionen. Importierte Resultate, Timeouts und ACKs bleiben ohne bestätigte Linie.
- Bestehende Leaflet-Karte mit gesonderter Wiedergabeebene, grünem gerichteten Impuls, markiertem Abschnitt, Pause/Weiter/Zurück, drei rein visuellen Animationsdauern, automatischer Auswahl und Rekonstruktion einer neu tatsächlich empfangenen bestätigten Trace-Antwort sowie Beachtung reduzierter Bewegung. Keine Funkaktion, keine Echtzeit-Timingbehauptung und keine neuen externen Kartenanfragen. Unit-Regressionen ergänzt; Build/Browser-/visuelle Abnahme ausstehend.


### 29.12.2026 – Browserregressionen der neuen Module

- MHC-Geokatalog im bestehenden vollständigen Start-/Ersatztest-Browserablauf: Berechtigung vor Übernahme, exakter Kandidatenabgleich, Entfernung, Punktkarte, ausdrückliche Auswahl ohne Teststart und Beibehaltung der bisherigen Step-up-/Stop-Verifikation. RF-Auswertung: gemessene versus fehlende TX-Werte, exakter Filter, lokaler JSON-Export. Scope-Audit: geschützte Einzelbeleg-API, Abweichung, Export. Hop-Wiedergabe: synthetischer Web-Serial-Companion mit korrektem Trace-Tag, zwei Kontakten, zugehöriger Antwort, automatischer Wiedergabe, Pause/Schrittwechsel und reduzierter Bewegung, ohne echten Funk. Neue Screenshots in beiden Themes als Testartefakte vorgesehen, keine Sichtabnahme vor Ausführung.
- Zwischenprüfung des Scope-Commits `95aac209`: Frontend/XAMPP-Build und Unit-Suite erfolgreich (Leaflet-Importkorrektur bestätigt), Go-/MariaDB-Prüfung erfolgreich. Browser- und Compose-TLS-Jobs wurden durch den Folgecommit abgebrochen, keine vollständige Abnahme behauptet. Map-Commit `e298fa3f`: Build und Unit-Suite erfolgreich; erneute vollständige CI für die Browserregressionen erforderlich.


### 29.12.2026 – zentrale Scope-Kandidatensuche

- Korrektur nach Abgleich mit `backend/observer_ingest.go`: zentral gespeichert ist MeshCore-Header-Versionsfeld **0** für das unterstützte Format (lokale TypeScript-Anzeige Version 1). Zentrale TRACE-Pakete Typ 9 besitzen gespeicherte TRACE-Payload-Pfade statt gewöhnlicher Routingpfade, deshalb ausgeschlossen. Unit-/Browser-Fixtures angepasst.
- Neuer ausschließlich admin-geschützter lesender Endpunkt `GET /api/admin/observer/scope-candidates`: exakt verifizierte SHA-256-Node-Identität → separat gespeicherter signaturgeprüfter öffentlicher ADVERT-Präfix eines Repeaters → begrenzte MariaDB-Suche nach passenden Flood-Pfadtokens nach Deklarationszeit und innerhalb des gewählten Zeitfensters. Gebundene SQL-Parameter, sechs Sekunden Timeout, maximal 20 Belege, Trunkierungskennzeichnung. Ergebnisse sind ausschließlich Kandidaten, erst die bestehende historische Einzelbelegprüfung kann eine eindeutige Präfixzuordnung bestätigen. Keine Anforderung unfreigegebener Funk-/Konfigurationsdaten.
- Im vorhandenen Scope-Audit löst eine leere explizite Belegliste die Kandidatensuche aus, mit maximal 20 Belegen insgesamt über alle Deklarationen. Begrenzung, fehlende Kandidaten und Vergleichsstatus sichtbar, JSON-Export dokumentiert Suchgrundlage. Neue Go-/MariaDB- und Rollenregressionen hinzugefügt. Weiterhin keine automatische Regions-/Wildcard-Deklarationsquelle und kein Weiterleitungsbeweis; der begrenzte Audit ist keine vollständige netzweite Erfassung.


### 29.12.2026 – Browser-Zwischenprüfung und Korrekturen

R1-Verifikation `52452316969` für `cfccff03`: 400/400 Unit-Tests (90 Dateien), Frontend-/XAMPP-Build, Go-Race/Vet/govulncheck/MariaDB-Backup/Restore und Compose-TLS erfolgreich. 171/174 reguläre Browserprüfungen erfolgreich; zwei ältere ROUTE-05-Tests verwendeten einen ungenauen Export-Button-Selektor (Einzel- und Mehrfachvergleich), ein mobiler Replay-Test traf den kurzlebigen Pause-Zustand nicht mehr. Die Einzelvergleichsauswahl verwendet jetzt den exakt bezeichneten Export, Replay-Steuerung einen stabilen zugänglichen Namen und `aria-pressed`; Regression prüft laufende oder bereits korrekt abgeschlossene automatische Rekonstruktion sowie Pause und Schrittauswahl. Kein Test übersprungen; erneuter Gesamtprüflauf nötig. Designworkflow erfolgreich, keine manuelle Sichtprüfung behauptet.


### Erneuter Protokollabgleich REST-06

Die offizielle Firmware `meshcore-dev/MeshCore@0ec908371c9e3e6c9244edff323990cfcf794a88`, [LPPDataHelpers.h](https://github.com/meshcore-dev/MeshCore/blob/0ec908371c9e3e6c9244edff323990cfcf794a88/src/helpers/sensors/LPPDataHelpers.h), definiert Polyline 240 und beschreibt nur die Mindestgröße acht Byte (ausdrückliches TODO), ohne variablen Decoder/Writer. Auch der [offizielle JS-SDK-Parser](https://github.com/meshcore-dev/meshcore.js/blob/af77cb02e7e089ec0ac9258a069a8fa2457b2255/src/cayenne_lpp.js) enthält nur die Konstante. Delta-Kodierung, Reihenfolge und Abgrenzung weiterer Daten sind damit nicht zuverlässig bewiesen. Bestehende sichere Unsupported-Behandlung bleibt erhalten. REST-07: manuelle Einzelbestätigung bleibt verbindlich, optionale automatische Funkwiederholung nicht implementiert. Kein Eingriff am Produktivsystem.


Weitere Zwischenprüfung Quellcommit `9c668f0d`, R1-Lauf `52452955158`: 400 Unit-Tests, Build, Go/MariaDB und Compose-TLS grün. Browser- und Paketworkflow scheiterten weiterhin am neuen synthetischen Trace-Fixture (vor Versand deaktivierter Button bzw. nach Antwort noch deaktivierte Wiedergabe). Zusätzliche explizite Testprüfungen für Bewegungspräferenz, beide geladenen Koordinaten, gültige Route, einzelne Funkbestätigung, Folgeauswahl und tatsächliche Layer ergänzen die Regression; keine Lockerung von Geräte-, Pfad- oder Sendesperren. Scope-JSON-Export begrenzt Kandidatenhinweise zusätzlich auf die sichtbaren Repeater; RF-Detailverknüpfung übernimmt den aktuell gewählten Regionsfilter statt bei mehreren Regionen beliebig die erste Gruppe zu öffnen.


### 29.12.2026 – Korrektur tatsächlicher Mehrfachroutenauswahl

Vorabpaket-Lauf `52453708653`: 172/174 Browserprüfungen erfolgreich; neue Desktop-/Mobilregression konnte unmittelbar nach zwei nacheinander gewählten Repeatern keine Zweierroute bestätigen. Im kontrollierten, nach der Auswahl sofort zurückgesetzten Repeater-Select war der Zugriff auf `e.target.value` in den verzögerten React-State-Updater verschoben. Auswahlwert wird jetzt synchron kopiert; leere, nicht lokal bekannte und doppelte Auswahl wird nicht übernommen. Browserregression prüft bereits nach der ersten Auswahl exakt den Routenzähler und weiterhin die zweite Station, Vorprüfung, bestätigte Antwort sowie Wiedergabe. Erneute technische Prüfung erforderlich; keine Funk-/Validierungssperre gelockert.

Weiterer Paketlauf `52454222988`: 400 Unit-Tests, 172/174 Browserprüfungen. Beide neuen Browserabläufe blieben bei 0 Ziel-Repeatern trotz programmgesteuerter Select-Auswahl. Der kontrollierte Select übernimmt jetzt sowohl native Input- als auch Change-Ereignisse synchron und dedupliziert Auswahlwerte; die neue Regression wartet auf die vollständige Kontaktliste und nutzt tatsächliche Tastaturbedienung. Bestehende SelectOption- und Kartenregressionen bleiben unverändert. Nächster Prüflauf erforderlich.


### 29.12.2026 – zentraler freigegebener Analysedatenkatalog (REST-01, REST-04, REST-05)

- CoreScope-Originale `public/scope-audit.js`, `public/rf-params.js`, `public/observer-airtime.js` und `cmd/ingestor/observer_radios.go` am festgehaltenen Commit `660cbbf5` erneut verglichen (GPL-3.0; keine Quellcodeübernahme). Das Original benötigt separat erfasste Regionslisten, Funkparameter und TX-Messreihen. Der vorhandene Analyzer verarbeitet absichtlich nur autorisierte Paketmetadaten, keine MQTT-Status-/Metrics-Nachrichten.
- Neue zentrale, optional und ausschließlich im vollständig geschützten Adminbereich verwaltete Kataloge für Scope-Deklarationen, RF-/TX-Intervalle und verifizierte Observerstandorte. MariaDB-Migration 024 mit zusätzlicher Schema-/Primärschlüsselprüfung; keine historische Migration geändert. AES-GCM mit separater kontextgebundener Authentifizierung, konfiguriertem Serverkey, zufälligem Nonce und 1–30 Tagen expliziter Speicherdauer; abgelaufene Daten nicht mehr lesbar, Löschung beim Serverstart und stündlich, gesonderte bestätigte manuelle Löschung möglich. Nur exakte gegen die aktuelle Observer-Allowlist oder verifizierte Repeater-ADVERTs geprüfte Kennungen. Geschützte HTTPS-GET/PUT, Adminrolle, CSRF, Rate-Limits, Einmal-Step-up, Revisionskonfliktprüfung und transaktionales Audit; keine Klartextdaten in Mutationsergebnissen/Audit. Kein neuer MQTT-Topic, kein externes Paket, keine Aktivierung oder Funkaktion. Keine produktiven Daten eingetragen.
- Gemeinsame React-Adminverwaltung und ausdrücklicher Abruf der zentral freigegebenen Kataloge in den bestehenden Scope-, RF- und MHC-Ansichten, ohne die lokalen Importoptionen zu entfernen. Zentraler, wiederverwendbarer Datenbestand implementiert; automatisch vom realen Funknetz bezogene Deklarationen, Radio-/TX-Zähler und Standortdaten weiterhin nicht vorhanden. Keine Behauptung, eine Betreiberdeklaration beweise tatsächliche Weiterleitung, Standort oder Airtime.
- Go-/MariaDB-, Verschlüsselungs-, RBAC-/Step-up-/CSRF-, Validierungs-, Lösch-/Ablauf- und Revisionsregressionen, TypeScript-Tests sowie Browserablauf Verwaltung → geschützter Katalog → RF-Auswertung ergänzt. Ausführung auf diesem Commit noch ausstehend.

Zwischenprüfung `4955306a` (R1-Lauf `52464381336`): Go-Race, Vet, Sicherheitsprüfung und Build bestanden; Backup und Wiederherstellung erzeugten nachweislich jeweils 19 Tabellen in Schema 24. Der abschließende CI-Gate erwartete noch die historische Version 23 und bewertete deshalb den Job als Fehler. Gate auf die additive Migration 024 aktualisiert, einschließlich expliziter Prüfung der neuen Katalogtabelle in der wiederhergestellten Testdatenbank. Keine Datenbankmigration oder Sicherheitsprüfung entfernt.

### 29.12.2026 – optionaler Browserstandort für MHC-Zielauswahl

Original-Funktionsabgleich: Mesh Health Check `public/app.js::requestNearbyLocation` am dokumentierten Commit `8ac330b8` verwendet ausdrücklich ausgelöste Browser-Geolokalisierung und behandelt ungenaue/fehlende Ergebnisse. Independente Umsetzung in bestehender `ObserverGeoTargets`: einmaliger Klick, HTTPS/Browser-Erkennung, 10-Sekunden-Timeout, verwerfbare späte Antworten, Koordinaten und gemeldete Genauigkeit ausschließlich im lokalen UI; manuelle Eingabe weiterhin möglich. Keine Übernahme oder Übertragung des eigenen Standorts an den Server, keine automatische Zielbestätigung oder Funkaktion. Synthetisch erteilte Browserberechtigung und Standortregression in Desktop/Mobil ergänzt. Keine Originalcodekopie, keine echte Benutzerposition im Test.

Zwischenprüfung Vorabpaket-Lauf `52464381265`: 402/402 Unit-Tests, 174/176 Browserprüfungen. Beide neuen Katalogabläufe erreichten die geöffnete Verwaltung, konnten aber den Katalogtyp-Select über den exakten, impliziten Labeltext nicht finden. Dem Feld wurde ein eindeutiger zugänglicher Name gegeben und die Regression entsprechend an das tatsächliche Control gebunden. Keine Prüfungen übersprungen; erneuter Gesamtlauf erforderlich.


### 29.12.2026 – erfolgreicher Gesamttest des integrierten Analysestands

Quellcommit `5617b3f51743a36ac37b1fd707f3356d2c5db47a`, [R1-Verifikation](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52465055175): 402/402 Unit-Tests (91 Testdateien), 176/176 Desktop-/Mobil-Browserprüfungen, 4/4 Compose-TLS-Browserprüfungen, Go-Race, Vet, MariaDB sowie Frontend-/XAMPP-Build bestanden. Go-Sicherheitsprüfung meldet keine bekannten Schwachstellen; npm-Audit meldet 0. Isolierter Backup/Restore ergab jeweils 19 Tabellen und Schema 24; die neue Katalogtabelle wurde im Restore explizit geprüft. [Designworkflow](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52465055176) erfolgreich: 61 Screenshots mit synthetischen Testdaten. Die vollständige manuelle visuelle, reale Funkhardware- und produktive Serverabnahme ist nicht nachgewiesen. Der Folgecommit erweitert nur die Dokumentation und den Designworkflow zur Aufnahme der bereits im grünen Browserlauf gerenderten RF-/Scope-/Katalog-/Geo-/Trace-Ansichten.

Zusätzlicher Originalabgleich: CoreScope `cmd/ingestor/main.go` am festgehaltenen Commit `660cbbf5` weist ausdrücklich darauf hin, dass der MQTT-Nachbarreport nicht authentifiziert ist und beliebige Publisher fremde Schlüssel angeben können. Automatisches Vertrauen in `neighbors`- oder retained Statusberichte würde die Voraussetzungen des Scope-Audits verletzen. RF-Zähler aus Statusmeldungen benötigen eine freigegebene, frisch und eindeutig zugeordnete Datenquelle; keine verdeckte Erweiterung der MQTT-Abonnements. Zentraler, explizit autorisierter Katalog als nutzbarer Datenweg implementiert, vollständige automatische Erhebung nicht als erledigt deklariert.

Der [Vorabpaket-Lauf 52465055167](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52465055167) für `5617b3f5` ist ebenfalls erfolgreich. Fünf ZIP-Archive für Linux-/Windows-Backend, KeyHelp-Frontend sowie XAMPP-Standard und bestehenden XAMPP-Ordner; alle fünf SHA-256-Prüfsummen erfolgreich verifiziert. [Installationspakete](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52465055167/artifacts/18121466699) (GitHub-Artefakt, befristet verfügbar). Kein Produktionsdeployment.

### 29.12.2026 – Erweiterung des HopRadar-Kartenablaufs und der Navigation

REST-08/Design: vorhandene `traceReplay.ts`-Validierung und `TraceComparisonPanel` werden direkt wiederverwendet. `Map.tsx` ergänzt eine explizite parallele Vergleichsauswahl aus bis zu drei gültigen lokalen Antworten, unterscheidbare Linienmuster, abschnittsbezogene anklickbare Details und Tastaturbedienung sowie den bereits vorhandenen numerischen SNR-Vergleich für genau zwei Antworten. Der bewegte Impuls zeigt die belegte Abschnittsnummer; kein erfundener RSSI, keine neue Funkübertragung. `SidebarStatus.tsx` stellt nur die bereits gelesenen Werte des aktuell verbundenen Companions mit Zeitstand dar. Version aus dem tatsächlichen Paketmanifest; keine Ersatzlogos. Neue Unit-/Browser-/Tablet-Renderprüfungen eingecheckt, aktuelle Ausführung noch nicht bestätigt. Keine Erweiterung von MQTT-Abonnements, keine Lockerung von Sicherheits- oder Lizenzgrenzen.
