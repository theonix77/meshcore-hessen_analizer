# MESHCORE HESSEN ANALYZER – VOLLINTEGRATION ENDGÜLTIG VERVOLLSTÄNDIGEN

**Verbindlicher Folgeauftrag vom 31.10.2026.** Gilt zusätzlich zu `docs/CODEX_PRIORITAET_1_VOLLINTEGRATION_2026-10-30.md` und `AGENTS.md`. Der Operator verlangt **tatsächliche vollständig integrierte Funktionalität**, nicht bloße Dokumentationsfortschritte, wiederholte Bestandsaufnahmen oder vorzeitige Abschlüsse.

## 1. Verbindlicher Ausgangsstand

- Repository: `theonix77/meshcore-hessen_analizer`
- Ausschließlicher Entwicklungsbranch: `assist/observer-complete-integration-20261028`
- Draft-PR: **#7**, offen lassen, **nicht mergen**
- Zuletzt bei Auftragserstellung verifizierter Ausgangs-HEAD: `f0bfa2065f65a6a07a835a6fc71294e099c75167`. **Vor jeder Bearbeitung den dann aktuellen HEAD auf GitHub erneut prüfen.**

Die bisherige Integration aller sechs Referenzbereiche ist vorhanden und muss erhalten bleiben. Die jüngste Abschlussmeldung behauptet eine vollständige *zulässige* Codeintegration. Diese Behauptung ist jetzt **unabhängig, funktionsgenau anhand Originalquellcode und tatsächlich angeschlossener Analyzer-Funktionen zu überprüfen**.

**Keine weitere Bestandsaufnahme als Endergebnis. Tatsächlich fehlende oder unvollständige Funktionen unmittelbar programmieren.**

## 2. Sämtliche sechs Referenzbereiche abschließend vergleichen

Prüfe den tatsächlichen Originalquellcode, die Backend-Routen, Frontend-Oberflächen, Bedienabläufe und vorhandenen Dokumentationen der folgenden Referenzen:

1. **CoreScope** – `Kpa-clawbot/CoreScope`.
2. **liteScope** – `RikoDEV/litescope`.
3. **MeshCore Beacon** – `MeshCore-Beacon/beacon-server` **und** `MeshCore-Beacon/beacon-web`.
4. **Mesh Health Check** – `yellowcooln/meshcore-health-check`.
5. **Offizielle MeshCore-SDKs** – `meshcore-dev/meshcore.js`, `meshcore-dev/meshcore_py` und die relevanten offiziellen Protokollreferenzen.
6. **HopRadar** – sämtliche öffentlich nachweisbaren Funktionen und Bedienabläufe. Ohne bestätigte offene Quelllizenz **keinen fremden Quellcode kopieren**.

Das vorhandene `docs/UPSTREAM_VOLLINVENTAR_2026-10-30.md` ist ein **Ausgangspunkt, kein automatisch gültiger Vollständigkeitsnachweis**. Funktionsgruppen bis auf Unterfunktionen, API-Endpunkte, Datenmodelle, Benutzeroberflächen, Filter, Navigation und Exporte herunterbrechen. Jede Anforderung mit dem tatsächlich vorhandenen Analyzer-Code vergleichen.

Jede relevante Funktion genau einer nachvollziehbaren Kategorie zuordnen:

- Vollständig implementiert, über UI und Backend durchgängig verbunden;
- Teilweise implementiert oder nur isoliert vorhanden;
- Noch nicht implementiert;
- Durch andere konkret nachgewiesene Funktion bereits gleichwertig abgedeckt;
- Mit **konkretem Beleg** durch verbindliche Datenschutz-, Sicherheits-, Lizenz- oder technische Vorgabe ausgeschlossen.

Die Angabe „vorhanden“ in einer Integrationsmatrix genügt **nicht**. Jeder Ausschluss braucht eine benannte und nachprüfbare Grundlage; „nicht relevant“, „später“ oder „ohne weitere Prüfung ausgeschlossen“ genügen nicht. Technisch fehlende Daten dürfen aber nicht erfunden oder ohne Freigabe gesammelt werden.

## 3. ALLE verbliebenen zulässigen Integrationslücken programmieren

Jede tatsächlich fehlende Funktion vollständig **innerhalb der einen vorhandenen Anwendung** implementieren. Der Code muss Quelle → Parser/Adapter → Datenmodell → Verarbeitung/MariaDB oder lokale Verarbeitung → geschützte REST-/WebSocket-API → React-GUI → erforderliche Historie, Filter, Verknüpfung und Exporte verbinden. Erforderliche zielgerichtete Regressionstests als Code ergänzen.

**CoreScope:** Scope-Audit, RF-Diagnose, belegte Empfangsabdeckung, Node-Reach, Nachbargraphen, Routingdiagnosen, Hashkollisionen, Wiederholungskandidaten, Observer-Airtime nur bei belegbaren Messparametern, Netzstatus und Flottenauswertungen.

