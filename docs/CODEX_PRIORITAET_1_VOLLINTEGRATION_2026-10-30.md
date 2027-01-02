# CODEX – PRIORITÄT 1: VOLLSTÄNDIGE INTEGRATION ALLER GITHUB-PROJEKTE

**Verbindlicher Betreiberauftrag vom 30.10.2026.** Dieser Auftrag ergänzt den bisherigen Entwicklungsauftrag. Neuere ausdrückliche Betreiberentscheidungen, Datenschutz-, Sicherheits-, Funk- und Lizenzgrenzen bleiben verbindlich. Der Inhalt dieser Datei ist ein **Arbeitsauftrag**, kein bereits erbrachter Integrations- oder Testnachweis.

## 1. Verbindliche Klarstellung

Der Hauptauftrag ist die **100-prozentige funktionale Integration aller vorgesehenen, für den MeshCore Hessen Analyzer relevanten Funktionen der sechs Referenzbereiche** in **eine einzige bestehende Anwendung**.

Du sollst jetzt **nicht** wieder einzelne Bugfixes, blockierte GitHub-Actions-Jobs, Dokumentationen oder Sicherheitsnachbesserungen zum Hauptarbeitsauftrag machen.

**ZUERST DIE GESAMTE FUNKTIONSINTEGRATION ABSCHLIESSEN.**

„100 %“ bedeutet vollständige Abdeckung der relevanten, rechtlich zulässigen und technisch realisierbaren Funktionen innerhalb der vorgegebenen Architektur, **nicht** das pauschale Kopieren sämtlicher fremder Repository-Dateien oder das Erfinden unbelegbarer Funkdaten. Wo ein bestimmtes Merkmal nachweislich technisch, rechtlich oder wegen einer ausdrücklichen Betreiberentscheidung ausgeschlossen ist, muss die konkrete Grenze mit Quelle und Begründung festgehalten werden.

## 2. Alle sechs Referenzbereiche vollständig integrieren

Verbindliche Quellen:

1. **CoreScope** – sämtliche relevanten Paket-, MQTT-, Observer-, Routing-, Netzwerk-, Node-, Karten-, Statistik-, Filter- und Diagnosefunktionen. Quelle: `Kpa-clawbot/CoreScope`.
2. **liteScope** – sämtliche relevanten Paketdecoder, Paketdetails, Hashmatrizen, Kollisionsanalysen, Netzwerkstatistiken, Empfangsanalysen, Such-, Filter-, Karten- und Exportfunktionen. Quelle: `RikoDEV/litescope`.
3. **MeshCore Beacon – Server UND Web** – gesamte relevante Observer-, MQTT-, Live-, Mehrstationen-, Persistenz-, Netzwerk-, API- und Frontendfunktionalität. Quellen: `MeshCore-Beacon/beacon-server`, `MeshCore-Beacon/beacon-web`.
4. **Mesh Health Check** – vollständige relevante Health-Checks, Testpakete, Empfangskorrelation, Observer-Vergleiche, Empfangsqualität, Pfadvarianten, Statistiken und Diagnosefunktionen. Quelle: `yellowcooln/meshcore-health-check`.
5. **Offizielle MeshCore-Bibliotheken und Protokolle** – alle für den Analyzer vorgesehenen Companion-, Node-, Empfangs-, Nachrichten-, Telemetrie-, Kontakt-, Trace- und Diagnosefunktionen; maßgeblich `meshcore-dev/meshcore.js` und relevante offizielle Protokollreferenzen.
6. **HopRadar** – vollständige funktionale Nachbildung aller relevanten lokalen Hop-, Trace-, RX-, Routen-, Karten-, Verlaufs-, Vergleichs- und Diagnosefunktionen. HopRadar ist Funktionsreferenz, **keine ungeprüft frei lizenzierte Codebasis**.

**Nicht nur ausgewählte Beispiele, sondern sämtliche relevanten Funktionen und Bedienmöglichkeiten dieser Quellen berücksichtigen.**

Für jeden Referenzbereich den *tatsächlichen* Upstream-Quellstand beziehungsweise bei HopRadar die belegbaren öffentlichen Funktionen vollständig inventarisieren. Vor der Programmierung prüfen, ob die Funktion bereits im Analyzer existiert. Keine vorliegenden Altcommits erneut als neuen Fortschritt melden.

## 3. Keine weitere unvollständige Integration

Für jedes einzelne Referenzprojekt:

