import {useEffect,useMemo,useRef,useState} from "react";
import type {Map as LeafletMap,LatLngTuple} from "leaflet";
import {refineLocation} from "./mhcLocationRefinement";
import {ObserverSignedGeoLoad} from "./ObserverSignedGeoLoad";
import {classifyMhcRegions,geographicRegionChoices,freshMhcActivity,parseMhcBoundaries,type MhcBoundaryFeature} from "./mhcGeographicRegions";
import {rankActivityTargets,type ActivityTarget} from "./observerTargetRanking";
import {EvidenceCatalogLoad} from "./EvidenceCatalogLoad";
import "leaflet/dist/leaflet.css";
import {nearbyObservers,parseGeoCoordinate,parseObserverLocations,validGeoPoint,type GeoPoint,type ObserverLocation,type NearbyObserver} from "./observerGeoTargets";

function NearbyMap({origin,rows,onUseCenter}:{origin:GeoPoint|null;rows:ObserverLocation[]|NearbyObserver[];onUseCenter:(point:GeoPoint)=>void}){
 const host=useRef<HTMLDivElement>(null),mapRef=useRef<LeafletMap|null>(null);
 const [ready,setReady]=useState(false);
 useEffect(()=>{
  const element=host.current;
  if(!element)return;
  setReady(false);
  let disposed=false,map:LeafletMap|undefined,resize:ResizeObserver|undefined;
  // Leaflet accesses window at import time; defer it to the mounted browser.
  void import("leaflet").then(({default:L})=>{
   if(disposed)return;
   const initial=origin??rows[0];
   if(!initial)return;
   const instance=L.map(element,{scrollWheelZoom:false}).setView([initial.lat,initial.lon],9);
   map=instance;mapRef.current=instance;
   const points:LatLngTuple[]=[];
   if(origin){points.push([origin.lat,origin.lon]);L.circleMarker(points[0],{radius:7,color:"#87959a",fillOpacity:1}).bindTooltip("Bezugsort").addTo(instance); }
   for(const row of rows){
    const point:LatLngTuple=[row.lat,row.lon];
    points.push(point);
    const label=document.createElement("span");
    label.textContent=row.observer_id+("distanceKm" in row&&typeof row.distanceKm==="number"?" · "+row.distanceKm.toLocaleString("de-DE",{maximumFractionDigits:1})+" km Luftlinie":"");
    L.circleMarker(point,{radius:7,color:"#087a2b",className:"mesh-observer-location",fillOpacity:.8})
     .bindTooltip(label).addTo(instance);
   }
   instance.fitBounds(L.latLngBounds(points),{padding:[24,24],maxZoom:12});
   resize=typeof ResizeObserver==="undefined"?undefined:new ResizeObserver(()=>instance.invalidateSize({pan:false}));
   resize?.observe(element);setReady(true);
  }).catch(()=>{if(!disposed){map?.remove();map=undefined;mapRef.current=null;element.textContent="Karte nicht verfügbar. Entfernungen stehen in der Tabelle."; }});
  return()=>{disposed=true;resize?.disconnect();map?.remove();mapRef.current=null;element.textContent="";};
 },[origin,rows]);
 return <><div ref={host} className="network-map observer-nearby-map" aria-label="Bestätigte Observer-Standorte und Bezugsort"/><button type="button" disabled={!ready} onClick={()=>{const center=mapRef.current?.getCenter().wrap();if(!center)return;const point={lat:center.lat,lon:center.lng};if(validGeoPoint(point))onUseCenter(point);}}>Kartenmitte als Bezugsort verwenden</button><p className="caption">Karte verschieben und die Mitte bewusst übernehmen, auch ohne Browserstandort. Nur lokale Berechnung, keine automatische Zielübernahme.</p></>;
}

/** Mounted only within the authenticated target catalog. Explicitly entered
 * coordinates are temporary; only chosen IDs enter the existing test form. */
