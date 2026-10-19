import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Station } from "./protocol";
import type { Test } from "./node";
export function NetworkMap({
  stations,
  route,
  onSelect,
  tests = [],
}: {
  stations: Station[];
  route: string[];
  tests?: Test[];
  onSelect: (s: Station) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const map = L.map(ref.current!).setView([50.6, 9], 8);
    // No external tile requests: local coordinate grid protects location privacy.
    const points: L.LatLngTuple[] = [];
    stations
      .filter((s) => s.lat !== undefined && s.lon !== undefined)
      .forEach((s) => {
        const p: L.LatLngTuple = [s.lat!, s.lon!];
        points.push(p);
        const label = document.createElement("span");
        label.textContent = `${s.name} · ${s.source}`;
        L.circleMarker(p, { radius: 8, color: "#50D926", fillOpacity: 0.7 })
          .bindTooltip(label)
          .on("click", () => onSelect(s))
          .addTo(map);
      });
    for (let i = 1; i < route.length; i++) {
      const a = stations.find((s) => s.key === route[i - 1]),
        b = stations.find((s) => s.key === route[i]);
      if (
        a?.lat !== undefined &&
        a.lon !== undefined &&
        b?.lat !== undefined &&
        b.lon !== undefined
      )
        L.polyline(
          [
            [a.lat, a.lon],
            [b.lat, b.lon],
          ],
          { color: "#a6b7aa", dashArray: "5 8" },
        ).addTo(map);
    }
    for (const test of tests.filter((t) => t.reply)) {
      const hashes = test.reply!.hashes;
      for (let i = 1; i < hashes.length; i++) {
        const from = stations.filter((s) => s.key.startsWith(hashes[i - 1])),
          to = stations.filter((s) => s.key.startsWith(hashes[i]));
        const a = from.length === 1 ? from[0] : undefined,
          b = to.length === 1 ? to[0] : undefined;
        if (
          a?.lat !== undefined &&
          a.lon !== undefined &&
          b?.lat !== undefined &&
          b.lon !== undefined
        ) {
          const label = document.createElement("span");
          label.textContent = `Trace ${test.at}: ${test.reply!.snrs[i]} dB · ${test.source}`;
          L.polyline(
            [
              [a.lat, a.lon],
              [b.lat, b.lon],
            ],
            { color: "#50D926", weight: 3 },
          )
            .bindTooltip(label)
            .addTo(map);
        }
      }
    }
    if (points.length)
      map.fitBounds(L.latLngBounds(points), { padding: [35, 35], maxZoom: 12 });
    return () => {
      map.remove();
    };
  }, [stations, route, onSelect, tests]);
  return (
    <>
      <div
        ref={ref}
        className="network-map"
        aria-label="Interaktive Stationskarte"
      />
      <p className="caption">
        Standorte laut lokalem Kontakt. Grün: Trace-Pfad mit eindeutiger lokaler
        Hashzuordnung. Gestrichelt: geplante Route, kein Messnachweis.
        Kartenansicht ohne externe Kachelabfragen.
      </p>
    </>
  );
}
