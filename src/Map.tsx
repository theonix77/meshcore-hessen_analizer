import {useEffect,useMemo,useRef,useState} from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type {Station} from "./protocol";
import type {Test} from "./node";
import {filterMapStations,hasMapLocation,knownMapSources,resolvedMapSource,nextMapRefreshDelay,type MapAge,type MapKind} from "./mapFilters";
import {mapStationDetails} from "./mapEvidence";
import {validatedLocalTrace} from "./hopEvidence";
import {traceMapSegmentLabel} from "./traceMapLabels";
import {latestTrace,traceKey,traceSegments} from "./traceReplay";

export function NetworkMap({stations,route,onSelect,tests=[]}:{
 stations:Station[];route:string[];tests?:Test[];onSelect:(station:Station)=>void;
}){
 const ref=useRef<HTMLDivElement>(null);
 const mapRef=useRef<L.Map|null>(null);
 const layersRef=useRef<L.LayerGroup|null>(null);
 const tilesRef=useRef<L.TileLayer|null>(null);
 const [mapBackground,setMapBackground]=useState(false);
 const [highlightTrace,setHighlightTrace]=useState("");
 const [followLatest,setFollowLatest]=useState(false);
 const [running,setRunning]=useState(false);
 const [step,setStep]=useState(0);
 const [duration,setDuration]=useState(900);
 const [reducedMotion,setReducedMotion]=useState(()=>typeof window!=="undefined"&&!!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
 const progress=useRef({key:"",step:0,ratio:0});
 const priorTrace=useRef<{key:string;following:boolean}|null>(null);
 const initiallyFitted=useRef(false);
 const [now,setNow]=useState(()=>Date.now());
 const [kind,setKind]=useState<MapKind>("alle");
 const [age,setAge]=useState<MapAge>("alle");
 const [source,setSource]=useState("alle");
 const [selectedKey,setSelectedKey]=useState("");
 const [stationSearch,setStationSearch]=useState("");
 const sources=useMemo(()=>knownMapSources(stations),[stations]);
 const effectiveSource=resolvedMapSource(source,sources);
 // Reconnecting a different companion can eliminate a previously selected source.
 useEffect(()=>{if(source!==effectiveSource)setSource(effectiveSource);},[source,effectiveSource]);
 // A permanently open map must update even without new Node events or user actions.
 useEffect(()=>{
  const id=window.setTimeout(()=>setNow(Date.now()),nextMapRefreshDelay(stations,age,now));
  return()=>window.clearTimeout(id);
 },[stations,age,now]);
 const visible=useMemo(()=>filterMapStations(stations,kind,age,now,effectiveSource),
   [stations,kind,age,now,effectiveSource]);
 const locations=useMemo(()=>visible.filter(hasMapLocation),[visible]);
 const chosen=followLatest?latestTrace(tests,stations):tests.find(t=>traceKey(t)===highlightTrace&&validatedLocalTrace(t,stations));
 const chosenKey=chosen?traceKey(chosen):"";
 const replaySegments=useMemo(()=>chosen?traceSegments(chosen,stations,visible):[],[chosen,stations,visible]);
 const replayKey=chosenKey+"|"+JSON.stringify(replaySegments.map(s=>[s.index,s.from,s.to]));
 useEffect(()=>{
  const media=window.matchMedia?.("(prefers-reduced-motion: reduce)");
  if(!media)return;
  const change=()=>setReducedMotion(media.matches);
  media.addEventListener("change",change);
  return()=>media.removeEventListener("change",change);
 },[]);
 useEffect(()=>{
  // Only a new correlated reply can start follow-mode playback. Filters and
  // selection changes reset the replay but never initiate a radio action.
  const newer=!!chosenKey&&!!priorTrace.current?.following&&priorTrace.current.key!==chosenKey;
  priorTrace.current={key:chosenKey,following:followLatest};
  progress.current={key:replayKey,step:0,ratio:0};
  setStep(0);setRunning(followLatest&&newer&&!reducedMotion&&replaySegments.length>0);
 },[replayKey,followLatest,reducedMotion]);
 useEffect(()=>{
  if(reducedMotion)setRunning(false);
 },[reducedMotion]);
 const selected=visible.find(s=>s.key===selectedKey);
 const details=selected?mapStationDetails(selected,stations,tests,now):null;
 const choices=visible.filter(s=>(s.name+" "+s.key).toLowerCase().includes(stationSearch.toLowerCase())).slice(0,30);
 // Construct Leaflet once. Data/filter/trace changes only replace our layer group:
 // they must not discard a user-selected zoom level or map center.
 useEffect(()=>{
  if(!ref.current)return;
  const map=L.map(ref.current).setView([50.6,9],8);
  const layers=L.layerGroup().addTo(map);
  mapRef.current=map;
  layersRef.current=layers;
  initiallyFitted.current=false;
  const observer=typeof ResizeObserver==="undefined"?undefined:
    new ResizeObserver(()=>map.invalidateSize({pan:false}));
  observer?.observe(ref.current);
  return()=>{
   observer?.disconnect();
   mapRef.current=null;
   layersRef.current=null;
   tilesRef.current=null;
   initiallyFitted.current=false;
   map.remove();
  };
 },[]);
 // No external map requests before an explicit user click.
 useEffect(()=>{
  const map=mapRef.current;
  if(!map)return;
  if(mapBackground&&!tilesRef.current){
   tilesRef.current=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{
    attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende',
    maxZoom:19,
   }).addTo(map);
  }else if(!mapBackground&&tilesRef.current){
   map.removeLayer(tilesRef.current);
   tilesRef.current=null;
  }
 },[mapBackground]);
 useEffect(()=>{
  const map=mapRef.current,layers=layersRef.current;
  if(!map||!layers)return;
  layers.clearLayers();
  const points:L.LatLngTuple[]=[];
  for(const station of locations){
   const point:L.LatLngTuple=[station.lat!,station.lon!];
   points.push(point);
   const label=document.createElement("span");
   label.textContent=(station.name||"Name unbekannt")+" · "+station.key.slice(0,12)+" · bekannter Kontakt, nicht online verifiziert";
   L.circleMarker(point,{radius:8,color:"#50D926",fillOpacity:0.65})
    .bindTooltip(label)
    .on("click",()=>setSelectedKey(station.key)).addTo(layers);
  }
  // Planned route: always dashed neutral gray, never confirmed by planning alone.
  for(let i=1;i<route.length;i++){
   const a=visible.find(s=>s.key===route[i-1]),b=visible.find(s=>s.key===route[i]);
   if(a&&b&&hasMapLocation(a)&&hasMapLocation(b))
    L.polyline([[a.lat!,a.lon!],[b.lat!,b.lon!]],{color:"#84919a",dashArray:"5 8",weight:2}).addTo(layers);
  }
  for(const t of tests){
   if(chosenKey&&traceKey(t)!==chosenKey)continue;
   for(const segment of traceSegments(t,stations,visible)){
    const label=document.createElement("span");
    label.textContent=traceMapSegmentLabel(t,segment.index);
    L.polyline([segment.from,segment.to],{color:"#087A2B",weight:3,className:"mesh-trace-segment"+(chosenKey?" mesh-trace-highlight":"")})
     .bindTooltip(label).addTo(layers);
   }
  }
  if(points.length&&!initiallyFitted.current){
   map.fitBounds(L.latLngBounds(points),{padding:[35,35],maxZoom:12});
   initiallyFitted.current=true;
  }
 },[locations,visible,route,tests,stations,chosenKey]);
 // Dedicated replay layer: no redraw of the station map or modification of
 // stored evidence. Playback speed is a visualization setting, not RF timing.
 useEffect(()=>{
  const map=mapRef.current,segment=replaySegments[step];
  if(!map||!segment||!chosenKey)return;
  if(progress.current.key!==replayKey||progress.current.step!==step)progress.current={key:replayKey,step,ratio:0};
  const group=L.layerGroup().addTo(map);
  const label=document.createElement("span");
  label.textContent="Rekonstruierter Abschnitt "+segment.index+": "+segment.fromName+" → "+segment.toName;
  L.polyline([segment.from,segment.to],{weight:7,color:"#087a2b",className:"mesh-trace-active"}).bindTooltip(label).addTo(group);
  const dot=L.circleMarker(segment.from,{radius:6,color:"#087a2b",weight:2,fillOpacity:1,className:"mesh-trace-pulse"}).addTo(group);
  function paint(ratio:number){
   const from=map!.latLngToLayerPoint(segment.from),to=map!.latLngToLayerPoint(segment.to);
   dot.setLatLng(map!.layerPointToLatLng(L.point(from.x+(to.x-from.x)*ratio,from.y+(to.y-from.y)*ratio)));
  }
  paint(reducedMotion?1:progress.current.ratio);
  let frame=0,last:number|undefined;
  const tick=(time:number)=>{
   if(last!==undefined)progress.current.ratio=Math.min(1,progress.current.ratio+Math.max(0,time-last)/duration);
   last=time;paint(progress.current.ratio);
   if(progress.current.ratio<1)frame=requestAnimationFrame(tick);
   else if(step+1<replaySegments.length)setStep(s=>s+1);
   else setRunning(false);
  };
  if(running&&!reducedMotion)frame=requestAnimationFrame(tick);
  return()=>{cancelAnimationFrame(frame);group.remove();};
 },[chosenKey,replayKey,replaySegments,step,running,reducedMotion,duration]);
 const fitVisible=()=>{
  const map=mapRef.current;
  if(!map||locations.length===0)return;
  map.fitBounds(L.latLngBounds(locations.map(s=>[s.lat!,s.lon!] as L.LatLngTuple)),
   {padding:[35,35],maxZoom:12});
  initiallyFitted.current=true;
 };

 return <>
  <div className="filters">
   <label>Stationstyp
    <select aria-label="Karten-Stationstyp" value={kind} onChange={e=>setKind(e.target.value as MapKind)}>
     <option value="alle">Alle bekannten Typen</option><option value="repeater">Nur Repeater</option><option value="andere">Andere Kontakte</option>
    </select>
   </label>
   <label>Zuletzt beobachtet
    <select aria-label="Karten-Beobachtungszeit" value={age} onChange={e=>setAge(e.target.value as MapAge)}>
     <option value="alle">Alle Zeitangaben</option><option value="24h">Letzte 24 Stunden</option>
     <option value="7d">Letzte 7 Tage</option><option value="unbekannt">Zeit unbekannt/ungültig</option>
    </select>
   </label>
   {sources.length>1&&<label>Datenquelle
     <select aria-label="Karten-Datenquelle" value={effectiveSource} onChange={e=>setSource(e.target.value)}>
      <option value="alle">Alle vorhandenen Quellen</option>{sources.map(s=><option key={s} value={s}>{s}</option>)}
     </select>
   </label>}
  </div>
  <p role="status" className="caption">{locations.length} Station(en) mit verwendbarer Koordinate von {visible.length} passenden Kontakten.
   {sources.length===1?" Datenquelle: "+sources[0]+".":sources.length===0?" Keine lokale Datenquelle vorhanden.":""}
   {" "}Zuletzt gesehen ist keine aktuelle Erreichbarkeitsbestätigung.</p>
  <div className="actions">
   <button type="button" aria-pressed={mapBackground} onClick={()=>setMapBackground(old=>!old)}>
    {mapBackground?"Externen Kartenhintergrund entfernen":"OpenStreetMap-Hintergrund laden"}
   </button>
  </div>
  <p className="caption">Der geografische OpenStreetMap-Kartenhintergrund wird erst auf ausdrücklichen Klick geladen. Dabei stellt dein Browser eine Verbindung zum externen Kartenserver her und übermittelt unter anderem die IP-Adresse. Ohne Zustimmung werden keine externen Kartendaten angefordert.</p>
  <div className="trace-replay-controls">
  <label>Gespeicherten Trace hervorheben
   <select value={chosenKey} disabled={followLatest} onChange={e=>{setHighlightTrace(e.target.value);setRunning(false);}}>
    <option value="">Alle belegten Trace-Abschnitte</option>
    {tests.filter(t=>validatedLocalTrace(t,stations)&&t.reply).map(t=><option key={t.id+"|"+t.at} value={traceKey(t)}>{t.at} · Trace {t.id}</option>)}
   </select>
  </label>
  <label><input type="checkbox" checked={followLatest} onChange={e=>{setFollowLatest(e.target.checked);setRunning(false);if(!e.target.checked)setHighlightTrace(chosenKey);}}/> Neueste bestätigte Antwort verfolgen</label>
  <div className="actions">
   <button type="button" aria-label="Trace-Wiedergabe" aria-pressed={running} disabled={!replaySegments.length||reducedMotion} onClick={()=>{
    if(running){setRunning(false);return;}
    if(progress.current.ratio>=1&&step===replaySegments.length-1){progress.current={key:replayKey,step:0,ratio:0};setStep(0);}
    setRunning(true);
   }}>{running?"Wiedergabe pausieren":"Pfad wiedergeben"}</button>
   <button type="button" disabled={!replaySegments.length||step===0} onClick={()=>{setRunning(false);setStep(i=>Math.max(0,i-1));}}>Vorheriger Abschnitt</button>
   <button type="button" disabled={!replaySegments.length||step+1>=replaySegments.length} onClick={()=>{setRunning(false);setStep(i=>Math.min(replaySegments.length-1,i+1));}}>Nächster Abschnitt</button>
   <label>Animationsdauer je Abschnitt<select value={duration} onChange={e=>setDuration(Number(e.target.value))}>
    <option value={450}>0,45 s</option><option value={900}>0,9 s</option><option value={1800}>1,8 s</option>
   </select></label>
  </div>
  {chosen&&<p role="status">{replaySegments.length?("Abschnitt "+(step+1)+" von "+replaySegments.length+" darstellbaren Abschnitten · "+(replaySegments[step]?replaySegments[step].fromName+" → "+replaySegments[step].toName:"")):"Keine eindeutigen darstellbaren Abschnitte im aktuellen Filter."}</p>}
  {reducedMotion&&<p className="caption">Reduzierte Bewegung ist aktiv. Abschnitte können schrittweise angezeigt werden.</p>}
  <p className="caption">Rekonstruierte Wiedergabe einer tatsächlich empfangenen Trace-Antwort. Die Animationsdauer ist rein visuell; sie ist keine gemessene Funklaufzeit. Fehlende Standorte und mehrdeutige Pfade werden nicht überbrückt.</p>
  </div>
  <div ref={ref} className="network-map" aria-label="Interaktive Stationskarte"/>
  {locations.length>0&&<button type="button" onClick={fitVisible}>
   Kartenausschnitt auf sichtbare Stationen anpassen
  </button>}
  <p className="caption">Grüner Punkt: lokal bekannter Kontakt, <strong>keine bestätigte Verbindung</strong>.
   Grau gestrichelt: geplante Route, kein Nachweis. Grüne durchgezogene Linie: in einem gespeicherten lokalen Trace gemeldeter eindeutiger Abschnitt, kein aktueller Online-Status.
   Externe Kartenkacheln ausschließlich nach deiner ausdrücklichen Aktivierung.</p>
  <div className="filters">
   <label>Station anhand Name oder Kennung auswählen
    <input aria-label="Karten-Station suchen" value={stationSearch} maxLength={120} onChange={e=>setStationSearch(e.target.value)}/>
   </label>
  </div>
  {choices.length>0&&<div className="actions" aria-label="Stationsauswahl">
    {choices.map(s=><button type="button" key={s.key} aria-pressed={selectedKey===s.key}
      onClick={()=>setSelectedKey(s.key)}>{s.name||"Unbenannt"} · {s.key.slice(0,12)}</button>)}
   </div>}
  {visible.length>30&&<p className="caption">Stationsliste zeigt bis zu 30 Treffer. Für weitere Stationen bitte Suche verwenden.</p>}
  {details&&selected&&<section aria-label="Stationsdetails" className="panel">
   <h3>Stationsdetails – {details.name}</h3>
   <dl>
    <dt>Stationstyp</dt><dd>{details.kind}</dd>
    <dt>Kennung</dt><dd><code>{details.key}</code></dd>
    <dt>Datenherkunft</dt><dd>{details.source} · {details.provenance==="local"?"Lokaler Kontakt":details.provenance==="imported"?"Importiert (nicht live bestätigt)":"Herkunft nicht verifiziert"}</dd>
    <dt>Zuletzt beobachtet</dt><dd>{details.lastSeen}</dd>
    <dt>Standort</dt><dd>Breitengrad: {details.latitude} · Längengrad: {details.longitude}</dd>
    <dt>Aussagekraft</dt><dd>{details.evidence}</dd>
    <dt>Trace-Zuordnung</dt><dd>{details.traceLabel}</dd>
    <dt>Hash-Zuordnung</dt><dd>{details.ambiguousHashes?"Mindestens ein Hash ist mehrdeutig – kein sicherer Stationsnachweis.":"Keine bekannte Mehrdeutigkeit in den verfügbaren Traces."}</dd>
   </dl>
   {selected.type===2&&<button type="button" onClick={()=>onSelect(selected)}>Repeater für Hop-Test übernehmen</button>}
  </section>}
  {!visible.length&&<p className="empty">Keine lokalen Kontakte mit diesen Filtern. Keine Online-Daten vorgetäuscht.</p>}
 </>;
}
