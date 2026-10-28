# R1 – liteScope Hash-Matrix tatsächlich im Analyzer integriert (27.10.2026)

## Open-Source-Quelle und Lizenzentscheidung

- Entwickler: riko.dev, Projekt `RikoDEV/litescope`.
- Quellstand: `f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9`.
- Original: [frontend/src/components/HashMatrix.tsx](https://github.com/RikoDEV/litescope/blob/f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9/frontend/src/components/HashMatrix.tsx).
- Original-Lizenz: **MIT** (Copyright (c) 2026 riko.dev), vollständiger Lizenztext unverändert in `third_party/litescope/LICENSE.md`.
- Adaption: `src/litescopeHashMatrix.ts`, `src/LiteScopeHashMatrixPanel.tsx`, `src/LiteScopeHashMatrix.css`, `src/litescopeHashMatrix.test.ts`.
- Einbindung in **dieselbe Anwendung**, Menü **„Regionen & Routing“** über `src/main.tsx`.

Damit wird die originale liteScope-Komponente tatsächlich als Grundlage für eine interaktive, funktional angepasste Matrix wiederverwendet. Die MIT-Lizenz erlaubt die Anpassung und Weitergabe mit erhaltenem Copyright-/Lizenzhinweis. Es gibt keine ungeprüfte Übernahme aus HopRadar, CoreScope, Beacon oder Mesh Health Check. Kein neues NPM-Paket wird eingeführt.

## Tatsächlicher Funktionsumfang und Anpassungen

Die Upstream-Komponente verwendet React/MUI, React Router, i18next und serverseitige Matrixdaten einer Observer-/Analyzer-Schicht. Diese Abhängigkeiten werden **nicht** in das bestehende R1-Frontend eingezogen. Die lokalen Analysefunktionen wurden daher für die vorhandene React-Web-App und ihre bereits bekannten `Station`-Datensätze umgebaut.

- 16 × 16 = 256 Felder für das erste Hashbyte (`00` bis `FF`).
- Darstellung der ausschließlich lokal bekannten Companion-Kontakte und Repeater (`type === 2`).
- Umschaltung nach 1, 2 und 4 **Byte** langen Präfixen; bei 2/4 Byte bleibt die Matrix eine **erste-Byte-Übersicht**, während die Detailansicht die vollständigen Präfixgruppen trennt.
- Unterscheidung zwischen belegten ersten-Byte-Bereichen und tatsächlicher **Präfixmehrdeutigkeit** unter lokal bekannten Repeater-Public-Keys, inklusive gruppierter Namen. Gleicher erster Bytebereich bei zwei Byte bedeutet ausdrücklich **keine** 2-Byte-Kollision.
- Deduplizierung von vollständig identischen 32-Byte-Public-Keys, Ausschluss ungültiger Keys, Begrenzung der Anzeige auf 256 Zellen, keine potenziell Milliarden Zellen bei 4 Byte.
- Responsives HTML/CSS, Tastaturbedienbarkeit durch Buttons, Hell-/Dunkelmodus der bereits vorhandenen Anwendung.
- Ein Repeater in der Detailansicht kann über **„Zum Hop-Test hinzufügen“** an den bereits vorhandenen manuellen Hop-Test übergeben werden. Das wählt lediglich den lokalen Kontakt als Route; ein Trace wird dadurch nicht gesendet.
- Keine automatische Funkübertragung, kein Websocket, keine Observer-/MQTT-Verbindung, kein neues Adminrecht, kein Speichern oder Hochladen dieser Daten.

## Sicherheits- und Dateninterpretation

**Ein gemeinsamer verkürzter Hash ist kein Nachweis, dass zwei Repeater in Funkreichweite stehen, miteinander kollidieren, ein Paket weitergeleitet haben oder online sind.** Die Matrix zeigt nur mögliche Mehrdeutigkeit bei der lokalen Kennungsauflösung. Kontakte werden auch ohne frischen Funkempfang als „bekannt“ bezeichnet, nicht als „aktiv“. Es gibt keine globale Netzabdeckung, keine erfundenen Live-Daten und keine Verarbeitung privater Nachrichtentexte.

## Verbindlicher Teststatus

Die neue Datei `src/litescopeHashMatrix.test.ts` enthält sieben gezielte Vitest-Testfälle: leere Matrix, Public-Key-Deduplizierung und Ausschluss, 1-Byte-Kollision, 2-Byte-Abgrenzung, 4-Byte-Begrenzung/Kollision, Unterscheidung anderer Kontakte sowie Ablehnung unbekannter Hashbreiten.

**Diese Tests sind auf GitHub hinzugefügt, aber noch nicht in einem vollständigen Node-24-/Vitest-/Playwright-/Browserdurchlauf ausgeführt.** Der erfolgreiche ältere R1-Lauf (210/210 Vitest und 68/68 Playwright) bezieht sich auf den veröffentlichten Stand **vor** dieser Komponente. Aufgrund der derzeit nicht verfügbaren lokalen Ausführungsumgebung wäre es falsch, die neue Integration als „getestet/grün“ oder als Release zu bezeichnen.

Vor Merge zwingend:
```sh
npm ci
npm test
npm run build
npm run test:e2e -- --workers=1
npm audit --audit-level=high
```
Die bestehende Go-/MariaDB-Suite sowie XAMPP-/KeyHelp-Pfade bei der vollständigen neuen R1-Freigabe ebenfalls prüfen.

## Konfliktfreier Zusammenschluss mit Codex' lokalem Adminstand

Die Anpassung betrifft nur `src/main.tsx` an zwei eindeutigen Stellen (Import und Einhängen der Matrix), die neuen Matrixdateien und Dokumentation. `src/Admin.tsx`, `backend/store.go`, `backend/prepared_services.go`, `backend/migrations/` sowie der nicht auf GitHub gepushte Codex-Änderungssatz vom 27.10.2026 werden absichtlich **nicht verändert**. PR bleibt Draft, `main` und bereits veröffentlichte Releases unverändert.
