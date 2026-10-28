# Apache + KeyHelp: verbindliches Hosting- und Deploymentkonzept (Release R1)

> **Aktuelle R1-Datenbankvorgabe:** KeyHelp stellt MySQL/MariaDB bereit; die Analyzer-Standarddatenbank ist **MariaDB/MySQL**, siehe [`DATENBANK_MARIADB_R1.md`](DATENBANK_MARIADB_R1.md). Früher genannte SQLite-Beschreibungen und Backupwege gelten nicht mehr als primäre Betriebsanleitung. XAMPP-Unterordner `/meshcore-analyzer/` bei Vite-Build berücksichtigen.

**Stand:** 19.10.2026. Diese Datei gehört zum verbindlichen Codex-Auftrag und ergänzt `AGENTS.md`, `docs/UMSETZUNGSFREIGABE.md` und das Pflichtenheft.

## Verifizierte Ausgangslage

Der Betreiber stellt **einen produktiven Apache-Webserver bereit, auf dem KeyHelp die vorhandenen Webseiten und Domains verwaltet**. Es handelt sich **nicht** um einen bislang unbenutzten Apache-Server. Die Anwendung muss so aufgebaut und ausgeliefert werden, dass vorhandene Webseiten, KeyHelp, E-Mail-/Zertifikatsverwaltung und produktive Dienste nicht verändert oder gestört werden.

Nicht bekannt und daher **nicht zu erraten**: OS/Distribution und Version des Servers, KeyHelp-Version, Apache-Version/Module, Root-/SSH-Rechte, Möglichkeit für `systemd` oder eigene Container, verfügbare Ressourcen, DNS-/Subdomain-Wahl, Firewall, Backup-System. **Vor realem Deployment** die fehlenden Daten durch lesende Bestandsaufnahme und Betreiberfreigabe klären. Codex entwickelt und testet zunächst in seiner eigenen isolierten Umgebung.

## Verbindliche Architektur, Umsetzung R1

| Teil | Implementierung | KeyHelp-Betrieb |
|---|---|---|
| Webfrontend | React + TypeScript, gebündelt mit Vite | Als **statische Build-Dateien** im Webroot einer **eigenen, in KeyHelp angelegten Subdomain** oder über den Proxy erreichbar; keine WordPress-/PHP-Abhängigkeit |
| Karten/Traces | Leaflet **oder** MapLibre, je nach nachweislich passender Integration | Tile-/Attributionsbedingungen einhalten; kein zweiter Reichweiten-/Geländeplaner |
| Backend | **Go**, eigenständiger API-Dienst mit wenigen Runtime-Abhängigkeiten | Nicht in Apache/PHP hineinprogrammieren: eigener Prozess/Service auf privatem Loopback-Port oder anderer ausdrücklich freigegebener Host |
| Datenbank | **MariaDB/MySQL** für R1 mit Migrationen, geprüften Benutzerrechten und Backup-/Restoreverfahren | Separate Datenbank/Accounts; keine Dumps oder Zugangsdaten im öffentlichen Webroot |
| Alternative Datenbank | PostgreSQL in R1 **nicht** erforderlich | Bestehende produktive KeyHelp-/MariaDB-Instanzen nicht ohne gesonderte Freigabe verändern |
| API | REST, Auth-/Validierungs-/Rate-Limit-Konzept | Ausschließlich freigegebene Routen via HTTPS Reverse Proxy unter eigenem Namespace (z. B. `/api/`) |
| Echtzeitkanal | WebSocket-Unterstützung für echte freigegebene Ereignisse/Backendstatus | Proxy mit getesteten Upgrade-Headern; **keine simulierten Funk-Live-Daten** |
| MQTT/Observer | Standardmäßig **deaktiviert**, Konfiguration und Aktivierung nur in der 2FA-geschützten Admin-GUI | Kein öffentlicher MQTT-/Observer-Bereich; Änderungen verlangen Step-up und werden auditiert. |
| Deployment | Native Build-/Service-Anleitung **und** Docker Compose für Entwicklungs-/Testumgebung | Docker auf Produktivserver **optional und erst nach Kapazitäts-/Rechteprüfung**; **nicht voraussetzen** |

**Datenschutz:** Lokale Node-Verbindung und persönliche Hop-Tests erfolgen browserseitig. Persönliche Kontakte/Logs/Schlüssel werden nicht automatisch an das Go-Backend gesendet. Die MariaDB-Anbindung verarbeitet keine solchen Inhalte ohne separates Opt-in.

## KeyHelp-spezifische Integration

