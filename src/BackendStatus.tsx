import { useEffect, useRef, useState } from "react";
import { apiBase, wsStatusUrl } from "./apiPaths";

export function BackendStatus() {
  const [status, setStatus] = useState("Nicht verbunden");
  const socket = useRef<WebSocket | null>(null);
  const request = useRef<AbortController | null>(null);
  // Each connect/disconnect/unmount invalidates all older asynchronous replies.
  const generation = useRef(0);

  useEffect(() => () => {
    generation.current++;
    request.current?.abort();
    request.current = null;
    socket.current?.close();
    socket.current = null;
  }, []);

  async function connect() {
    const current = ++generation.current;
    request.current?.abort();
    request.current = null;
    socket.current?.close();
    socket.current = null;
    const controller = new AbortController();
    request.current = controller;
    setStatus("Backend wird geprüft …");
    try {
      const response = await fetch(apiBase + "status", {
        signal: controller.signal,
        cache: "no-store",
      });
      if (current !== generation.current) return;
      if (!response.ok) throw Error("Status nicht erreichbar");
      const data = await response.json();
      if (current !== generation.current) return;
      if (data.source !== "backend") throw Error("Ungültige Statusquelle");
      setStatus(`Erreichbar · ${data.recorded_starts} gespeicherte Dienststarts`);
      const ws = new WebSocket(wsStatusUrl());
      socket.current = ws;
      ws.onmessage = (event) => {
        if (current !== generation.current || socket.current !== ws) return;
        try {
          const incoming = JSON.parse(event.data);
          if (incoming.source === "backend") {
            setStatus(
              `Statusstream aktiv · ${incoming.uptime_seconds} Sekunden Laufzeit · ${incoming.time}`,
            );
          }
        } catch {
          setStatus("Ungültiger Statusrahmen");
        }
      };
      ws.onerror = () => {
        if (current === generation.current && socket.current === ws)
          setStatus("Statusstream nicht erreichbar");
      };
      ws.onclose = () => {
        if (current === generation.current && socket.current === ws) {
          socket.current = null;
          setStatus("Statusstream getrennt");
        }
      };
    } catch {
      if (current === generation.current)
        setStatus("Backend nicht erreichbar. Lokale Funktionen bleiben verfügbar.");
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  function disconnect() {
    ++generation.current;
    request.current?.abort();
    request.current = null;
    const ws = socket.current;
    socket.current = null;
    ws?.close();
    setStatus("Nicht verbunden");
  }

  return (
    <>
      <button type="button" onClick={connect}>
        Backend und Statusstream prüfen
      </button>
      <button type="button" onClick={disconnect}>
        Statusstream trennen
      </button>
      <p role="status">{status}</p>
    </>
  );
}
