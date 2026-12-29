import React, { useState, useEffect } from "react";

type Hop = { from: string; to: string; status: "planned" | "sent" | "received" | "confirmed"; snr?: number; hash?: string };

export function HopTrackingPanel({ hops }: { hops: Hop[] }) {
  const [phase, setPhase] = useState<"idle" | "active">("idle");
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (hops.length > 0) {
      setPhase("active");
      setProgress(0);
    } else {
      setPhase("idle");
    }
  }, [hops]);

  useEffect(() => {
    if (phase !== "active") return;
    const interval = setInterval(() => {
      setProgress((p) => Math.min(p + 1, 100));
    }, 50);
    return () => clearInterval(interval);
  }, [phase]);

  if (phase === "idle" || hops.length === 0) return null;

  const currentHop = hops[Math.floor((progress / 100) * hops.length)] || hops[0];
  const isConfirmed = currentHop.status === "confirmed";

  return (
    <div className="panel hop-tracking">
      <h2>Live Hop-Verfolgung</h2>
      <p className="caption">Animierte Signalweitergabe zwischen Repeatern. Keine echte Funkzustellung.</p>
      <div className="hop-path">
        {hops.map((hop, i) => (
          <div key={i} className="hop-node">
            <span className="hop-label">{hop.from}</span>
            <span className="hop-arrow" style={{ display: progress > (i / hops.length) * 100 ? "inline" : "none" }}>→</span>
            <span className="hop-target">{hop.to}</span>
            {isConfirmed && i === Math.floor((progress / 100) * hops.length) && (
              <span className="hop-status">● Bestätigt</span>
            )}
          </div>
        ))}
      </div>
      <div className="hop-metrics">
        <dl>
          <dt>Abschnitt</dt><dd>{Math.floor((progress / 100) * hops.length) + 1} von {hops.length}</dd>
          <dt>Status</dt><dd>{currentHop.status}</dd>
          {currentHop.snr && <dt>SNR</dt><dd>{currentHop.snr} dB</dd>}
          {currentHop.hash && <dt>Hash</dt><dd>{currentHop.hash}</dd>}
        </dl>
      </div>
    </div>
  );
}
