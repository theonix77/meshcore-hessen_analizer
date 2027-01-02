# Optionaler XAMPP-Unterordner-Proxy

Die Anwendung wird ausschließlich nach `C:\xampp\htdocs\meshcore-analyzer\` ausgeliefert. Das Frontend wird mit `npm run build -- --mode xampp` erstellt und verwendet `/meshcore-analyzer/` für Assets, API und Status-WebSocket.

**Ohne Proxy** sind Node, Hop-Test, Paketmonitor, Routing und Browserhistorie weiterhin lokal nutzbar. Die Admin-/Backendseiten müssen dann ihren Backendfehler deutlich melden.

**Mit Proxy** kann die beigefügte `htaccess.example` nach Prüfung auf diesem Rechner als `.htaccess` **nur innerhalb des Analyzer-Unterverzeichnisses** verwendet werden. Dafür müssen mod_rewrite und mod_proxy verfügbar sowie `AllowOverride FileInfo` auf dieses eine Verzeichnis erlaubt sein. Andere XAMPP-Projekte sollen unverändert bleiben.

Das Go-Backend erhält für diesen Betriebsmodus die Origin `http://localhost` (ohne 5173), z. B.:

```sh
analyzer -listen 127.0.0.1:8081 -origin http://localhost
```

`http://localhost/meshcore-analyzer/` ist dabei der Browserzugang. Keine unverschlüsselte Freigabe über LAN-IP: Web Serial und Web Bluetooth erfordern sichere Kontexte. In diesem Testbetrieb keine produktiven Adminpasswörter/echten Geheimnisse verwenden. Die sichere Browserbehandlung von `Secure`-Cookies unter HTTP-localhost ist browserabhängig; Adminzugang für Produktivbetrieb nur über HTTPS.

Der Proxy ist **nicht durch CI auf der tatsächlichen XAMPP-Installation geprüft**. Vor Aktivierung Apache-Version, Modulverfügbarkeit, Zugriffsrechte sowie `/api/health` und `/ws/status` testen. Fehlfunktionen der Beispiel-`.htaccess` dürfen andere Projekte nicht beeinflussen; Datei ausschließlich in diesem Unterordner entfernen, falls nötig.

Primärquellen: [Apache RewriteRule-Proxyflag](https://httpd.apache.org/docs/2.4/rewrite/flags.html#flag_p), [Apache WebSocket-Proxy](https://httpd.apache.org/docs/2.4/mod/mod_proxy_wstunnel.html).

## Alternativer tatsächlicher Ordner aus Issue #3

Der frühere Projektordner laut Fehlerliste war `C:\xampp\htdocs\MeshCore Hessen Analizer\`. Dieser Unterordner lässt sich jetzt bei einem **separaten** Analyzer-Build gezielt verwenden (PowerShell):

```powershell
$env:ANALYZER_XAMPP_FOLDER = 'MeshCore Hessen Analizer'
npm run build -- --mode xampp
```

Nur `dist/` in das **passende** Analyzer-Verzeichnis übertragen. URL: `http://localhost/MeshCore%20Hessen%20Analizer/`. Ohne diese Variable bleibt der unveränderte Standard `meshcore-analyzer`. Der CI-Check prüft beide Assetpfade. Keine globalen VHosts, Rewrite- oder Proxyregeln verändern. Lokale Apache-Funktionalität bleibt gesondert abzunehmen.

Vite-`base`: https://vite.dev/config/shared-options.html#base

## Administrator-Erstanlage

[Einmalige Anlage unter Windows und Linux](../../docs/ADMIN_ERSTANLAGE_UND_HAERTUNG.md). Kein Standardkonto und keine öffentliche Registrierung. Alle weiteren Konten durch geschützte Einladung.


## Passkeys und WAF

[Passkeys einrichten, Offline-Recovery und Schutzmaßnahmen](../../docs/PASSKEYS_UND_WAF.md). Nach der lokalen Erstanlage im geschützten Adminbereich Passkeys registrieren. Die zusätzlich erforderliche Anmeldung mit Passkey setzt einen unterstützten Browser und eine konfigurierte HTTPS-Origin mit DNS-Hostname (oder localhost) voraus. Für die tatsächliche öffentlich erreichbare Installation sind die WAF-/Edge-/Origin-Muster separat zu konfigurieren und abzunehmen; keine automatische Aktivierung.
