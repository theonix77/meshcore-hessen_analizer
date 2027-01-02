# MeshCore Hessen Analyzer – technischer Integrations-Releasekandidat (28.12.2026)

**Stand:** Integrierter Draft-PR #7 auf `assist/observer-complete-integration-20261028`, einschließlich der seitenübergreifenden lokalen Repeater-Nachbaranalyse und des separat bestätigten Routing-Soll-Ist-Vergleichs. Der Pre-Release wird ausschließlich nach erfolgreichem vollständigem GitHub-Release-Gate aus dem **exakten Quellcommit** erstellt.

## Die fünf alternativen Installationspakete

- `MeshCore-Analyzer-XAMPP-Standard.zip`: Frontend unter `/meshcore-analyzer/`.
- `MeshCore-Analyzer-XAMPP-Bestehender-Ordner.zip`: Frontend unter `/MeshCore%20Hessen%20Analizer/`.
- `MeshCore-Analyzer-KeyHelp-Frontend.zip`: Frontend für die separate HTTPS-Subdomain.
- `MeshCore-Analyzer-Backend-Linux-amd64.zip` und `MeshCore-Analyzer-Backend-Windows-amd64.zip`: plattformspezifische Go-Backends. Ein Backend und eine MariaDB-Instanz sind für die zentralen Funktionen erforderlich.
- `SHA256SUMS.txt` und `BITTE-LESEN.txt`: Integritätsprüfungen, Quellcommit und wichtige Grenzen.

Alle fünf ZIPs sind alternative Teile/Varianten **derselben** Webanwendung, keine fünf verschiedenen Analyzer.

## Funktionsumfang und jüngste Änderung

Eine gemeinsame React-/Go-/MariaDB-Anwendung: lokaler Companion über ausdrücklich freigegebenes BLE/USB, manuelle Hop-/Trace-Tests, Empfangsmonitor, belegbasierte Routing-/Hashanalyse, Testhistorie, sichere Berichte und geschützter Backend-/Admin-/Observerbereich. Der Observer-/MQTT-Dienst bleibt standardmäßig deaktiviert und darf nur mit vollständiger Admin- und Step-up-Prüfung bewusst aktiviert werden. Sechs Referenzbereiche dienen als **Funktionsvorbilder**; deren Quellcode wird aus Lizenz-/Datenschutzgründen nicht ungeprüft zusammenkopiert.

**Neue Nachbaranalyse:** Mehrere bereits manuell abgefragte `GET_NEIGHBOURS`-Seiten können browserlokal gemeinsam durchsucht und gefiltert werden. Der Bericht weist widersprüchliche Gesamtzahlen, fehlende Positionen, Überlappungen und Präfixkollisionen aus. CSV-/JSON-Export nur auf ausdrückliche Aktion. Keine automatische Funkübertragung, keine Aussage über direkte Funkstrecken oder tatsächlichen Online-Status.