**liteScope:** sämtliche zulässigen Packet-, Node-, Observer-, Decoder-, Analytics-, Such-, Filter-, Live-, Karten-, Detail- und Exportabläufe.

**Beacon:** sämtliche zulässigen Traffic-, Path-, Scope-, Signal-, Mesh-, Observer-, Clock-, Routing-, Vergleichs-, Statistik- und Mehrstationenfunktionen einschließlich ihrer jeweiligen Detail- und Rücksprungwege.

**Mesh Health Check:** Testsitzungen, Testkennungen, MAC-verifizierte Empfangskorrelation, Zielobserver, Regionen, Pfadvarianten, Zeitvergleich, Signalwerte, Historie, Vergleich und Berichte.

**MeshCore-SDKs:** alle für den Analyzer zugelassenen und tatsächlich erforderlichen Companion-Protokollfunktionen, BLE/USB, Kontakte, Node-Status, Telemetrie, Binärdiagnose einschließlich `GetNeighbours`, Empfangsereignisse, Trace und Verbindungsfehlerbehandlung.

**HopRadar:** lokaler Companion, RX-Analyse, Nachbar- und Repeaterauflösung, Hop-Auswahl, Routenreihenfolge, Trace, echte Hop-/End-SNR, Karte, Verlauf, Vergleich und sichere Exporte.

Nicht bei API-Endpunkten stehen bleiben: **Jede zulässige Funktion muss über die vorgesehene Oberfläche in einem verständlichen Bedienablauf tatsächlich erreichbar sein.** Keine zweite Anwendung, keine konkurrierende Datenhaltung, keine bloßen Demo-Widgets, keine Phantom-Funkbelege.

## 4. Vollständige Verbindung der Funktionsbereiche

Prüfen, korrigieren und ergänzen:

- Paket → Node → Observer → gespeicherte Empfangsbelege;
- Paket → Routingpfad → Hashanalyse → eindeutig/mehrdeutig zugeordnete Nachbarn;
- Node → tatsächlich beobachteter Reach → Empfangsregionen → Punktkarte;
- Observer → empfangene Pakete → Signal-/Zeitverlauf;
- Health Check → Testsitzung → explizit autorisierte Observer-Empfänge → Pfadvergleich;
- Lokaler Companion → `GetNeighbours` → Repeaterauflösung → freiwillige Hop-Routenübernahme;
- Trace → passende echte Antwort → Hop-Belege → Historie → Vergleich → Export.

Backend- und Frontend-Datenmodelle, Queryfilter, Berechtigungen, Paginierung, Beschränkungen, Rücksprünge, CSV-/JSON-Exporte und Fehlerfälle zusammenhängend prüfen. Funktionen dürfen nicht ausschließlich über einen manuell aufgerufenen Endpunkt erreichbar bleiben.

## 5. Bereits erkennbare Schwachstellen gezielt mitprüfen

- **Kontaktpräfixe:** 6-Byte-Präfixe dürfen bei mehreren lokalen vollständigen Kennungen nicht fälschlich eindeutig zugeordnet werden.
- **Cayenne-LPP:** den tatsächlich unterstützten Umfang und die Formatdefinitionen der offiziellen SDKs prüfen und fehlende, für den Analyzer zugelassene Sensortypen fachlich korrekt ergänzen; bei unbekannten Typen nicht unsicher weiterdekodieren.
- **RX-Pfadradar:** sichtbare und dokumentierte Daten müssen exakt dem tatsächlich exportierten Umfang entsprechen.
- **Neue Analyseansichten:** sichere serverseitige Filter, vollständige Datenwege, Pagination, Trunkierungshinweise, korrekt begrenzte Exporte und Querverweise.
- **MariaDB:** sämtliche tatsächlich eingebundenen Migrationen, darunter 001–023, Upgrade, DDL-Teilfehler und Wiederanlauf.
- **Datenwahrheit:** keine erfundenen Funkstrecken, RF-/Airtimewerte, Standortbeweise, Live-/Onlinezustände, eindeutigen Zustellungen oder Identitäten bei Präfixkollisionen.

Nicht in eine Bugfix-Endlosschleife wechseln. **Integrationsblocker und sicherheitskritische Fehler sofort korrigieren, danach die nächste Funktion vollständig integrieren.**

## 6. Nach funktionalem Abschluss Tests und Sicherheit

Wenn keine weitere relevante Lücke übrig ist:

1. Vollständigkeit sämtlicher vorhandener Unit-, Integrations-, Datenbank-, Browser- und Regressionstests prüfen; fehlende Testfälle implementieren.
2. TypeScript/React, Go, MariaDB, REST/WebSocket, Security, Auth/Step-up, Lizenz- und Datenschutzgrenzen sowie Backup/Restore und Migrationen prüfen.
3. Windows/XAMPP- und Linux/KeyHelp-Installationspfade und ihre Dokumentation gegen tatsächlichen Code prüfen.
4. GitHub-basierte Checks nur dann als bestanden melden, wenn die einzelnen Prüfungen wirklich ausgeführt und erfolgreich abgeschlossen wurden.
5. Die bekannte GitHub-Actions-Runner-Blockade **nicht erneut zum Hauptarbeitsauftrag machen**. Jobs mit null Schritten sind keine Anwendungstests.
6. Nicht real mögliche Prüfungen, insbesondere BLE/USB-Hardware, Mehrbrokerlast, SMTP und produktives Hosting, als ausstehende **externe Abnahme** dokumentieren; keine Erfolge behaupten.

