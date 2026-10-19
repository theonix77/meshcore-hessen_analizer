# Sicherheit

Keine Geheimnisse in Issues, Logs oder Testdateien veröffentlichen. Sicherheitsprobleme vertraulich an den Repository-Betreiber melden; falls GitHub Private Vulnerability Reporting aktiviert ist, diesen Weg verwenden.

R1 verbindet Geräte ausschließlich nach Benutzeraktion und liest keine Kanal-/Privatschlüssel. Keine automatischen Uploads, keine serverseitigen Funkbefehle. Lokale Historie ist optional, auf 200 Tests beschränkt und enthält Routenkennungen; Exporte können sensible Standortzusammenhänge offenlegen und werden bewusst ausgelöst. Empfangslogs verbleiben begrenzt im Sitzungsspeicher. Import ist nicht vertrauenswürdig und wird validiert.

Backend nur an Loopback, HTTPS über bestehende Subdomain, exakte Origin, keine CORS-Freigabe für beliebige Domains, 600 Requests/Minute, 32 WebSockets, Zeit-/Headerlimits. SQLite außerhalb des Webroots. Dienstbenutzer ohne Root-Rechte, 0700-Verzeichnis, 0600-Dateien, UMask 0077. Frontend-CSP in Apache-Beispiel beachten.

Ein Trace-Tag ist kein Echtheitszertifikat. Bekannte Hashkollisionen blockieren Sendungen; unbekannte Kollisionen und manipulierte Funkantworten sind nicht grundsätzlich ausschließbar. Empfang oder Sendebestätigung ist keine allgemeine Zustellgarantie.

Vor öffentlichem Betrieb: Betreiberimpressum, Datenschutzhinweise, Domain, TLS und reale Plattform-/Hardwareabnahme ergänzen. Keine produktive Freigabe allein aus grünen Simulationstests ableiten.
