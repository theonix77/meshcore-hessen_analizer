# Erste Administratoranlage und Härtung

## Einmalige Kontoanlage

Die Installation legt kein Konto und kein Standardpasswort an. Normale Nutzer benötigen kein Konto. Die zentrale Administration ist bewusst nicht in der öffentlichen Navigation verlinkt. Der Betreiber legt das erste Konto einmalig direkt mit dem Backend-Programm an, nicht über die öffentlich erreichbare Website. Weitere Konten werden danach im geschützten Adminbereich eingeladen. Die bestehenden deaktivierten Module bleiben aus.

Vorher MariaDB-Zugang, HTTPS-Origin, `ADMIN_OTP_SECRET` und SMTP gemäß dem KeyHelp-/XAMPP-Handbuch konfigurieren. Die folgenden Befehle setzen eine bereits passend konfigurierte Prozessumgebung und ein Backend-Binary voraus. Die Platzhalter-E-Mail durch die eigene gültige, kontrollierte Mailadresse ersetzen.

Linux (lokale geschützte Betreiberkonsole, im Backend-Verzeichnis):

```bash
read -r -s -p 'Erstes Adminpasswort: ' ADMIN_BOOTSTRAP_PASSWORD
printf '\n'
export ADMIN_BOOTSTRAP_PASSWORD
./analyzer -bootstrap-admin eigene-mail@example.invalid
unset ADMIN_BOOTSTRAP_PASSWORD
```

Windows PowerShell (im Backend-Verzeichnis):

```powershell
$secure = Read-Host "Erstes Adminpasswort" -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
    $env:ADMIN_BOOTSTRAP_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
    .\analyzer.exe -bootstrap-admin eigene-mail@example.invalid
    if ($LASTEXITCODE -ne 0) { throw "Erstanlage fehlgeschlagen" }
} finally {
    Remove-Item Env:ADMIN_BOOTSTRAP_PASSWORD -ErrorAction SilentlyContinue
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
}
```

Mindestens 15 Bytes, besser ein langes einzigartiges Passwort aus einem Passwortmanager. Das Passwort nicht in die Kommandozeile, dauerhafte Umgebungsdatei oder ins Protokoll schreiben. Die Prozessumgebung ist für privilegierte lokale Prozesse unter Umständen lesbar; deshalb nur eine vertrauenswürdige Betreiberkonsole verwenden. Der CLI-Befehl startet keinen HTTP-Dienst. Ein vorhandenes Konto verhindert weitere Bootstrap-Aufrufe; für ein verlorenes Passwort das bereits dokumentierte Offline-Recovery-Verfahren verwenden. Bei erfolgreicher Erstanlage wird ein Audit-Ereignis ohne Passwort gespeichert.

Nach dem regulären Backendstart die eigene Analyzer-URL unmittelbar mit dem Fragment `#Administration` aufrufen (unter XAMPP auch im konfigurierten Unterordner). Bei der Erstanmeldung ohne registrierten Passkey entsteht die Adminsession erst mit Passwort und gültigem E-Mail-Einmalcode. Unter **Passkeys** zwei unabhängige Schlüssel registrieren; danach ist zusätzlich bei jeder Anmeldung eine gültige WebAuthn-Signatur mit Benutzerverifikation erforderlich. Jede Registrierung beendet alle bisherigen Sitzungen. Siehe [Einrichtung und Offline-Wiederherstellung](PASSKEYS_UND_WAF.md). Kein sichtbarer Admin-Menüpunkt, keine öffentlich zugängliche Erstregistrierung.

## Abnahme vor öffentlichem Betrieb

- Gewählte Subdomain ausschließlich über HTTPS betreiben; Backends nur lokal erreichbar, kein direkt öffentlich erreichbarer Go-, MariaDB- oder MQTT-Verwaltungsport.
- KeyHelp-spezifische Apache-Konfiguration in der neuen Subdomain prüfen. Request-Timeouts, Header-/Bodygrenzen und sichere Weitergabe der realen Client-IP testen. Fremde Forwarding-Header dürfen nicht zur IP-Fälschung führen.
- Vorgelagerten DDoS-Grundschutz des Hosting-Anbieters am konkreten Server abnehmen und bei Bedarf einen zusätzlichen Edge-Dienst sowie die [WAF- und Origin-Konfigurationsmuster](PASSKEYS_UND_WAF.md) mit ModSecurity und gepflegtem OWASP CRS durch Betreiber konfigurieren und mit harmlosen Testanfragen verifizieren. Bei einem Edge-Dienst den direkten Origin-Zugriff auf den autorisierten Proxy beschränken, ohne andere KeyHelp-Websites zu stören. WebSockets, SMTP, ACME und getrennte Gateway-Zugänge funktional prüfen. Das Apache-Muster enthält zusätzlich eine bewusst deaktivierte Admin-IP-/VPN-Zugriffsbeschränkung; hierfür müssen die realen Betreiber-Netze bekannt sein und die Client-IP-Auflösung verifiziert sein. Keine globalen Änderungen ohne Freigabe.
- Go-Zugriffsgrenzen, persistente Login-Limits, CSRF, Rollen, Step-up, Recovery, Backup, Ausfallszenarien und Audit in einer isolierten Installation prüfen. CI-Secret-Scanner und CodeQL-Befunde bewerten. OWASP ASVS 5.0 gegen die tatsächliche Installation prüfen, unabhängigen Sicherheits-/Lasttest vor Freigabe durchführen.
- Kein Lastangriff gegen produktive Infrastruktur. Kein Testbot-/Pi-/Produktivzugriff in diesem Auftrag.

Quellen: [OWASP ASVS 5.0](https://github.com/OWASP/ASVS), [Apache mod_reqtimeout](https://httpd.apache.org/docs/2.4/mod/mod_reqtimeout.html), [Gitleaks](https://github.com/gitleaks/gitleaks/tree/v8.24.3), [GitHub CodeQL](https://github.com/github/codeql-action).


Contabo stellt laut [offizieller Anbieter-Dokumentation](https://help.contabo.com/de/support/solutions/articles/103000269957-verf%C3%BCgt-mein-server-%C3%BCber-einen-ddos-schutz-) den vorgelagerten DDoS-Grundschutz für alle Server und Webspace-Pakete automatisch und kostenfrei bereit (geprüft am 02.01.2027). Das bestätigt die allgemeine Anbieterleistung, nicht die individuelle Betriebsabnahme oder eine Garantie gegen sämtliche Angriffe. Ein zusätzlicher HTTP-Edge-Dienst ist davon zu unterscheiden. Die produktive WAF-/Origin-Konfiguration auf KeyHelp und die Prüfung der konkreten Analyzer-Installation bleiben offen.
