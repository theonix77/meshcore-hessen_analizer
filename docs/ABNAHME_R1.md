# R1-Abdeckung und Freigabegrenzen

Stand 19.10.2026. Implementiert bedeutet nicht an realer Hardware/Hosting abgenommen. R1-Ausnahmen aus UMSETZUNGSFREIGABE.md gelten weiter.

| Anforderungen | Umsetzung / Nachweis | Grenze |
|---|---|---|
| UI-01–05, Q-08 | Deutsche Navigation, Status-/Fehler-/Leerzustände, Desktop-/Mobil-Browsertests | Explizit markierter Import statt automatischer Demo |
| UI-06 | Kontrast, Tastaturfokus, Labels, zugängliche Linknamen | Heller Modus optional, nicht implementiert |
| NODE-01–06, TEST-01/05 | Explizite BLE/Serial-Transporte, DeviceQuery/AppStart/Kontakte, Funkparameter, Disconnect | API-Mocks getestet; echte Geräte offen |
| NODE-07–09 | Kontakt-/Routenauswahl, lokale Routenfavoriten, Testexport, Hinweis auf wartende Nachrichten | Chatinhalt-Auslese nicht Bestandteil dieses Prüfkandidaten |
| HOP-01–10 | Zielauswahl, Sortierung, Hashkollisionen, echte Trace-Kommandos, Tag/Pfad/SNR, Karte, Timeout/Abbruch, Historie | Kein Hardware-Senden durchgeführt |
| HOP-11/13/14 | Vergleich, CSV/JSON/Text, Hin-/Rückweg nach passendem symmetrischem Pfad | Keine unabhängige Fremdbeobachtung; Tag nicht kryptografisch authentifiziert |
| HOP-15 | Mehrfachversandschutz, Abstand 15 s | Automatischer Wiederholungstest nicht aktiviert |
| RX-01/02, RX-06 | Empfangslogs/Adverts/Trace/Ereignisse, Typ/Zeit/Quellfilter, keine Inhalts-/Schlüsselabfrage | Nur tatsächlich vom Companion gelieferte Daten |
| RX-07/08 lokal | Begrenzte Liste, Recording-Import, Details/Statistik | Zentrale Anteile gemäß Freigabe verschoben |
| NET-01–07 lokal | Kontaktpositionen/Quellen, Advert-Zeit statt Online-Versprechen, geplante/Trace-Linien, Zeithistogramm | Keine vollständige Netzabdeckung oder Geländeplanung |
| ROUTE-01–07 lokal | Header/Transportcodes/Hashgrößen, Mehrdeutigkeiten, Filter, begrenzte Diagnose | Keine Rekonstruktion fremder Regionskonfiguration |
| DATA-01–06 | Optionale lokale Historie (200), Zeit/Quelle/Firmware, Vergleich, Import/Export | Keine zentrale Veröffentlichung persönlicher Messungen |
| DATA-07 | Backend beschränkt auf letzte 1.000 Dienststarts | Kein persönliches zentrales Archiv |
| PI-01–10 | Keine Pi-Verbindung; deaktiviertes internes Interface | Produktiver Bot nicht getestet oder angefasst |
| TEST-02–04/06 | Keine automatischen Funkparameteränderungen | Zusätzlicher Chat-/Kanal-Testversand und Expertenkonfiguration nicht aktiviert |
| Q-01/03/04/06/07/10–12 | Protokoll-/API-/Transport-/UI-Tests, Herkunft, Backup/Restore, gepinnte Abhängigkeiten, DE-Dokumentation | Lastziele erst nach Serverbestandsaufnahme |
| AT-02/05/07/10–14 softwareseitig | Automatisierte Fixtures, Browser- und Backendtests | AT-03/04 benötigen echte Funkhardware |
| AT-01 und KeyHelp-Koexistenz | Installations-/Proxybeispiele, Hashrouting, keine Root-Proxyregel | Echter Apache/HTTPS/ACME-Test offen |
| AT-06/08/09 | Gemäß R1 aufgeschoben | Keine falsche Erfolgsmeldung |
| Open Source / CI | MIT-Entscheidung, Drittanbietertexte, GitHub Actions | Öffentliche Veröffentlichung/Betreiberangaben separat |

Soll-/Kann-Erweiterungen sind oben abgegrenzt. Der Prüfkandidat ersetzt weder die dokumentierte reale Abnahme noch eine Betreiberfreigabe für den Produktivserver.
