import {useEffect,useMemo,useRef,useState} from "react";
import type {Map as LeafletMap,LatLngTuple} from "leaflet";
import {EvidenceCatalogLoad} from "./EvidenceCatalogLoad";
import "leaflet/dist/leaflet.css";
import {nearbyObservers,parseGeoCoordinate,parseObserverLocations,type GeoPoint,type ObserverLocation,type NearbyObserver} from "./observerGeoTargets";

function NearbyMap({origin,rows}:{origin:GeoPoint;rows:NearbyObserver[]}){
 const host=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const element=host.current;
  if(!element)return;
  let disposed=false,map:LeafletMap|undefined,resize:ResizeObserver|undefined;
  // Leaflet accesses window at import time; defer it to the mounted browser.
  void import("leaflet").then(({default:L})=>{
   if(disposed)return;
   const instance=L.map(element,{scrollWheelZoom:false}).setView([origin.lat,origin.lon],9);
   map=instance;
   const points:LatLngTuple[]=[[origin.lat,origin.lon]];
   L.circleMarker(points[0],{radius:7,color:"#87959a",fillOpacity:1}).bindTooltip("Bezugsort").addTo(instance);
   for(const row of rows){
    const point:LatLngTuple=[row.lat,row.lon];
    points.push(point);
    const label=document.createElement("span");
    label.textContent=row.observer_id+" · "+row.distanceKm.toLocaleString("de-DE",{maximumFractionDigits:1})+" km Luftlinie";
    L.circleMarker(point,{radius:7,color:"#087a2b",className:"mesh-observer-location",fillOpacity:.8})
     .bindTooltip(label).addTo(instance);
   }
   instance.fitBounds(L.latLngBounds(points),{padding:[24,24],maxZoom:12});
   resize=typeof ResizeObserver==="undefined"?undefined:new ResizeObserver(()=>instance.invalidateSize({pan:false}));
   resize?.observe(element);
  }).catch(()=>{if(!disposed){map?.remove();map=undefined;element.textContent="Karte nicht verfügbar. Entfernungen stehen in der Tabelle."; }});
  return()=>{disposed=true;resize?.disconnect();map?.remove();element.textContent="";};
 },[origin,rows]);
 return <div ref={host} className="network-map observer-nearby-map" aria-label="Bestätigte Observer-Standorte und Bezugsort"/>;
}

/** Mounted only within the authenticated target catalog. Explicitly entered
 * coordinates are temporary; only chosen IDs enter the existing test form. */
export function ObserverGeoTargets({candidateIds,onSelect}:{candidateIds:string[];onSelect:(ids:string[])=>void}){
 const [raw,setRaw]=useState(""),[authorized,setAuthorized]=useState(false);
 const [locations,setLocations]=useState<ObserverLocation[]>([]);
 const [lat,setLat]=useState(""),[lon,setLon]=useState(""),[radius,setRadius]=useState(50);
 const [error,setError]=useState("");
 const a=parseGeoCoordinate(lat,90),b=parseGeoCoordinate(lon,180);
 const origin=useMemo(()=>a===null||b===null?null:{lat:a,lon:b},[a,b]);
 const rows=useMemo(()=>origin?nearbyObservers(locations,candidateIds,origin,radius):[],[locations,candidateIds,origin,radius]);
 const matched=locations.filter(x=>candidateIds.includes(x.observer_id)).length;
 function reset(){setLocations([]);setRaw("");setAuthorized(false);setError("");setLat("");setLon("");}
 function load(){
  if(!authorized)return;
  setLocations([]);setError("");
  try{setLocations(parseObserverLocations(raw));setRaw("");}
  catch(e){setError(e instanceof Error?e.message:"Standortkatalog konnte nicht gelesen werden.");}
 }
 return <section className="panel observer-geo-targets" aria-label="Geografische Observer-Zielauswahl">
  <h5>Geografische Zielauswahl</h5>
  <p className="caption">Nur von dir autorisierte und anhand einer verlässlichen Quelle bestätigte Standorte verwenden. Der Bezugsort und die lokale Auswertung bleiben im Browser. Optional können zentral ausdrücklich freigegebene Standorte geladen werden. Es werden keine Koordinaten aus Regionscodes oder Funkmesswerten geschätzt.</p>
  <EvidenceCatalogLoad kind="geo" onLoad={text=>{setRaw(text);setAuthorized(false);setLocations([]);setError("");}}/>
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
   <p role="status">{locations.length} deklarierte Standorte · {matched} mit exakter Kennung im aktuell geladenen Beobachtungskatalog.</p>
   <div className="filters">
    <label>Breitengrad des Bezugsorts<input inputMode="decimal" maxLength={20} value={lat} onChange={e=>setLat(e.target.value)}/></label>
    <label>Längengrad des Bezugsorts<input inputMode="decimal" maxLength={20} value={lon} onChange={e=>setLon(e.target.value)}/></label>
    <label>Umkreis<select value={radius} onChange={e=>setRadius(Number(e.target.value))}>
     {[5,10,25,50,100,200,500,1000].map(k=><option key={k} value={k}>{k} km</option>)}
    </select></label>
   </div>
   {!origin?<p className="caption">Gültigen Bezugsort eingeben, um Luftlinienentfernungen zu berechnen.</p>:<>
    <p role="status">{rows.length} passende Observer im gewählten Umkreis. Keine Aussage über Funkreichweite, Hindernisse oder Erreichbarkeit.</p>
    <NearbyMap origin={origin} rows={rows}/>
    {rows.length>0&&<div className="table-wrap"><table aria-label="Observer nach Luftlinienentfernung"><thead><tr><th>Observer</th><th>Luftlinie</th><th>Bestätigte Quelle</th><th>Prüfdatum</th></tr></thead>
    <tbody>{rows.map(row=><tr key={row.observer_id}><td>{row.observer_id}</td><td>{row.distanceKm.toLocaleString("de-DE",{maximumFractionDigits:1})} km</td><td>{row.source}</td><td>{row.verified_on}</td></tr>)}</tbody></table></div>}
    <button type="button" disabled={!rows.length} onClick={()=>onSelect(rows.slice(0,10).map(row=>row.observer_id))}>Bis zu zehn nächste Observer als Zielgruppe markieren</button>
    <p className="caption">Die Markierung ersetzt die bisherige Auswahl im Katalog. Sie startet keine Sitzung und sendet nichts; du kannst die Zielgruppe anschließend prüfen und ändern.</p>
   </>}
  </>}
 </section>;
}
