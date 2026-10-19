# Installation neben bestehenden KeyHelp-Webseiten

Diese Anleitung ist ein Bereitstellungsentwurf. Am Produktivserver wurde nichts geändert oder getestet. Die Beispiele sind keine automatisch ausführbare Installation.

## 1. Bestandsaufnahme durch den Betreiber

KeyHelp-/Apache-/OS-Version, erlaubte eigene Dienste, Shell-/Administrationsrechte, freie Ressourcen, Backup, Domain und Zertifikatserneuerung feststellen. Bestehende Websites dokumentieren und Konfiguration sichern. Keine generierten KeyHelp-VHosts direkt überschreiben. Der passende Weg für domainspezifische Apache-Direktiven ist versionsabhängig; es wird kein Menüpfad vorausgesetzt.

## 2. Statischer Modus (ohne Backend)

Lokal Node.js 24 installieren, im Repository `npm ci` und `npm run build` ausführen. Ausschließlich den Inhalt von `dist/` in das Webroot einer eigens in KeyHelp verwalteten Analyzer-Subdomain kopieren. Niemals Repository, `.env`, Datenbank oder Go-Quellen ins Webroot laden.

HTTPS über die bestehende KeyHelp-Verwaltung einrichten. Vorhandene Zertifikate und ACME-Einstellungen unverändert lassen. Hash-Routing (`/#Hop-Test`) funktioniert ohne Rewrite. API-/Proxyregeln sind im statischen Modus nicht nötig. Lokale Node-Verbindung, Traces, Karte, Parser und Historie bleiben browserseitig nutzbar. Der optionale Backendtest meldet dort ehrlich fehlende Erreichbarkeit.

## 3. Optionaler Go-Dienst

Nur falls eigene dauerhafte Prozesse erlaubt sind: Go 1.26.9 oder kompatible Sicherheitsaktualisierung verwenden. In `backend/` zunächst `go test ./...`, anschließend `go build -trimpath -o analyzer .` auf der Zielarchitektur bauen. Alternativ passend cross-kompilieren; SQLite benötigt kein CGO.

Ein eigener unprivilegierter Dienstbenutzer erhält ein privates Datenverzeichnis außerhalb des Webroots, beispielsweise `/var/lib/meshcore-analyzer` (0700). Die Binärdatei liegt beispielsweise unter `/opt/meshcore-analyzer`. Die Beispiel-Unit nach Bestandsaufnahme an Pfade, Benutzer und echte HTTPS-Origin anpassen. `127.0.0.1:8081` auf Portkonflikte prüfen. Keine globale Portänderung; keine öffentlichen Backend-Ports öffnen.

Der Dienst wird separat gestartet, nicht durch Apache. Ohne Rechte für systemd ist eine vom Hoster unterstützte Prozessverwaltung nötig; andernfalls beim statischen Modus bleiben. Der produktive Raspberry Pi ist keine Ausweichplattform.

## 4. Nur die neue Subdomain anbinden

`apache-domain.conf.example` ist ein Direktivenfragment für die Analyzer-Domain. Apache >= 2.4.47 mit `mod_proxy` und `mod_proxy_http` kann das WebSocket-Upgrade übernehmen. Ältere Versionen vor Einsatz individuell prüfen; nicht ungeprüft übernehmen. `mod_headers` wird für die angegebenen Header benötigt.

Die Regeln erfassen nur `/api/` und `/ws/`. `/.well-known/acme-challenge/`, `/`, bestehende Dateien und alle anderen Websites bleiben außerhalb dieser Proxyregeln. Kein zusätzlicher Nginx, keine Änderung an Listen 80/443, keine Anpassung fremder Zertifikate oder MariaDB.

## 5. Abnahme vor Freigabe

- Konfigurationstest mit dem auf dem Server verfügbaren Apache-Werkzeug (z. B. `apachectl configtest`) und Prüfung des KeyHelp-Sicherungsstands.
- Startseite/Assets und `/#Hop-Test` über HTTPS testen. Unter eigener Testdatei prüfen, dass ACME-Challenges tatsächlich unverändert erreichbar bleiben.
- Full-Mode: `/api/health`, `/api/status` und WebSocket `/ws/status` mit der echten Origin testen. WebSocket liefert Backendstatus, keine Funkdaten.
- Bestehende Websites und deren TLS-Zertifikate vor/nach Änderung vergleichen; Erneuerungsweg prüfen.
- BLE-/USB-Freigabedialog am eigenen Testgerät, Trennen und erneutes Verbinden, einen sparsamen Trace, Timeout und lokale Löschung prüfen.

Die automatisierten lokalen Tests ersetzen diese echte KeyHelp-/HTTPS-Abnahme nicht.

## Update und Rückbau

Frontendbuild in ein neues Releaseverzeichnis legen; erst nach Prüfung die neue Subdomain auf diesen Stand umstellen. Altes Release behalten. Backend sichern und stoppen, Binärdatei ersetzen, Dienst starten und Health prüfen. Bei Fehlern alte Binärdatei/Frontend wieder verwenden; bei künftigen inkompatiblen Migrationen auch die passende Datenbanksicherung wiederherstellen.

Für vollständigen Rückbau nur den neu angelegten Analyzer-Dienst stoppen und seine domainspezifischen Proxyregeln entfernen. Keine anderen KeyHelp-Dienste oder Websites verändern. Sicherungen zunächst aufbewahren.

## Backup / Wiederherstellung

Als Dienstbenutzer: `analyzer -db /var/lib/meshcore-analyzer/analyzer.db -backup /privater/backup/analyzer-2026-10-19.db`. Ziel muss neu sein. `VACUUM INTO` erstellt einen konsistenten SQLite-Snapshot einschließlich bestätigter WAL-Transaktionen. Eine live geöffnete `.db` allein darf nicht kopiert werden.

Wiederherstellung: Dienst stoppen, bestehende Datenbank samt WAL/SHM als Einheit in ein separates Sicherungsverzeichnis verschieben; Snapshot in ein frisches Datenverzeichnis kopieren, Dienstbenutzer/0700-Verzeichnis und 0600-Datei prüfen, Dienst starten und `/api/status` kontrollieren. Alte WAL/SHM-Dateien nicht mit dem Snapshot mischen. Die automatisierten Tests öffnen einen solchen Snapshot erneut und prüfen die Datensätze.

Browserhistorien gehören nicht zum Serverbackup. Nutzer exportieren sie ausdrücklich selbst als JSON.
