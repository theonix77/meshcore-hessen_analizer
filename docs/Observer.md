# Observer – Zweck, Nutzen und Grenzen

> **NEUE VERBINDLICHE BETREIBERENTSCHEIDUNG (27.10.2026):** [Verbindliche Betreiber- und Integrationsvorgaben](VERBINDLICHE_BETREIBERVORGABEN_2026-10-27.md) gehen früheren SSH-only- und pauschalen Admin-Aktivierungsverboten vor: MQTT-/Observer-Einstellungen, ausdrücklich beantragte Aktivierung und Deaktivierung ausschließlich über Admin nach Passwort + E-Mail-OTP, bei Mutationen zusätzliche frische Einmal-Step-up-Freigabe. Verschlüsselte Secrets, MariaDB, TLS, Audit, RBAC und Rate-Limits sind Pflicht. Bis zur bewussten Aktivierung deaktiviert und öffentlich unsichtbar. Kein Pi-/Produktivzugriff; nur lizenzierter Open-Source-Fremdcode. Alle übrigen Sicherheitsvorgaben dieses Dokuments bleiben bestehen.


**Stand:** 19. Oktober 2026. Diese Notiz ergänzt das [Pflichtenheft](Pflichtenheft.md).

## Was ist ein Observer?

Ein MeshCore-Observer ist eine Empfangsstation bzw. eine Softwarefunktion zur **passiven Beobachtung empfangbarer Funkpakete**. Der Observer kann Empfangszeitpunkt, Pakettyp, vorhandene Routinginformationen und Funkmesswerte wie RSSI/SNR an eine Auswertung weitergeben. In vielen Lösungen erfolgt die Übermittlung über MQTT.

Ein Observer ist **kein Repeater** und **kein Nachweis vollständiger Netzabdeckung**. Er erfasst grundsätzlich nur, was sein Funkempfänger mit den eingestellten Funkparametern am jeweiligen Ort tatsächlich empfängt. Nicht empfangene Pakete sind keine Beweise für eine bestimmte Fehlerursache.

Die Grundfunktion unterscheidet sich vom lokalen Hop-Tester: Dieser sendet aktive Trace-Anfragen **über den Node des jeweiligen Benutzers**. Observer liefern zusätzlich passive Beobachtungen.

## Bestehender Raspberry Pi mit Hessen-Testbot

Vorhanden sind ein Raspberry Pi, ein per USB angeschlossener MeshCore-Companion und ein bereits laufender Testbot.

**Keine Änderungen am produktiven Bot und keine parallele Öffnung des seriellen Ports**, bevor das Zusammenspiel verifiziert ist. Ein zweiter eigenständiger Prozess, der sich auf denselben Companion verbindet, kann mit der Bot-Steuerung kollidieren.

Die bevorzugte Prüfung ist daher:

1. Technische Bestandsaufnahme der bereits eingesetzten Companion-Firmware und der Bot-Schnittstelle.
2. Prüfen, ob die bereits geöffnete Geräteverbindung Rohpaket-/Empfangsereignisse zur Verfügung stellt und in welcher Vollständigkeit.
3. Falls ja: Ereignisse *aus demselben* Gerätezugriffsprozess an einen lokalen Event-Verteiler oder geschützten MQTT-Uplink geben.
4. Falls nein: Eine geeignete gesonderte Observer-Station einplanen, **ohne** den Bot umzubauen oder seine Verbindung zu stören.

Eine solche Erweiterung ist erst nach Tests an der konkreten Firmware und dem vorhandenen Bot freizugeben.

## Was ein Observer zusätzlich ermöglicht

- Zeitlich nachvollziehbare Beobachtung bestimmter Testpakete.
- Vergleich, welche Observer dasselbe Paket am jeweiligen Standort empfangen haben.
- Signalqualität und Empfangsverlauf pro Beobachter.
- Hinweise auf Änderungen der beobachteten Verbindungen.
- Zusammenführung mit lokalen Hop-Trace-Ergebnissen, **ohne** ein ausgebliebenes Paket als sicheren Fehlernachweis darzustellen.

## Was er ausdrücklich nicht kann

- Funkverbindungen verbessern oder fehlende Repeater ersetzen.
- Eine erfolgreiche Ende-zu-Ende-Zustellung allein aus einem Empfang bei einem Beobachter beweisen.
- Die komplette Konfiguration fremder Repeater allein aus Funkmitschnitten auslesen.
- Den letzten erfolgreich weiterleitenden Repeater in jedem Fall eindeutig bestimmen.
- Verschlüsselte fremde Direktnachrichten entschlüsseln.

## Datenschutz

Rohpakete, öffentlich lesbare Kanaltexte, Positionsangaben und Kennungen können personenbezogene oder sensible Informationen enthalten. Die öffentliche Oberfläche zeigt nur freigegebene/erforderliche Daten. Für Rohdaten gelten gesonderte Aufbewahrung, Zugriffskontrollen und Löschregeln. Geheime Kanalschlüssel gehören nicht in den Analyse-Server oder das öffentliche Repository.

## Geprüfte technische Referenzen

- [MeshCore – offizielle FAQ (u. a. Observer, Companion und Repeater)](https://docs.meshcore.io/faq/)
- [meshcore-packet-capture – Companion-Erfassung, Serielle Verbindung und MQTT](https://github.com/agessaman/meshcore-packet-capture)
- [MeshCore Observer – Firmware und MQTT](https://www.meshcore.nexus/)
- [Offband MeshCore – kombiniertes Companion-/Observer-Konzept](https://github.com/OffbandMesh/meshcore-firmware)

**Projektstatus:** Dokumentation der Möglichkeiten; die Integration in den Hessen-Testbot ist noch **nicht** auf der vorhandenen Hardware verifiziert.
