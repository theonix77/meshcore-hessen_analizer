import {useEffect,useState} from "react";
import type {LocalEvent} from "./node";
import {activityStats} from "./activityStats";
import {nextMonitorRefreshDelay} from "./monitorFilters";

export function Activity({events,connected=false}:{events:LocalEvent[];connected?:boolean}){
 const [now,setNow]=useState(()=>Date.now());
 // The dashboard keeps its sliding one-hour window current even if no frame
 // arrives; the same expiry boundary as the packet monitor is respected.
 useEffect(()=>{setNow(Date.now());},[events]);
 useEffect(()=>{
  const delay=nextMonitorRefreshDelay(events,"hour",now)??60_000;
  const timer=window.setTimeout(()=>setNow(Date.now()),delay);
  return()=>window.clearTimeout(timer);
 },[events,now]);
 const stats=activityStats(events,now);
 const max=Math.max(1,...stats.bins);
 return <article className="panel">
  <h2>Lokal empfangene Funkereignisse – letzte Stunde</h2>
  <p className="caption">
   {stats.localCount} lokale Funkereignisse mit Zeitstempel im Stundenfenster.
   {connected?" Companion verbunden.":" Kein Node verbunden: keine laufende Empfangsüberwachung."}
  </p>
  {stats.localCount>0 ? <div className="activity-bars" role="img"
    aria-label={"Lokal empfangene Ereignisse je fünf Minuten: "+stats.bins.join(", ")}>
    {stats.bins.map((n,i)=><div key={i}>
      <span style={{height:n===0?0:Math.max(2,(n/max)*90)}} title={n+" lokale Empfangsereignisse"}/>
      <small>{n}</small>
    </div>)}
  </div> : <p className="empty">Keine lokalen Funkereignisse mit passendem Zeitstempel in der letzten Stunde.</p>}
  <p>Empfangs-SNR am eigenen Node (nicht Hop-SNR, keine bestätigte Route): {stats.signalCount
    ? stats.minSnr+" bis "+stats.maxSnr+" dB"
    : "keine Messwerte"} · {stats.signalCount} vorhanden · {stats.missingSignals} ohne SNR.</p>
  <p className="caption">
    Getrennt gespeichert (nicht im Empfangsdiagramm): {stats.importedCount} importiert,
    {" "}{stats.unknownCount} unbekannter Herkunft,
    {" "}{stats.derivedCount} abgeleitet. Historische Importe bleiben im Paketmonitor erhalten.
    Auch lokale Zeitstempel allein beweisen keine aktuell bestehende Funkverbindung.
  </p>
 </article>;
}
