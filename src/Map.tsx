import {useEffect,useMemo,useRef,useState} from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type {Station} from "./protocol";
import type {Test} from "./node";
import {filterMapStations,hasMapLocation,knownMapSources,resolvedMapSource,nextMapRefreshDelay,type MapAge,type MapKind} from "./mapFilters";
import {mapStationDetails} from "./mapEvidence";
import {validatedLocalTrace} from "./hopEvidence";
import {traceMapSegmentLabel} from "./traceMapLabels";

export function NetworkMap({stations,route,onSelect,tests=[]}:{
 stations:Station[];route:string[];tests?:Test[];onSelect:(station:Station)=>void;
}){
 const ref=useRef<HTMLDivElement>(null);
 const mapRef=useRef<L.Map|null>(null);
 const layersRef=useRef<L.LayerGroup|null>(null);
 const tilesRef=useRef<L.TileLayer|null>(null);
 const [mapBackground,setMapBackground]=useState(false);
 const [highlightTrace,setHighlightTrace]=useState("");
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
   if(highlightTrace && t.id+"|"+t.at!==highlightTrace)continue;
   // Imported results, queued ACKs and timeouts are not proof of a radio trace.
   if(!validatedLocalTrace(t,stations)||!t.reply)continue;
   const unique=(hash:string)=>{
    const all=stations.filter(s=>s.key.toLowerCase().startsWith(hash.toLowerCase()));
    return all.length===1&&visible.some(s=>s.key===all[0].key)?all[0]:undefined;
   };
   for(let i=1;i<t.reply.hashes.length;i++){
    const a=unique(t.reply.hashes[i-1]),c=unique(t.reply.hashes[i]);
    if(a&&c&&hasMapLocation(a)&&hasMapLocation(c)){
     const label=document.createElement("span");
     label.textContent=traceMapSegmentLabel(t,i);
     L.polyline([[a.lat!,a.lon!],[c.lat!,c.lon!]],{color:"#087A2B",weight:3,className:"mesh-trace-segment"+(highlightTrace?" mesh-trace-highlight":"")})
      .bindTooltip(label).addTo(layers);
    }
   }
  }
  if(points.length&&!initiallyFitted.current){
   map.fitBounds(L.latLngBounds(points),{padding:[35,35],maxZoom:12});
   initiallyFitted.current=true;
  }
 },[locations,visible,route,tests,stations,highlightTrace]);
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
  <label>Gespeicherten Trace hervorheben
   <select value={highlightTrace} onChange={e=>setHighlightTrace(e.target.value)}>
    <option value="">Alle belegten Trace-Abschnitte</option>
    {tests.filter(t=>validatedLocalTrace(t,stations)&&t.reply).map(t=><option key={t.id+"|"+t.at} value={t.id+"|"+t.at}>{t.at} · Trace {t.id}</option>)}
   </select>
  </label>
  <p className="caption">Hervorhebung gespeicherter Antworten, keine zeitgetreue Live-Weiterleitung.</p>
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
