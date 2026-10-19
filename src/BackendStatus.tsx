import { useEffect, useRef, useState } from "react";
export function BackendStatus() {
  const [status, setStatus] = useState("Nicht verbunden"),
    socket = useRef<WebSocket | null>(null);
  useEffect(
    () => () => {
      socket.current?.close();
    },
    [],
  );
  async function connect() {
    socket.current?.close();
    try {
      const r = await fetch("/api/status");
      if (!r.ok) throw Error();
      const v = await r.json();
      if (v.source !== "backend") throw Error();
      setStatus(`Erreichbar · ${v.recorded_starts} gespeicherte Dienststarts`);
      const ws = new WebSocket(
        `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws/status`,
      );
      socket.current = ws;
      ws.onmessage = (e) => {
        try {
          const d = JSON.parse(e.data);
          if (d.source === "backend")
            setStatus(
              `Statusstream aktiv · ${d.uptime_seconds} Sekunden Laufzeit · ${d.time}`,
            );
        } catch {
          setStatus("Ungültiger Statusrahmen");
        }
      };
      ws.onerror = () => setStatus("Statusstream nicht erreichbar");
      ws.onclose = () => {
        if (socket.current === ws) setStatus("Statusstream getrennt");
      };
    } catch {
      setStatus(
        "Backend nicht erreichbar. Lokale Funktionen bleiben verfügbar.",
      );
    }
  }
  return (
    <>
      <button onClick={connect}>Backend und Statusstream prüfen</button>
      <button
        onClick={() => {
          socket.current?.close();
          socket.current = null;
          setStatus("Nicht verbunden");
        }}
      >
        Statusstream trennen
      </button>
      <p role="status">{status}</p>
    </>
  );
}
