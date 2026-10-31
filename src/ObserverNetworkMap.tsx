import {useEffect,useRef,useState} from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export type ObserverMapNode={
 id:string;name?:string;role:number;last_seen:string;observations:number;
 latitude?:number;longitude?:number;average_rssi?:number;average_snr?:number;
};

export function ObserverNetworkMap({nodes,onSelect}:{nodes:ObserverMapNode[];onSelect?:(id:string)=>void}){
 const ref=useRef<HTMLDivElement>(null),mapRef=useRef<L.Map|null>(null),layersRef=useRef<L.LayerGroup|null>(null),tilesRef=useRef<L.TileLayer|null>(null);
 const[background,setBackground]=useState(false);
 const located=nodes.filter(n=>Number.isFinite(n.latitude)&&Number.isFinite(n.longitude));
 useEffect(()=>{
  if(!ref.current)return;
  const map=L.map(ref.current).setView([50.6,9],8),layers=L.layerGroup().addTo(map);
  mapRef.current=map;layersRef.current=layers;
  const resize=typeof ResizeObserver==="undefined"?undefined:new ResizeObserver(()=>map.invalidateSize({pan:false}));
  resize?.observe(ref.current);
  return()=>{resize?.disconnect();map.remove();mapRef.current=null;layersRef.current=null;tilesRef.current=null};
 },[]);
 useEffect(()=>{
  const map=mapRef.current;if(!map)return;
  if(background&&!tilesRef.current)tilesRef.current=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende',maxZoom:19}).addTo(map);
  if(!background&&tilesRef.current){map.removeLayer(tilesRef.current);tilesRef.current=null}
 },[background]);
 useEffect(()=>{
  const map=mapRef.current,layers=layersRef.current;if(!map||!layers)return;
  layers.clearLayers();
  const points:L.LatLngTuple[]=[];
  for(const node of located){
   const point:L.LatLngTuple=[node.latitude!,node.longitude!];points.push(point);
   const label=document.createElement("span");
   label.textContent=`${node.name||"Unbenannter Node"} · ${node.id.slice(0,12)} · ${node.observations} Empfänge · Ø RSSI ${node.average_rssi?.toFixed(1)??"—"} dBm · ADVERT zuletzt ${new Date(node.last_seen).toLocaleString("de-DE")}`;
   const activityRadius=Math.min(18,6+Math.log2(Math.max(1,node.observations)));
   const marker=L.circleMarker(point,{radius:activityRadius,color:node.role===2?"#50d926":"#3c75d4",fillOpacity:.68})
    .bindTooltip(label);
   if(onSelect)marker.on("click",()=>onSelect(node.id));
   marker.addTo(layers);
  }
  if(points.length)map.fitBounds(L.latLngBounds(points),{padding:[35,35],maxZoom:12});
 },[nodes,onSelect]);
 return <section aria-label="Karte verifizierter öffentlicher ADVERT-Standorte">
  <div className="actions"><button type="button" aria-pressed={background} onClick={()=>setBackground(x=>!x)}>{background?"Externen Kartenhintergrund entfernen":"OpenStreetMap-Hintergrund laden"}</button></div>
  <p className="caption">{located.length} signierte ADVERT-Koordinate(n). Die Punktgröße zeigt logarithmisch die Zahl gespeicherter Empfänge im gewählten Zeitraum – keine Funkreichweite. Die Signatur bestätigt die Zugehörigkeit zum öffentlichen Node-Schlüssel, nicht die aktuelle Anwesenheit oder Erreichbarkeit. Der externe Kartenhintergrund wird nur nach Klick geladen.</p>
  <div ref={ref} className="network-map" aria-label="Observer-Netzkarte"/>
  {!located.length&&<p className="empty">Keine verifizierte öffentliche ADVERT-Koordinate im gewählten Zeitraum.</p>}
 </section>;
}
