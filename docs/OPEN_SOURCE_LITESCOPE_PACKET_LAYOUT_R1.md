# R1: MIT-lizenzierte liteScope-Paketbyteabschnitte

Quelle: `RikoDEV/litescope@f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9`, Original `frontend/src/components/PacketDetailPanel.tsx` (`parseHexSections`), Copyright (c) 2026 riko.dev, **MIT**. Lizenztext unverändert unter `third_party/litescope/LICENSE.md`.

Adaptierung: `src/litescopePacketSections.ts` gibt aus dem vorhandenen MeshCore-Binärrahmen ausschließlich **Offset, Länge und Abschnittstyp** für Header, Transportcodes, Pfadkodierung/-hashes und verifizierbare v1-ADVERT-Felder zurück. **Keine verschlüsselten Nutzdaten, privaten Schlüssel, Textnachrichten oder Rohbytes** gelangen in Darstellung oder Export. Unterstützte Pfadhashgrößen sind 1–3 Bytes; 4-Byte-Pfad-Header sind reserviert, nicht zu verwechseln mit den separat freigegebenen Trace-Hashbreiten. Die Anwendung bleibt lokal und verwendet keine Observer-Quelle.

**Abgrenzung:** `Kpa-clawbot/CoreScope@cb38ac356cce6bf4b70317d5481a526ecd0ea401` steht unter GPL-3.0; kein Import. LiteScopes `backend/internal/decoder/decoder.go` kennzeichnet sich selbst als CoreScope-Portierung und wurde trotz MIT-Repositorylizenz **nicht kopiert** (Herkunfts-/GPL-Frage offen). `MeshCore-Beacon/beacon-server@826fa942e6391e75bc697a04d2ae28f719f01df6` steht unter AGPL-3.0; nicht importiert. `yellowcooln/meshcore-health-check@38a95584f2b7c81832a492e3f040476cf4254187` hat im untersuchten Root keine sichtbare Lizenzdatei und ist Observer-orientiert; nicht importiert.

Anbindung: `src/protocol.ts` liefert die strukturierten Abschnitte optional mit, `src/MonitorPanel.tsx` zeigt diese nur datensparsam an; `publicPacketMetadata` bleibt unverändert und entfernt sie beim Export. Regression: `src/litescopePacketSections.test.ts`. Dies ist keine R1-Gesamt-, Browser- oder Hardwareabnahme.
