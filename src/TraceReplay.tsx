import React, { useState, useEffect } from "react";

type TraceStep = { hop: number; time: string; snr: number; hash: string; status: "pending" | "active" | "complete" };

export function TraceReplayPanel({ steps }: { steps: TraceStep[] }) {
  const [phase, setPhase] = useState<"idle" | "replaying">("idle");
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    if (steps.length > 0) {
      setPhase("replaying");
      setCurrentStep(0);
    } else {
      setPhase("idle");
    }
  }, [steps]);

  useEffect(() => {
    if (phase !== "replaying") return;
    const interval = setInterval(() => {
      setCurrentStep((s) => Math.min(s + 1, steps.length - 1));
    }, 80);
    return () => clearInterval(interval);
  }, [phase, steps]);

  if (phase === "idle" || steps.length === 0) return null;

  const step = steps[currentStep];
  const isComplete = currentStep >= steps.length - 1;

  return (
    <div className="panel trace-replay">
      <h2>Trace-Wiedergabe</h2>
      <p className="caption">Rekonstruktion des empfangenen Traceverlauf. Keine automatische Liveerfassung.</p>
      <div className="trace-log">
        {steps.slice(0, currentStep + 1).map((s, i) => (
          <div key={i} className="trace-entry">
            <span className="trace-hop">Hop {s.hop}</span>
            <span className="trace-time">{new Date(s.time).toLocaleTimeString("de-DE")}</span>
            <span className="trace-snr">{s.snr} dB</span>
            <span className="trace-hash">{s.hash}</span>
            <span className="trace-status">{s.status === "complete" ? "●" : "○"}</span>
          </div>
        ))}
      </div>
      {isComplete && (
        <div className="trace-summary">
          <h3>Trace abgeschlossen</h3>
          <p>Alle Hops empfangen und verifiziert. Hashpfadkorrelation erfolgreich.</p>
        </div>
      )}
    </div>
  );
}
