# Integrationsfortsetzung 29.10.2026 – tatsächlicher Code, keine Gesamtfreigabe

Ausgangspunkt: PR #7 / `bf3b3050763fe35596d8274941bec5f22b58b983`.
Entwicklungsbranch: `assist/observer-complete-integration-20261028`.
Die folgende Arbeit wurde direkt auf GitHub gespeichert. Sie ergänzt den früheren Stand und bedeutet **keinen vollständigen Funktionsparitäts- oder Release-Nachweis**.

**Zusätzlicher Stand 29.10.2026:** Der PR hat inzwischen weitere lokale Companion-Kanal-/Statistikfunktionen aus einem parallelen Codex-Lauf erhalten. Diese sind separat gegen die offizielle SDK-Referenz und Hardware zu prüfen. Mit Commit `a7d908c` wurde außerdem die Mesh-Health-Zielauswahl erweitert: Statt pauschal zehn zuletzt aktive Observer zu übernehmen, kann der Betreiber nun bis zu zehn beliebige tatsächlich zuletzt beobachtete Observer per Checkbox ausdrücklich auswählen. Kein automatischer Versand, keine Änderung der Server-Persistenz und keine MHC-Code→GroupText-Korrelation. Ergänzender Frontendtest `src/observerHealthManualSelection.test.ts`; noch nicht ausgeführt.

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
