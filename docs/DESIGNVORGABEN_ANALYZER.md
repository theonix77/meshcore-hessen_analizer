# Designvorgaben – MeshCore Hessen Analyzer

Betreibervorgabe vom 28.12.2026. Die im Projektchat gezeigte pyMC:Console dient als visuelle Referenz für die Navigation, nicht als Quelle für zu kopierenden Code oder zusätzliche Fachfunktionen.

## Gemeinsame Oberfläche
- Kompakte feste Desktop-Seitenleiste, Linien-Icons, klare aktive Menüumrandung in MeshCore-Grün, dezente Zähler ausschließlich aus vorhandenen Daten.
- Markenbereich mit Logo und belegter Version; unterer Statusbereich mit Verbindung, Laufzeit und Funkwerten soweit tatsächlich verfügbar. Keine erfundenen Messwerte.
- Alle vorhandenen Menüpunkte, Rechte und Funktionen erhalten. Mobil responsive Navigation; Tastaturbedienung und sichtbarer Fokus.
- Dark und Light Mode, ruhige technische Arbeitsoberfläche, geringe Eckenradien, hohe Informationsdichte, keine dekorativen Verläufe oder Glaseffekte.
- Dark: #050907, #0C1210, #111A16, #50D926, #F4F7F5. Light: #F3F5F4, #FFFFFF, #E6F4DF, #087A2B, #17241C.

## Live-Hop-Karte
- Futuristische Karte als bewusste Ausnahme zur ruhigen übrigen Oberfläche. Dunkler Kartenhintergrund, aktive Signalwege und Repeater in Neon-Grün #50D926 statt Blau; heller Modus mit kontrastreichem #087A2B.
- Animierte Impulse, Richtung, Hop-Nummern, parallele Routen, RSSI/SNR soweit belegt, anklickbare Details, Live/Pause/Wiedergabe und einstellbare Animation/Dauer.
- Tatsächlich beobachtete Ereignisse und rekonstruierte Pfade eindeutig unterscheiden. Keine erfundenen Standorte, Funkstrecken oder Zeitpunkte; keine Animation als vermeintlicher Nachweis einer realen Weiterleitung. Reduzierte Bewegung berücksichtigen.
- Bestehende HopRadar-/Routing-/Kartenmodule erweitern statt unabhängiger Doppelanwendung. Externe Kartenhintergründe nur gemäß bestehender Freigabe.

## Abnahme
Alle Ansichten in beiden Themes auf Desktop, Tablet und Smartphone rendern, Kontrast, Navigation, Überlagerungen, Kartenlegenden und Bedienung prüfen. README mit tatsächlich gerenderten aktuellen Screenshots aktualisieren. Diese Vorgaben sind Sollumfang, keine Bestätigung der Umsetzung.


## Entwicklungsstand 29.12.2026

Die gerichtete Trace-Wiedergabe verwendet die vorhandenen hellen und dunklen MeshCore-Hessen-Farbtöne. Bestätigte Trace-Antwort, rekonstruierter Abschnitt und visuelle Animationsdauer sind explizit bezeichnet; die Benutzer können pausieren und manuell schalten. Neue Geo-, RF-, Scope- und Trace-Browserprüfungen rendern Desktop/Mobil und beide Themes. Die visuelle Gesamtprüfung und die Integration der vom Betreiber bereitgestellten binären Original-Logos bleiben offen; keine ersetzenden Logoentwürfe.

### Fortsetzung 29.12.2026 – Navigation und Kartenvergleich

Die gemeinsame Seitenleiste zeigt die tatsächliche Paketversion aus `package.json`, Zähler vorhandener lokaler Kontakte, Ereignisse und Tests, den aktuellen Transport und die lokal bereits gelesenen Geräte-/Funkwerte mit Zeitstand. Es erfolgen keine zusätzlichen Geräteabfragen. Ein getrenntes Kartenauswahlmodul vergleicht bis zu drei explizit ausgewählte validierte lokale Trace-Antworten mit Linienmustern, abschnittsbezogenen zugänglichen Bedienelementen und tatsächlich gemeldetem Hop-SNR. Der bestehende numerische Trace-Vergleich wird eingebunden, sofern genau zwei Antworten ausgewählt sind. Die Bewegung beschriftet die jeweilige Hop-Nummer. Keine Rekonstruktion aus Import, ACK, uneindeutigem Hash oder fehlendem Standort, keine automatische Funkaktion. Designprüfungen rendern die öffentlichen Ansichten zusätzlich im Tablet-Format; neue Screenshots und technische Ergebnisse sind am neuen Quellstand zu prüfen. Original-Logos fehlen weiterhin im GitHub-Baum und werden nicht ersetzt.

### Original-Logos – Betreiberbereitstellung 29.12.2026

