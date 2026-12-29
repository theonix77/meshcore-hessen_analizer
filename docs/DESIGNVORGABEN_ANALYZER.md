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