**ROUTE-05:** Im vorhandenen Bereich „Regionen & Routing“ können berechtigt separat erfasste Sollwerte (Routingart, numerischer Scope-Code, optional Pfadbreite und -Hashfolge) mit einem bewusst ausgewählten, gefilterten Paket verglichen werden. Version-1-Header werden mit derselben vorhandenen Metadatenvalidierung geprüft; andere Pfadsemantik oder Hashbreite wird nicht als vergleichbare Folge behandelt. Importierte Beobachtungen bleiben als solche gekennzeichnet. Die Angaben verbleiben in der lokalen Ansicht, der JSON-Export ist ausdrücklich auszulösen. Kein Geräte- oder Serverkonfigurationsschreibzugriff, kein Nachweis einer tatsächlichen Weiterleitung oder eines Fehlers. Primärquelle: [offizielle Paketstruktur](https://github.com/meshcore-dev/MeshCore/blob/81dbae592ffad40b4212bc0b37e82b38da08f4bc/docs/packet_format.md). Implementierung: `src/routingBaseline.ts`, `src/RoutingBaselinePanel.tsx` und `src/main.tsx`; Unit- und Browserregressionen liegen vor, Ausführung erst durch die Prüfläufe nachzuweisen.

## Verbindlicher Test- und Sicherheitsnachweis für diesen Release

Dieser Release wird nur automatisch veröffentlicht, wenn **im selben GitHub-Actions-Lauf** alle Prüfungen des aktuellen Commits erfolgreich abgeschlossen wurden: TypeScript/Vite-Builds für Standard-XAMPP und bestehende Ordner, sämtliche Vitest-Tests, npm-Sicherheitsaudit, reguläre Desktop-/Mobil-Playwright-Tests, Go-Race-/Vet-/govulncheck-Prüfungen mit verifizierten Modulchecksummen, isolierte MariaDB-Tests, echte TLS-/Go-/MariaDB-/Browser-REST-/WebSocket-Integration, Paketbau, ZIP-Struktur-/Webroot-Prüfung und **5/5 SHA-256-Prüfsummen**. Anzahl und Erfolg der Tests sind ausschließlich aus dem zugehörigen Workflowprotokoll abzuleiten, nicht aus älteren Veröffentlichungen.

**Wichtig: Dieser Release ist weiterhin nur ein Pre-Release, keine vollständige Pflichtenheft- oder Produktivabnahme.**

Folgende externe Nachweise fehlen: tatsächliches BLE-/USB-Companion-Gerät und realer Funk-/Traceverkehr, produktive Mehrbroker-MQTT-/Observerlast, SMTP-Einmalcodezustellung an echte Postfächer, KeyHelp/Apache/TLS-Installation im Zielsystem und die optionale Raspberry-Pi-/Hessen-TestBot-Gatewayintegration (gemäß bisheriger Freigabe zurückgestellt). Die vollständige Funktionsparität aller zulässigen Referenzfunktionen ist nicht allein durch grüne CI beweisbar.

Historische Releases, produktive Webseiten, Pi, TestBot, bestehende Datenbanken und `main` wurden durch diesen Release **nicht verändert**. PR #7 bleibt gemäß verbindlicher Vorgabe Draft.

## Sicherheitsaktualisierung

Der erste wieder tatsächlich ausgeführte Release-Lauf am 28.12.2026 bestätigte die Frontend-Builds und 372/372 Unit-Tests (83 Dateien), stoppte jedoch berechtigt beim npm-Audit wegen GHSA-p4f5-76q4-ffq7. Vite wurde gezielt von 7.3.7 auf 7.3.8 aktualisiert. Der Lockfile-Patch inklusive Registry-Integritätswert wurde in einem isolierten GitHub-Runner durch npm selbst erzeugt; dessen Audit meldete 0 Schwachstellen. Alle obligatorischen Release-Prüfungen werden für den aktualisierten Quellstand erneut ausgeführt und nicht durch diesen Einzeltest ersetzt.

Der Vite-korrigierte Release-Lauf bestätigte 118/118 Desktop-/Mobil-Browserprüfungen und 0 npm-Schwachstellen. Die Backend-Prüfung stoppte anschließend beim Nachweis der erreichbaren Go-Schwachstellen GO-2026-7051 und GO-2026-7052. Die geprüfte Go-Toolchain wurde auf 1.26.12 angehoben; `golang.org/x/net` auf 0.64.0 und die von Go selbst aufgelösten Abhängigkeiten `x/crypto` auf 0.60.0 sowie `x/sys` auf 0.50.0. Der isolierte GitHub-Lauf mit dem exakt erzeugten Modulpatch bestätigte Modulprüfsummen und meldete keine Schwachstellen. Alle aktiven Build-, CI- und Docker-Versionsvorgaben sind angeglichen; die vollständige Abnahme des neuen Commits erfolgt erneut.
