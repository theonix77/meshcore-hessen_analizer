# Betreiberprozedur: Verlust des Admin-E-Mail-Postfachs

## Sicherheitsentscheidung

**Keine öffentliche Recovery-Route, kein Masterpasswort, kein serverseitiger E-Mail-OTP-Bypass.** Auch ein bekanntes Adminpasswort, Zugriff auf einen Browser oder die alleinige Behauptung, Betreiber zu sein, beweist keine ausreichende Berechtigung für eine neue E-Mail-Adresse. Ein kompromittiertes Postfach könnte andernfalls unmittelbar zur vollständigen Kontoübernahme führen.

Die vorhandene Offline-CLI zur Passwortwiederherstellung **ändert keine E-Mail-Adresse** und ist bei verlorener Mailbox allein nicht ausreichend. Sie bleibt absichtlich von dieser Betreiberprozedur getrennt.

## Berechtigter Wiederherstellungsweg

1. Den Vorfall als Betreiberereignis dokumentieren (Zeit, Konto, Grund, Autorisierung, Gerät/Host). Bei Verdacht auf fremden Postfachzugriff zunächst das **Postfach beim Mail-/Domainanbieter sichern** und bestehende Sitzungen über einen berechtigten, noch verfügbaren Administrator widerrufen. Keine Anmeldung oder Testmail über ein mutmaßlich kompromittiertes Postfach verwenden.
2. Betreiberberechtigung **außerhalb des Analyzer-Logins** nachweisen, z. B. gegenüber dem zuständigen Domain-/Hostingprovider über dessen offiziellen Vertrags- und Identitätsprüfungsprozess. Eine Administrator-Mail an dasselbe kompromittierte Postfach reicht nicht. Ohne solchen Nachweis **keine** Änderung freigeben.
3. Wenn die bisherige Mailbox durch den Anbieter sicher wiederhergestellt und deren Passwort/Sitzungen/Weiterleitungen geprüft werden können, wieder auf die **gleiche bereits registrierte Mailbox** zugreifen. Danach regulär mit eigenem Passwort + neuem Code anmelden, ggf. die vorhandene Offline-Passwort-CLI nach gesondertem lokalen Betreiber-Zugriffscheck verwenden. Alle alten Sitzungen/OTP-Codes widerrufen; Audit-/Sicherheitsereignisse kontrollieren.
4. Falls die ursprüngliche Mailbox endgültig nicht wiederherstellbar ist: **Kein automatischer Fallback.** Einen manuellen, dokumentierten Betreiber-/Hostingfreigabeprozess mit unabhängiger Identitätsprüfung und zweiter Freigabe festlegen. Vor einer einmaligen manuellen Änderung: Wartungsfenster, verschlüsselte Sicherung der *eigenen* Analyzer-Datenbank, Restoretest in separatem Testschema, schriftliche Zustimmung, Zugriffsprotokoll und Widerrufsplan. Niemals KeyHelp-interne Datenbanken oder fremde Projekte anfassen. Die technische Umsetzung einer solchen Ausnahme ist **nicht** als getestete Funktion freigegeben.
5. Nach einer zulässigen Wiederherstellung neue Codes und Secrets vergeben, sämtliche bisherigen Sitzungen, OTP- und Step-up-Freigaben invalidieren, Audit-Nachweis sichern und bisherige vertrauenswürdige Kontaktwege benachrichtigen, soweit möglich. Anschließend Zugriff und Ereignisse nachprüfen.

**Ein-Mailbox-Einzelkonto ohne Zugriff auf den Mailanbieter:** Es gibt bewusst **keinen** garantierten Self-Service-Wiederherstellungsweg. Das ist eine Sicherheitsgrenze, kein Anwendungsfehler. Für den Produktivbetrieb sind unabhängige Recovery-Vereinbarungen mit dem Hostinganbieter organisatorisch erforderlich.

**Status:** Vorliegende Anleitung ist eine kontrollierte Notfallprozedur. Eine automatische Änderung der Ziel-Mailbox nach vollständigem Postfachverlust wird nicht programmiert, weil keine unabhängige Betreiberidentität durch den Analyzer allein zuverlässig nachgewiesen werden kann. Die reale Identitätsprüfung und Notfallübung sind offen; daher SEC-10 nicht voll abgenommen.