- Tatsächlichen GitHub-Quellcode und sämtliche vorhandenen relevanten Module sowie APIs, Datenmodelle und Benutzeroberflächen untersuchen.
- Funktionen, Unterfunktionen und Bedienabläufe **datei- und datenweggerecht** erfassen.
- Mit dem bereits vorhandenen Code des MeshCore Hessen Analyzers vergleichen.
- Bereits integrierte, funktionierende Teile erhalten, nicht duplizieren.
- **Alle tatsächlich noch fehlenden zulässigen Funktionen implementieren.**
- Frontend und Backend vollständig verbinden und dieselbe gemeinsame Datenbasis beziehungsweise lokale Companion-Verbindung nutzen.
- Funktionen in die bestehende React-Anwendung integrieren, keinen zweiten Analyzer anlegen.
- Keine bloßen Platzhalter, nicht angeschlossenen Einzelmodule, Screenshots, Mockups oder nur aktualisierten Tabellen als fertige Funktion melden.

Eine Funktion ist erst auf Codeebene integriert, wenn ein durchgängiger nutzbarer Datenweg existiert: **Quelle → Parser/Adapter → Datenmodell → lokale Verarbeitung oder REST/WebSocket → GUI → bei Bedarf Historie/Export**. Erforderliche Regressionstests ergänzen. Ohne tatsächlichen Ausführungsnachweis nur „implementiert, nicht abgenommen“ angeben.

Bei GPL-/AGPL-inkompatibler oder nicht nachweislich lizenzierter Fremdquelle den benötigten Funktionsumfang auf rechtlich zulässiger Grundlage selbst integrieren, statt unzulässig Code zu kopieren. Herkunft, konkrete Version und Lizenzgrenze dokumentieren.

## 4. Verbindliche Reihenfolge

### Phase 1 – vollständige Funktionsintegration
Alle sechs Referenzbereiche systematisch bis zur vollständigen relevanten funktionalen Abdeckung abarbeiten. Keine willkürliche Begrenzung auf wenige Beispiele. Nach jedem abgeschlossenen Teil unmittelbar die nächste echte Lücke schließen.

### Phase 2 – quellenübergreifende Integration
Nachweisen, dass die integrierten Funktionen tatsächlich zusammenarbeiten: gemeinsame Datenmodelle, UI-Navigation, Paketdetailansichten, Hash-/Kollisionsanalysen, Filter, Netzwerkkarten, MHC-Korrelationen, Hop-/Trace-Diagnosen, Historien und Exporte. Keine getrennten unverbundenen Mini-Anwendungen.

### Phase 3 – umfassende Fehlerkorrektur und Sicherheit
Erst nach der Funktionsabdeckung die nicht integrationsblockierenden bestehenden Fehler und Sicherheitsverbesserungen systematisch abarbeiten. **Kritische Fehler, Sicherheitslücken oder Datenverlustrisiken, die im laufenden Integrationsschritt erkannt werden, müssen sofort behoben werden.** Bereits geschlossene Sicherheitsgrenzen nicht aufweichen.

### Phase 4 – Gesamttests und Abnahme
Vollständige Tests, Sicherheitsprüfung, Datenbankmigrationen und Installationsvarianten abnehmen, **soweit ausschließlich über GitHub tatsächlich ausführbar**. Reale Funkhardware-, SMTP-, Pi- und Produktivserverabnahmen dürfen ohne separate Freigabe nicht durchgeführt oder als bestanden behauptet werden.

Regressionstests für gerade integrierte Funktionen dürfen sofort als Code ergänzt werden, dürfen aber nicht den Abschluss der übrigen Funktionsintegration verdrängen.

## 5. AUSSCHLIESSLICH GITHUB – ABSOLUTES ARBEITSVERBOT FÜR LOKALE WERKZEUGE

Repository: `theonix77/meshcore-hessen_analizer`

Einziger zu bearbeitender Branch: `assist/observer-complete-integration-20261028`

Bestehender Draft-PR: **#7**

Beim Auftrag dokumentierter HEAD: `f8fb3eaca3f93fd519fbf665a4be63f0f352b75b`. **Vor jeder Änderung den tatsächlich neuesten GitHub-HEAD prüfen.**

