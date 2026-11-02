# Automatisierte Teilabnahme – 02.11.2026

**Quellstand:** Draft-PR #7, Commit `41e83f23251d162f0c1da91e331eaab7dac7c19e`.
**Primärnachweis:** [GitHub Actions #41429276799](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/41429276799), abgeschlossen mit `success` in allen drei Jobs.

## Tatsächlich bestandene Prüfungen

- **Frontend:** Vite-Produktionsbuild und beide XAMPP-Basispfade; 81 Vitest-Dateien, **362 Tests bestanden**; `npm audit --audit-level=high` meldete **0 Schwachstellen**.
- **Browser:** Chromium/Playwright mit Desktop- und Mobilprojekt, **116 Tests bestanden**. Diese Browserprüfungen verwenden teilweise API-Mocks und sind **kein** vollständiger Browser-zu-echtem-Backend-Abnahmelauf. Im Vite-Testserver-Log stehen erwartungsbedürftige `ECONNREFUSED 127.0.0.1:8081`-Meldungen bei nicht gemockten Status-/Admin-Anfragen; daraus darf keine erfolgreiche reale Browser-Backend-Verbindung abgeleitet werden.
- **Go und MariaDB:** `go test -race -count=1 ./...`, `go vet`, Build und Backup/Restore bestanden. Wiederherstellung: 18 Tabellen, Schema **23**, mit Negativtest für überprivilegierten Restore. `govulncheck` meldet **0 durch den Code erreichte bekannte Schwachstellen**; es nennt zusätzlich drei Befunde in erforderlichen Modulen ohne erkannte betroffene Aufrufe. Das ist keine generelle Garantie der Schwachstellenfreiheit.
- **Compose/TLS:** Echter Backendstart mit MariaDB-TLS, geprüftem Cipher, Migrationen, Rechteprüfung und Negativtests laut [Compose-CI-Job](https://github.com/theonix77/meshcore-hessen_analizer/actions/runs/41429276799).

## Weitere technische Abnahme (nach dem ersten grünen CI-Lauf)

Eine zusätzliche **echte** Browser-zu-Go-/MariaDB-TLS-Abnahme wird in
`playwright.live-backend.config.ts`, `tests/live-backend.spec.ts` und
`deploy/compose/ci-tls-test.sh` festgelegt. Sie prüft Desktop/Mobil,
`/api/health`, `/api/status`, den Status-WebSocket, eine fremde Origin
und gesperrte anonyme Admin-/Observer-API. Diese Tests dürfen **erst nach
einem tatsächlich erfolgreichen neuen GitHub-Job** als bestanden gelten.

## Verbleibende Freigabegrenzen

1. **Noch keine reale BLE-/WebSerial-, Companion-Firmware-, Hop-/Funk- und Mehrbroker-/Observer-E2E-Abnahme** an der tatsächlichen Hardware.
2. **Keine SMTP-/E-Mail-OTP- oder KeyHelp-/Apache-/WebSocket-Zielsystemabnahme** am vorgesehenen Host; produktive Systeme und Raspberry Pi/TestBot wurden nicht verändert.
3. **Paketbau separat prüfen:** Der bisherige `build-packages.yml` lief nur auf dem alten Entwicklungsbranch. Er wird nun zusätzlich für Pull Requests ausgeführt, checkt ausdrücklich den **PR-HEAD** aus, verlangt Go **1.26.10** passend zu `go.mod`/CI und führt Unit-, Browser-, Go-Race-Tests und SHA-256-Paketprüfung durch. Fünf ZIPs sind erst nach **erfolgreichem** Paket-Job als geprüfte Vorab-Downloads zu behandeln.
4. Die dokumentierte Funktionsmatrix ist kein Nachweis der vollständigen Funktionsparität aller Fremdprogramme. Rechtlich nicht freigegebener Fremdcode bleibt ausgeschlossen.

**Status:** Automatisierte CI bestanden, Release-/Hardware-/Hosting-Freigabe noch offen. Kein Merge, keine Aktivierung von MQTT/Observer oder produktiven Diensten.