1. Für den Analyzer **eine eigene Domain/Subdomain in KeyHelp verwalten**; Name erst nach Betreiberfestlegung verbindlich wählen. Bestehende WordPress-Seiten und deren Apache-VHosts nicht antasten.
2. Im ersten Schritt ist das Vite-Frontend statisch unter KeyHelp testbar. Ein echter zentraler Go-API-Dienst benötigt zusätzlich die Berechtigung, einen dauerhaften Prozess oder Container zu betreiben.
3. Wenn die Voraussetzungen vorliegen: Backend als **nicht privilegierter** Dienst betreiben, nur an `127.0.0.1` oder eine anderweitig isolierte lokale Adresse binden; keinen öffentlichen Backend-Port voraussetzen.
4. API und WebSocket über **domainspezifische Apache-Einstellungen innerhalb von KeyHelp** konfigurieren; je nach KeyHelp-/Apache-Version unterstützte Module prüfen. Auf dem Produktivserver keine direkt überschriebenen oder von KeyHelp verwalteten VHost-Dateien als primären Installationsweg bearbeiten.
5. Bestehende **Let's-Encrypt-/ACME-Challenge**-Routen müssen erhalten bleiben. Proxy-Regeln mit Domain und Zertifikatserneuerung abgleichen; keine pauschale Root-Proxyregel, die die Challenge versehentlich abfängt.
6. SPA-Routing durch geeignete Fallback-Konfiguration oder Hash-Routing implementieren, sodass Deep Links direkt im Browser funktionieren. Keine pauschale Rewrite-Regel, die `/api/`, `/ws/`, `/.well-known/` oder reale Assets verschluckt.
7. **Test vor Aktivierung:** KeyHelp-Sicherungsstand, Apache-Konfigurationstest, nur betroffene Subdomain, dann HTTPS/API/WebSocket/SSL-Erneuerbarkeit und bestehende Webseiten prüfen. Änderungen nur nach ausdrücklicher Freigabe; Rollback dokumentieren.
8. Kein Zwang zu zusätzlichem Nginx, kein Austausch von Apache, **keine Änderung globaler HTTP-/HTTPS-Ports**, kein unbeabsichtigtes Überschreiben der KeyHelp-Konfiguration.
9. Dokumentiere einen **statischen Frontend-Modus** ohne Go-Backend, der die Browser-Node-/Hop-Testfunktionen soweit möglich ermöglicht und zentrale Funktionen ehrlich als nicht verfügbar behandelt.
10. Liefere in `deploy/keyhelp/` **versionierte kommentierte Beispielkonfigurationen und ein deutsches Schritt-für-Schritt-Deployment**, kein ungeprüft direkt auf einem beliebigen KeyHelp-Server ausführbares Skript.

## Wichtige Umsetzungshinweise und Gegenprüfungen

- Ein Apache-VHost liefert statische Dateien und kann als Reverse Proxy dienen. **Er startet nicht automatisch einen Go-Prozess**. Rechte und Dienstverwaltung müssen vor Produktivbetrieb geklärt werden.
- Apache dokumentiert, dass ab Version 2.4.47 `mod_proxy_http` WebSocket-Upgrades handhaben kann; ältere Installationen können andere Regeln/Module benötigen. **Keine erfundenen Menüpfade, Module oder Konfigurationsannahmen.**
- `docker compose up` ist ein isolierter Entwicklungs-/Testpfad. Auf einem von KeyHelp verwalteten Produktivserver darf es keine Konflikte mit Apache-Ports 80/443 und bestehenden Datenbanken verursachen. Ports nur an Loopback veröffentlichen, falls überhaupt erforderlich.
- MariaDB-Backups müssen einen konsistenten Datenbank-Snapshot, Manifest/Prüfsumme und einen geprüften Restore in **separater isolierter Testdatenbank** verwenden. Keine produktiven Dumps im Webroot und kein unautorisierter produktiver Restore. Maßgeblich: `DATENBANK_MARIADB_R1.md` und `SICHERHEIT_ADMIN_R1.md`.
- Sollten Root-Zugriff oder dauerhafte Go-Prozesse auf dem KeyHelp-Server nicht möglich sein, **nicht** stillschweigend Funktionsfähigkeit behaupten: Frontend dort hosten, Backend optional auf einem getrennten freigegebenen Host bereitstellen oder beim vorhandenen Browser-lokalen Modus bleiben. Entscheidung und Grenzen dokumentieren.
- Der **produktive Raspberry Pi 4 B mit 1 GB RAM, Hessen-Testbot und Uptime Kuma** ist **nicht** das vorgeschriebene Analyzer-Backend und bleibt in R1 unberührt.

## Deaktivierte MQTT-/Observer-Vorbereitung

Ein berechtigter Administrator verwaltet MQTT-Brokerziel, TLS-CA, Client-/Observer-Kennung und Aktivierungsstatus in der geschützten Admin-GUI. Vor jedem Speichern ist eine frische Passwort-plus-E-Mail-Code-Bestätigung erforderlich. Das MQTT-Passwort und der optionale Benutzername werden mit AES-256-GCM verschlüsselt in MariaDB gespeichert und niemals zurück an den Browser übertragen. Der dafür notwendige 32-Byte-Masterkey `ANALYZER_CONFIG_KEY` bleibt als Base64-Wert außerhalb von Datenbank, Webroot und Repository in der privaten Prozessumgebung; ohne ihn können neue Zugangsdaten nicht gespeichert oder genutzt werden.