export function ObserverGeoTargets({candidateIds,candidateActivity,windowHours,onSelect}:{candidateIds:string[];candidateActivity:ActivityTarget[];windowHours:number;onSelect:(ids:string[])=>void}){
 const [raw,setRaw]=useState(""),[authorized,setAuthorized]=useState(false);
 const [locations,setLocations]=useState<ObserverLocation[]>([]);
 const [lat,setLat]=useState(""),[lon,setLon]=useState(""),[radius,setRadius]=useState(50);
 const [error,setError]=useState("");
 const [regionGroup,setRegionGroup]=useState(""),[federalState,setFederalState]=useState(""),[selectionNotice,setSelectionNotice]=useState("");
 const [boundaries,setBoundaries]=useState<MhcBoundaryFeature[]|undefined>(),[boundaryText,setBoundaryText]=useState(""),[boundaryError,setBoundaryError]=useState("");
 const [locating,setLocating]=useState(false),[locationNotice,setLocationNotice]=useState("");
 const locationRequest=useRef(0);
 const cancelRefinement=useRef<(()=>void)|null>(null);
 useEffect(()=>()=>{locationRequest.current++;cancelRefinement.current?.();},[]);
 function cancelLocation(){locationRequest.current++;cancelRefinement.current?.();cancelRefinement.current=null;setLocating(false);setLocationNotice("");}
 function useRefinedLocation(){
  if(locating)return;
  if(!window.isSecureContext||!navigator.geolocation){setLocationNotice("Browserstandort nicht verfügbar. Bitte Bezugsort manuell eingeben.");return;}
  const token=++locationRequest.current;
  setLocating(true);setLocationNotice("Standort wird bis zu zwölf Sekunden lokal verfeinert.");
  cancelRefinement.current=refineLocation(navigator.geolocation,result=>{
   if(token!==locationRequest.current)return;
   setLocating(false);cancelRefinement.current=null;
   if(!result.fix){setLocationNotice("Keine gültige Standortschätzung. Manuelle Eingabe bleibt möglich.");return;}
   const {lat,lon,accuracy}=result.fix;
   setLat(String(lat));setLon(String(lon));
   setLocationNotice(Number.isFinite(accuracy)?"Browser-Standortschätzung, gemeldete Genauigkeit ca. "+Math.round(accuracy).toLocaleString("de-DE")+" m. "+(result.approximate?"Nur grobe Näherung. ":"")+"Bezugsort prüfen, bevor Ziele markiert werden.":"Browser-Standortschätzung ohne Genauigkeitsangabe. Bezugsort prüfen.");
  });
 }
 function useBrowserLocation(){
  if(locating)return;
  if(!window.isSecureContext||!navigator.geolocation){setLocationNotice("Browserstandort nicht verfügbar. Bitte Bezugsort manuell eingeben.");return;}
  const token=++locationRequest.current;
  setLocating(true);setLocationNotice("Einmalige Browser-Standortfreigabe wird angefragt.");
  navigator.geolocation.getCurrentPosition(result=>{
   if(token!==locationRequest.current)return;
   setLocating(false);
   const p=result.coords;
   if(!Number.isFinite(p.latitude)||!Number.isFinite(p.longitude)||Math.abs(p.latitude)>90||Math.abs(p.longitude)>180){setLocationNotice("Ungültige Standortantwort. Bitte Bezugsort manuell eingeben.");return;}
   // The position is kept only in the two local input fields. It is not
   // transmitted, persisted or silently used to mark target observers.
   setLat(String(p.latitude));setLon(String(p.longitude));
   setLocationNotice(Number.isFinite(p.accuracy)&&p.accuracy>=0?"Browser-Standortschätzung, gemeldete Genauigkeit ca. "+Math.round(p.accuracy).toLocaleString("de-DE")+" m. Bezugsort prüfen, bevor Ziele markiert werden.":"Browser-Standortschätzung ohne Genauigkeitsangabe. Bezugsort prüfen.");
  },()=>{
   if(token!==locationRequest.current)return;setLocating(false);
   setLocationNotice("Standortfreigabe abgelehnt, nicht verfügbar oder Zeitüberschreitung. Manuelle Eingabe bleibt möglich.");
  },{enableHighAccuracy:false,maximumAge:0,timeout:10000});
 }
 const a=parseGeoCoordinate(lat,90),b=parseGeoCoordinate(lon,180);
 const origin=useMemo(()=>a===null||b===null?null:{lat:a,lon:b},[a,b]);
 const regionByID=useMemo(()=>classifyMhcRegions(locations,candidateIds,boundaries),[locations,candidateIds,boundaries]);
 const regionChoices=useMemo(()=>geographicRegionChoices(regionByID),[regionByID]);
 const group=regionChoices.groups.find(x=>x.group===regionGroup);
 const state=group?.regions.find(x=>x.name===federalState);
 const filteredIDs=candidateIds.filter(id=>!group||regionByID.get(id)?.group===group.group&&(!state||regionByID.get(id)?.name===state.name));
 const rows=useMemo(()=>origin?nearbyObservers(locations,filteredIDs,origin,radius):[],[locations,filteredIDs,origin,radius]);
 const matchingLocations=useMemo(()=>locations.filter(x=>filteredIDs.includes(x.observer_id)),[locations,filteredIDs]);
 function selectFresh(ids:string[],rankByActivity=false){
  const fresh=freshMhcActivity(candidateActivity,windowHours).filter(x=>ids.includes(x.observer_id));
  const active=new Set(fresh.map(x=>x.observer_id));
  const selected=rankByActivity?rankActivityTargets(fresh):ids.filter(id=>active.has(id)).slice(0,10);
  if(!selected.length){setSelectionNotice("Keine aktuell passenden Empfangsbelege. Beobachtungskatalog neu laden.");return;}
  setSelectionNotice(selected.length+" passende Observer markiert. Keine Sitzung gestartet.");
  onSelect(selected);
 }
 const matched=matchingLocations.length;
 const mapRows=origin?rows:matchingLocations;
 function reset(){cancelLocation();setBoundaries(undefined);setBoundaryText("");setBoundaryError("");setRegionGroup("");setFederalState("");setSelectionNotice("");setLocations([]);setRaw("");setAuthorized(false);setError("");setLat("");setLon("");}
 function load(){
  if(!authorized)return;
  setLocations([]);setError("");setRegionGroup("");setFederalState("");setSelectionNotice("");
  try{setLocations(parseObserverLocations(raw));setRaw("");}
  catch(e){setError(e instanceof Error?e.message:"Standortkatalog konnte nicht gelesen werden.");}
 }
 return <section className="panel observer-geo-targets" aria-label="Geografische Observer-Zielauswahl">
  <h5>Geografische Zielauswahl</h5>
  <p className="caption">Nur von dir autorisierte und anhand einer verlässlichen Quelle bestätigte Standorte verwenden. Der Bezugsort und die lokale Auswertung bleiben im Browser. Optional können zentral ausdrücklich freigegebene Standorte geladen werden. Es werden keine Koordinaten aus Regionscodes oder Funkmesswerten geschätzt.</p>
  <EvidenceCatalogLoad kind="geo" onLoad={text=>{setRaw(text);setAuthorized(false);setLocations([]);setError("");}}/>
  <ObserverSignedGeoLoad onLoad={text=>{setRaw(text);setAuthorized(false);setLocations([]);setError("");}}/>
  <label>Bestätigten Standortkatalog als JSON einfügen
   <textarea rows={4} maxLength={65536} autoComplete="off" value={raw}
    placeholder='[{"observer_id":"KENNUNG","lat":0,"lon":0,"source":"Prüfquelle","verified_on":"JJJJ-MM-TT"}]'
    onChange={e=>{setRaw(e.target.value);setAuthorized(false);setLocations([]);setError("");}}/>
  </label>
  <label className="mhc-confirm"><input type="checkbox" checked={authorized}
   onChange={e=>{setAuthorized(e.target.checked);if(!e.target.checked)setLocations([]);}}/>
   Ich bin zur Nutzung dieser Standortdaten berechtigt und habe Kennung, Koordinaten und Quelle geprüft.
  </label>
  <div className="actions">
   <button type="button" disabled={!authorized||!raw.trim()} onClick={load}>Standortkatalog lokal übernehmen</button>
   <button type="button" onClick={reset}>Standortdaten löschen</button>
  </div>
  {error&&<p role="alert">{error}</p>}
  {locations.length>0&&<>
   <p role="status">{locations.length} deklarierte Standorte · {matched} mit exakter Kennung im gewählten Gebiet und Beobachtungskatalog.</p>
   <details><summary>Eigene GeoJSON-Gebietsgrenzen (optional)</summary>
    <p className="caption">Nur von dir autorisierte WGS84-Polygongebiete verwenden. Die Datei bzw. ihre Daten bleiben lokal; Eigenschaften name und optional group bestimmen die Filter.</p>
    <label>GeoJSON-Gebietsgrenzen<textarea rows={3} maxLength={512000} value={boundaryText} onChange={e=>setBoundaryText(e.target.value)}/></label>
    <div className="actions"><button type="button" disabled={!boundaryText.trim()} onClick={()=>{try{setBoundaries(parseMhcBoundaries(boundaryText));setBoundaryError("");setBoundaryText("");setRegionGroup("");setFederalState("");setSelectionNotice("");}catch(e){setBoundaryError(e instanceof Error?e.message:"Gebietsdaten ungültig.");}}}>Eigene Gebietsgrenzen lokal verwenden</button>
    <button type="button" onClick={()=>{setBoundaries(undefined);setBoundaryText("");setBoundaryError("");setRegionGroup("");setFederalState("");setSelectionNotice("");}}>Deutschland-Gebietsgrenzen verwenden</button></div>
    {boundaryError&&<p role="alert">{boundaryError}</p>}
   </details>
   <div className="filters">
    <label>{boundaries?"Geografische Gruppe (eigene Gebiete)":"Geografische Gruppe (Deutschland)"}<select aria-label={boundaries?"Geografische Gruppe (eigene Gebiete)":"Geografische Gruppe (Deutschland)"} value={group?.group??""} onChange={e=>{setRegionGroup(e.target.value);setFederalState("");setSelectionNotice("");}}><option value="">Alle Standorte</option>{regionChoices.groups.map(x=><option key={x.group} value={x.group}>{x.group} ({x.count})</option>)}</select></label>
    {group&&<label>{boundaries?"Gebiet":"Bundesland"}<select aria-label={boundaries?"Gebiet":"Bundesland"} value={state?.name??""} onChange={e=>{setFederalState(e.target.value);setSelectionNotice("");}}><option value="">Alle in {group.group}</option>{group.regions.map(x=><option key={x.name} value={x.name}>{x.name} ({x.count})</option>)}</select></label>}
   </div>
   <p className="caption">Vorläufige Gebietszuordnung anhand {boundaries?"der eigenen lokal ausgewerteten GeoJSON-Grenzen":"vereinfachter Natural-Earth-Bundeslandgrenzen"}. {regionChoices.unknown} Standort(e) ohne eindeutige Zuordnung; keine Aussage über gesetzliche Grenzen, Funkabdeckung oder MQTT-Regionen.</p>
   {group&&<button type="button" disabled={!matchingLocations.length} onClick={()=>selectFresh(matchingLocations.map(x=>x.observer_id),true)}>Bis zu zehn aktivste Observer im gewählten Gebiet markieren</button>}
   {selectionNotice&&<p role="status">{selectionNotice}</p>}
   <div className="filters">
    <label>Breitengrad des Bezugsorts<input inputMode="decimal" maxLength={20} value={lat} onChange={e=>{cancelLocation();setLat(e.target.value);}}/></label>
    <label>Längengrad des Bezugsorts<input inputMode="decimal" maxLength={20} value={lon} onChange={e=>{cancelLocation();setLon(e.target.value);}}/></label>
    <label>Umkreis<select value={radius} onChange={e=>setRadius(Number(e.target.value))}>
     {[5,10,25,50,100,200,500,1000].map(k=><option key={k} value={k}>{k} km</option>)}
    </select></label>
   </div>
   <div className="actions"><button type="button" disabled={locating} onClick={useBrowserLocation}>Browserstandort einmalig als Bezugsort verwenden</button><button type="button" disabled={locating} onClick={useRefinedLocation}>Browserstandort verfeinern (max. 12 s)</button>{locating&&<button type="button" onClick={cancelLocation}>Standortabfrage verwerfen</button>}</div>
   <p className="caption">Nur nach Klick und Browserfreigabe. Der eigene Bezugsort bleibt im Browser und wird weder gespeichert noch gesendet. Die Auswahl der Observer bleibt separat.</p>
   {locationNotice&&<p role="status">{locationNotice}</p>}
   {(origin||mapRows.length>0)&&<NearbyMap origin={origin} rows={mapRows} onUseCenter={point=>{cancelLocation();setLat(point.lat.toFixed(6));setLon(point.lon.toFixed(6));setLocationNotice("Kartenmitte lokal übernommen. Ziele anschließend ausdrücklich markieren.");}}/>}
   {!origin?<p className="caption">Gültigen Bezugsort eingeben, um Luftlinienentfernungen zu berechnen.</p>:<>
    <p role="status">{rows.length} passende Observer im gewählten Umkreis. Keine Aussage über Funkreichweite, Hindernisse oder Erreichbarkeit.</p>
    {rows.length>0&&<div className="table-wrap"><table className="observer-geo-results" aria-label="Observer nach Luftlinienentfernung"><thead><tr><th>Observer</th><th>Luftlinie</th><th>Bestätigte Quelle</th><th>Prüfdatum</th></tr></thead>
    <tbody>{rows.map(row=><tr key={row.observer_id}><td data-label="Observer"><div>{row.observer_id}</div></td><td data-label="Luftlinie"><div>{row.distanceKm.toLocaleString("de-DE",{maximumFractionDigits:1})} km</div></td><td data-label="Bestätigte Quelle"><div>{row.source}</div></td><td data-label="Prüfdatum"><div>{row.verified_on}</div></td></tr>)}</tbody></table></div>}
    <button type="button" disabled={!rows.length} onClick={()=>selectFresh(rows.map(row=>row.observer_id))}>Bis zu zehn nächste Observer als Zielgruppe markieren</button>
    <p className="caption">Die Markierung ersetzt die bisherige Auswahl im Katalog. Sie startet keine Sitzung und sendet nichts; du kannst die Zielgruppe anschließend prüfen und ändern.</p>
   </>}
  </>}
 </section>;
}