Die beiden in diesem Arbeitsauftrag vom Betreiber bereitgestellten transparenten WebP-Dateien werden unverändert in `src/assets/logo-dark.webp` (465 × 186 Pixel, helle Schrift für Dunkelmodus) und `src/assets/logo-light.webp` (2048 × 682 Pixel, dunkle Schrift für Hellmodus) übernommen. Vite verwaltet beide lokalen Assets einschließlich XAMPP-Basispfad; keine externen Logo-Anfragen und kein CSS-Farbfilter. Das Layout reserviert eine angemessene Markenfläche, erhält das jeweilige Originalseitenverhältnis und zeigt weiterhin die Paketversion. Der Designworkflow prüft tatsächliche Bildladung, Moduswechsel und die korrekte Assetzuordnung in Desktop/Mobil/Tablet. Quellstand und tatsächliche Tests getrennt dokumentieren.


### Technischer Gesamtprüfstand des neuen Designs und der RF-/Trace-Erweiterungen, 29.12.2026

Quellcommit `5ad9ff46df2755e65f4e6307125b2cafef40fc1f`. [R1-Verifikation 52508120813](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52508120813): **404/404 Unit-Tests (92 Dateien), 176/176 Browserprüfungen und 4/4 echte Compose-TLS-Backend-Browserprüfungen**. Frontend-/XAMPP-Build, Go-Race, Vet, govulncheck sowie MariaDB-Backup und isolierter Restore (jeweils 19 Tabellen, Schema 24) erfolgreich. npm-Audit: 0 Schwachstellen; Go-Sicherheitsprüfung ohne Befund. [Designworkflow 52508120821](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52508120821) erfolgreich, 103 echte Chromium-Aufnahmen, [Galerie](images/design-20261229/README.md). Original-WebP-Logos bytegleich im Repository, Theme-Zuordnung und tatsächliche Bildladung im Designlauf geprüft. Die vollständige manuelle visuelle, produktive und reale Funk-/SMTP-/Hostingabnahme bleibt offen. REST-01/04/05 benötigen weiterhin autorisierte tatsächliche Datenquellen für automatische Erhebung; REST-06 Polyline bleibt ohne belegte Detailkodierung unsupported, REST-07 automatische Funkwiederholung nicht freigegeben. Keine vollständige Upstream-Parität behauptet. PR #7 bleibt Draft.

## 31.12.2026 – aktuelle Arbeitsbereiche und Galerie

Der UI-Quellcommit `221a065e82cabd1829df581fff940fa83f0b38fb` enthält die kompakte, gruppierte Desktop-Navigation mit getrenntem Statusbereich und responsive Mobilnavigation mit sämtlichen zwölf Zielen. Die [Designprüfung](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52950553955) hat 163 Original-PNGs erzeugt; [Galerie](images/design-20261231/README.md). Sieben davon wurden direkt geöffnet und visuell stichprobenartig geprüft (siehe Restlückenliste). Keine vollständige Sichtabnahme aller Varianten behauptet. [R1-Verifikation 52950846220](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/52950846220), Quellcommit `03373a72f3fab774b479a6b576cddd3080ff8683`: 447/447 Unit-Tests (101 Dateien), 211/211 ausgeführte Playwright-Tests (drei bewusst ausgelassene doppelte Mobil-Projektläufe der gezielt auf 320/390/700 px gesetzten Desktop-Viewport-Tests), 4/4 Compose-TLS- und 4/4 isolierte offizielle Python-SDK-Tests erfolgreich. TypeScript/Vite, XAMPP-Build, Go-Race, Vet, govulncheck, npm-Audit (0 Schwachstellen) und echter MariaDB-Backup/Restore (19 Tabellen, Schema 25) erfolgreich.

## 02.01.2027 – aktueller Design- und Testnachweis

Quellcommit `ea0a11aa085a6d90ef648e642bd83670dbff0f52`. [Designlauf 53207145737](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53207145737) erfolgreich: [217 echte Chromium-PNGs](images/design-20270102-vcr/README.md), einschließlich VCR-Langzeitarchiv, rollenbasierter Observer-Karte, ADVERT-Decoder und historischer Paketkarte jeweils in Desktop/Mobil und Hell/Dunkel. Die grundlegenden Ansichten wurden zusätzlich für Tablet gerendert. [R1-Verifikation 53207145679](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/53207145679): 498/498 Unit-, 225/225 Playwright-, 4/4 Compose-TLS- und 6/6 SDK-Gateway-Tests erfolgreich, Go-Race/Vet/govulncheck, npm-Audit und Backup/Restore (19 Tabellen, Schema 27) erfolgreich. Kein Nachweis einer vollständigen manuellen Einzelabnahme; sämtliche Ansichten verwenden synthetische Testdaten oder sind leer.