- `ANALYZER_MQTT_BROKER`: vorbereitetes Brokerziel; für späteren Betrieb ist `mqtts://` mit freigegebenem Host vorgesehen.
- `ANALYZER_MQTT_CA_FILE`: private CA-/Vertrauenskette außerhalb des Webroots.
- `ANALYZER_OBSERVER_ID`: eindeutige, serverseitig verwaltete Observer-Kennung.

Diese Variablen stellen **keine Aktivierung** dar. Der aktuelle Build hält MQTT und Observer fest deaktiviert, startet keinen Subscriber und öffnet keinen zusätzlichen Port. Eine spätere Aktivierung benötigt die gesonderte technische Freigabe, Implementierung und Sicherheitsabnahme.

## Verbindlicher Abnahmetest: KeyHelp-Koexistenz

1. Statische Frontend-Dateien sind über die in KeyHelp verwaltete Test-Subdomain per HTTPS abrufbar (vor dem Live-Test in isolierter Umgebung mit entsprechendem Apache-Profil nachstellen).
2. API/WebSocket laufen im Full-Mode hinter dem Apache-Reverse-Proxy, ohne direkte Backend-Portfreigabe; Health/Fehlerantworten werden getestet.
3. `/.well-known/acme-challenge/`, gewöhnliche Web-Dateien, SPA-Deep-Links, `/api/` und `/ws/` werden nicht gegenseitig falsch geroutet.
4. Kein globaler Apache-Portwechsel, kein neuer Front-Proxy und keine Änderungen an anderen KeyHelp-Domains.
5. Test, Backup-/Rollback-Anleitung und eine explizite Liste der noch nicht am echten Server prüfbaren Annahmen liegen vor.
6. Ohne verfügbare echte Serverzugänge **keine** Aussage „auf KeyHelp produktiv getestet“.

## Primärquellen

- KeyHelp Knowledge Base, [Konfigurationsdateien & Speicherpfade](https://kb.keyhelp.de/article/konfigurationsdateien-speicherpfade-118.html) — Warnung vor überschriebenen manuellen Änderungen und KeyHelp-Pfade.
- KeyHelp-Community, [Herstellerantwort zur Apache-Proxyweiterleitung](https://community.keyhelp.de/viewtopic.php?t=10121) (Florian, Keyweb AG, 16.11.2020).
- [Apache HTTP Server 2.4 / WebSocket-Proxy](https://httpd.apache.org/docs/2.4/mod/mod_proxy_wstunnel.html) — `mod_proxy_http`-Upgrade ab 2.4.47.

**Hinweis:** Die genannten Quellen begründen den technischen Ansatz, nicht die konkrete Kompatibilität mit der unbekannten lokalen KeyHelp-Installation. Diese muss beim Deployment geprüft werden.

## Betreiber-CLI: verloren gegangenes Adminpasswort

Ausschließlich nach Identitätsprüfung und durch einen berechtigten Serverbetreiber mit gesicherter Analyzer-Datenbankverbindung: `-recover-admin <bestehende E-Mail> -confirm-admin-recovery`, neues Passwort aus `ADMIN_RECOVERY_NEW_PASSWORD`. Passwort nicht als Kommandozeilenargument, im Shell-Verlauf oder in Git hinterlegen. Der Vorgang invalidiert alle Sessions, OTP-Challenges, offene Admin-E-Mail-Änderungsanträge und vom Konto erstellte Einladungen, behält aber die verifizierte E-Mail-Adresse. E-Mail-Code bleibt beim nächsten Login Pflicht. Zuerst mit separater MariaDB-Testinstanz abnehmen; keine produktive KeyHelp-Wiederherstellung durch CI nachgewiesen.

## Admin-Backupverwaltung – zusätzliche isolierte Dateipfade

Optional `ANALYZER_BACKUP_DIR` (privater SQL-Ordner **außerhalb des Webroots**) und `ANALYZER_PUBLIC_ROOT` (tatsächliches öffentliches Analyzer-Verzeichnis) in der **serverseitigen** Go-Prozessumgebung setzen. Beide Verzeichnisse müssen real vorhanden und absolute Pfade sein. Verzeichnisrechte sollen nur dem berechtigten Backup-/Dienstbenutzer Zugang erlauben; SQL-/Manifestdateien 0600. Keine Symlinks, kein Upload ins Webroot, keine globale Apache-Änderung. Bei falscher Konfiguration meldet die Backup-GUI keine verwendbaren Backups. Backup-/Restore-CLI ist für lokale isolierte Datenbanken dokumentiert; kein Restore in KeyHelp-interne Datenbanken. Weiteres: [BACKUP_ADMIN_R1.md](BACKUP_ADMIN_R1.md).
