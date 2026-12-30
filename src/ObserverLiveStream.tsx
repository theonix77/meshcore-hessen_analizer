import { useEffect, useRef, useState } from "react";
import { endAdminSession } from "./adminApi";

export type ObserverLiveMessage = {
  kind: "connected" | "observation" | "backfill_limited";
  id?: string;
  observer_id?: string;
  source_id?: string;
  region?: string;
  received_at?: string;
  packet_fingerprint?: string;
  packet_type?: number;
  route_type?: number;
  transport_code1?:string;transport_code2?:string;scope_state?:string;
  packet_version?:number;hash_size?:number;hop_count?:number;trace_tag?:number;path_hashes?:string[];
  rssi?: number;
  snr?: number;
  raw_bytes?: number;
};

function streamUrl(after?: string): string {
  const scheme = location.protocol === "https:" ? "wss:" : "ws:";
  const cursor = after && /^[1-9][0-9]{0,19}$/.test(after) ? `?after=${encodeURIComponent(after)}` : "";
  return `${scheme}//${location.host}${import.meta.env.BASE_URL}api/admin/observer/stream${cursor}`;
}

/**
 * This component is ONLY mounted inside the authorized administration page.
 * The server independently verifies session, role, exact Origin, idle expiry
 * and revocation; UI visibility is never treated as authentication.
 */
export function ObserverLiveStream({
  onObservation,
  onPausedObservation,
  paused=false,
}: {
  onObservation: (item: ObserverLiveMessage) => void;
  onPausedObservation?: (item: ObserverLiveMessage) => void;
  paused?:boolean;
}) {
  const [status, setStatus] = useState("Echtzeitkanal wird verbunden.");
  const [received, setReceived] = useState(0);
  const [historyLimited,setHistoryLimited]=useState(false);
  const pausedRef=useRef(paused),observationRef=useRef(onObservation),pausedObservationRef=useRef(onPausedObservation);
  useEffect(()=>{pausedRef.current=paused},[paused]);
  useEffect(()=>{observationRef.current=onObservation},[onObservation]);
  useEffect(()=>{pausedObservationRef.current=onPausedObservation},[onPausedObservation]);
  useEffect(() => {
    let stopped = false;
    let socket: WebSocket | null = null;
    let retry: number | undefined;
    let attempts = 0;
    let lastID: string | undefined;
    const connect = () => {
      if (stopped) return;
      if (typeof WebSocket === "undefined") {
        setStatus("WebSocket wird von diesem Browser nicht unterstützt. Historie über REST.");
        return;
      }
      socket = new WebSocket(streamUrl(lastID));
      socket.onopen = () => {
        attempts = 0;
        if (!stopped) setStatus("Geschützter Observer-Livekanal verbunden.");
      };
      socket.onmessage = event => {
        if (stopped || typeof event.data !== "string" || event.data.length > 2048) return;
        try {
          const item: ObserverLiveMessage = JSON.parse(event.data);
          if (item.kind === "backfill_limited") {
            setHistoryLimited(true);
            setStatus("Observer-Wiederaufnahme begrenzt; ältere Einträge sind über die gespeicherte Historie abrufbar.");
            return;
          }
          if (item.kind !== "observation") return;
          if (typeof item.id!=="string" || !/^[1-9][0-9]{0,19}$/.test(item.id) ||
              typeof item.observer_id !== "string" ||
              typeof item.received_at !== "string" ||
              typeof item.packet_fingerprint !== "string") return;
          lastID = item.id;
          if(pausedRef.current){pausedObservationRef.current?.(item);return;}
          observationRef.current(item);
          setReceived(n => n + 1);
        } catch {
          // Malformed events cannot update privileged UI state.
        }
      };
      socket.onerror = () => {
        if (!stopped) setStatus("Echtzeitverbindung unterbrochen; Wiederverbindung wird versucht.");
      };
      socket.onclose = event => {
        if (stopped) return;
        if (event.code === 1008) {
          setStatus("Admin-Sitzung beendet.");
          endAdminSession("expired");
          return;
        }
        attempts = Math.min(attempts + 1, 5);
        retry = window.setTimeout(connect, Math.min(30_000, 1000 * (2 ** attempts)));
      };
    };
    connect();
    return () => {
      stopped = true;
      if (retry !== undefined) window.clearTimeout(retry);
      if (socket) {
        socket.onclose = null;
        socket.onmessage = null;
        socket.close();
      }
    };
  }, []);
  return <section aria-label="Observer-Echtzeitstatus">
    <p role="status">{paused?"Liveanzeige pausiert; gespeicherte Historie bleibt verfügbar.":status} {received > 0 ? `· ${received} neue Beobachtungen in dieser Sitzung` : ""}</p>
    {historyLimited&&<p role="alert">Die Verbindung konnte nur die letzten 5.000 gespeicherten Empfangsbelege nachladen. Ältere Beobachtungen wurden im Livefeed übersprungen und bleiben über die gefilterte REST-Historie abrufbar. Dies ist keine lückenlose Empfangsaufzeichnung.</p>}
    <p className="caption">
      Der geschützte WebSocket liefert ausschließlich neu gespeicherte Empfangsmetadaten.
      Fehlende Pakete, erfolgreiche Weiterleitung und Zustellung lassen sich daraus nicht beweisen.
      Bei Verbindungsunterbrechung bleibt die separat geladene Historie verfügbar.
    </p>
  </section>;
}