## 7. AUSSCHLIESSLICH GitHub – strikte Arbeitsregel

**Sämtliche Prüf-, Vergleichs-, Lese- und Schreibarbeiten ausschließlich mit der GitHub-Integration/GitHub-API durchführen.** Das betrifft sowohl den PR als auch Upstreamquellen.

**Verboten:** Browsernutzung zum Ausführen von Arbeitsprozessen außerhalb der GitHub-Integration; lokale Anlagen lesen, PowerShell, CMD, Shell/Terminal, lokale Git-Kommandos, Klone/Arbeitskopien, lokale Dateien, Python-, Node-, Go-, Docker-/SQL-Ausführungen, lokale Tests und Zugriffe auf Benutzer-PC oder produktive Systeme. Verlange hierfür keine Berechtigung. Ist eine bestimmte Prüfung ausschließlich lokal möglich, kennzeichne sie als offen, statt die Regel zu brechen.

Alle tatsächlichen Änderungen **direkt in PR #7** auf `assist/observer-complete-integration-20261028` committen und anhand von GitHub verifizieren. `main`, andere Branches, Server, produktive Datenbanken, Raspberry Pi und Hessen-TestBot nicht verändern. **Kein Merge, kein Force-Push; PR #7 bleibt Draft.**

Verbindlich bleiben `AGENTS.md`, die geltenden Betreiberentscheidungen vom 27.10.2026, Pflichtenheft, Masterauftrag, Integrationsmatrix und alle bisherigen Datenschutz-, Sicherheits-, Secret-, TLS-, Berechtigungs- und Lizenzgrenzen. MQTT und Observer standardmäßig deaktiviert; Aktivierung nur nach ausdrücklicher geschützter Admin-Step-up-Freigabe.

## 8. Keine erneute vorzeitige Fertigmeldung

Der Auftrag ist erst auf Codeebene abgeschlossen, wenn **jede einzelne relevante zulässige Funktion** der sechs Referenzbereiche gegen ihren Originalstand verglichen, vollständig implementiert oder **konkret begründet** ausgeschlossen ist.

Weder Commitzahl noch neue Dokumentation noch UI-Anzahl beweisen Vollständigkeit. Nach jeder Lücke Code ergänzen, durchgängig verbinden, Tests ergänzen und direkt auf GitHub committen. **Dann unmittelbar die nächste fehlende Funktion bearbeiten**, statt einen Teilabschluss als Gesamtergebnis zu präsentieren.

Wenn alle zulässigen Datenwege vollständig sind, zu den über GitHub möglichen Test-, Sicherheits- und Installationsprüfungen übergehen. Erkannte Probleme beheben und die Prüfung fortsetzen. Abschließend einen funktionsweisen Soll-Ist-Nachweis mit Originalquellen, Analyzer-Codepfaden, Commitbelegen, tatsächlich ausgeführten Tests und getrennt gekennzeichneten externen Abnahmen erstellen.

**JETZT UNMITTELBAR IM BESTEHENDEN PR #7 WEITERARBEITEN. NICHT NACH EINEM EINZELNEN MODUL ODER EINER WEITEREN ZWISCHENMELDUNG ALS FERTIG ERKLÄREN.**


## Fortgeschriebener Referenzabgleich – 28.12.2026

Die pauschale Funktionsgruppen-Zusammenfassung vom 31.10.2026 ist kein Nachweis vollständiger Unterfunktionsparität. Die erneute Quellprüfung führte zur verbindlichen [Restlückenliste](RESTLUECKEN_R1.md). Lokale RX-Hash-/Signalstatistik mit Einzelbelegen, lokale Schnellsuche, geschützte Routingdiagnose, direkte MHC-Zielauswahl und unabhängiger Ersatztest sowie zentrale Suche über tatsächliche MariaDB-Empfangsbelege wurden ergänzt. REST-02 und REST-03 sind im beschriebenen Freigabeumfang technisch geprüft. Die noch fehlenden autorisierten Scope-Deklarationsdaten, Radio-/Airtime-Parameter, verifizierten Observerstandorte, ungeklärte SDK-Polyline-Kodierung und explizite Freigabe für automatische Funkwiederholungen werden nicht als implementiert ausgegeben. Der vollständige Originalablaufvergleich und externe Abnahmen bleiben offen. [Aktueller Testnachweis](TESTS.md) und [61 gerenderte Aufnahmen](images/design-20261228/README.md).