- **Nur die GitHub-Integration/GitHub-API verwenden.** Upstream-Quellen ebenfalls ausschließlich über die GitHub-Integration lesen, soweit verfügbar. Kein Download in eine lokale Arbeitskopie.
- **Keine** PowerShell, CMD, Shell, Terminal, lokale Git-Kommandos, lokale Python-/Node-/Go-Läufe, Docker, Dateisystemzugriffe, `.tmp/upstream-audit` oder lokale Tests.
- **Keine** Dateien auf dem Benutzer-PC lesen oder ändern, auch nicht die lokale Codex-Anlage.
- Alle Codeänderungen unmittelbar auf dem genannten PR-Branch als echte GitHub-Commits sichern.
- Keine ungesicherten lokalen Änderungen als auf GitHub vorhanden bezeichnen.
- `main`, andere Branches, historische Releases und Tags unverändert lassen. Kein Merge, kein Force-Push; PR #7 bleibt Draft.
- **Kein** Zugriff auf produktiven KeyHelp-Server, Datenbanken, Websites, Raspberry Pi, Hessen-TestBot, seriellen Geräteport oder reale Funkhardware.
- GitHub Actions als Prüfplattform sind zulässig, aber ein Workflow ohne ausgeführte Schritte gilt **nicht** als durchgeführter Test.

## 6. Funktionsumfang, Architektur und Grenzen

Verbindlich sind `AGENTS.md`, `docs/Pflichtenheft.md`, `docs/CODEX_MASTER_AUFTRAG.md`, `docs/UMSETZUNGSFREIGABE.md`, `docs/VERBINDLICHE_BETREIBERVORGABEN_2026-10-27.md`, `docs/VERBINDLICHE_INTEGRATIONSMATRIX_2026-10-29.md` und `docs/INTEGRATIONSFORTSETZUNG_2026-10-29.md`.

Die vorhandene **React/TypeScript/Vite + Go + MariaDB/MySQL + REST/WebSocket**-Architektur bleibt erhalten. Dieselbe Anwendung muss Windows/XAMPP und Linux/KeyHelp unterstützen, ohne Docker-, Python-, Redis- oder PostgreSQL-Pflicht. Die bestehende Netz- und Reichweitenplanung der MeshCore-Hessen-Website nicht duplizieren.

MQTT-/Observer-Funktionen gehören ausschließlich in den vollständig geschützten Adminbereich, bleiben standardmäßig deaktiviert und werden nicht ungefragt aktiviert. Für Konfigurationsänderungen gelten Admin-Passwort, E-Mail-OTP, frisches einmaliges Step-up, RBAC, Audit, Verschlüsselung, TLS und Datenschutz. Persönliche Node-Daten bleiben ohne ausdrückliches Opt-in lokal. Keine erfundenen Repeaterstrecken, Onlinezustände, Funkzustellungen oder privaten Paketdaten.

## 7. Kein vorzeitiger Abschluss

Solange auch nur ein relevanter integrierbarer Funktionsbereich eines der sechs Referenzprojekte fehlt, ist **die Hauptaufgabe nicht abgeschlossen**.

Einzelne neue Module, weitere Tabellen, zusätzliche Tests, Dokumentationsfortschritte oder GitHub-Actions-Fehler sind kein Fertigstellungsnachweis.

**Du darfst die Arbeit nicht nach einer einzelnen Funktion oder einem einzelnen Projekt als abgeschlossen behandeln. Setze nach jedem Commit unmittelbar die nächste fehlende Funktionsintegration um.**

Die Integrationsmatrix dient zur nachvollziehbaren Erfassung der tatsächlichen Abdeckung. Sie ersetzt keine Programmierung. Wenn ein Merkmal ausnahmsweise nicht realisierbar ist, ist die belegte Ursache konkret zu benennen, nicht vage auf einen späteren Zeitpunkt zu vertagen.

## 8. Abschlussbedingungen

Erst nach Abarbeitung sämtlicher auf GitHub realisierbarer Funktionsintegrationen einen Gesamtabgleich erstellen: jede relevante Funktion aller sechs Quellen mit Codepfad, Frontend-/Backend-Datenweg, Commit und Status; tatsächlich ausgeführte Tests separat; verbleibende reale Hardware-/Produktiv-/SMTP-/Lizenzabnahmen explizit offen. Keine Behauptung vollständiger Betriebsabnahme ohne Nachweis.

**ZIEL: Eine einzige vollständige MeshCore-Hessen-Analyzer-Anwendung mit allen relevanten Funktionen aller sechs Referenzbereiche – keine Sammlung unvollständiger Teilintegrationen.**

**JETZT: Lies diese Datei auf GitHub und beginne unmittelbar mit den tatsächlich noch fehlenden Funktionen. Keine weitere allgemeine Bestandsaufnahme als Endergebnis.**
