import {useEffect,useMemo,useRef,useState} from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./ObserverNetworkMap.css";
import {filterObserverMapNodes,groupObserverMapNodes,hasObserverMapLocation,observerMapPrefixWidth,observerMapRole,observerMapRoles,type ObserverMapNode} from "./observerMapClusters";
export type {ObserverMapNode} from "./observerMapClusters";

export function ObserverNetworkMap({nodes,onSelect,focusRequest}:{nodes:ObserverMapNode[];onSelect?:(id:string)=>void;focusRequest?:{id:string}}){
 const ref=useRef<HTMLDivElement>(null),mapRef=useRef<L.Map|null>(null),layersRef=useRef<L.LayerGroup|null>(null),tilesRef=useRef<L.TileLayer|null>(null);
 const [background,setBackground]=useState(false),[role,setRole]=useState(""),[width,setWidth]=useState(""),[hash,setHash]=useState("");
 const consumed=useRef<{id:string}|undefined>(undefined);
 const located=useMemo(()=>nodes.filter(hasObserverMapLocation),[nodes]);
 const visible=useMemo(()=>filterObserverMapNodes(nodes,role,width,hash),[nodes,role,width,hash]);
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
  const redraw=()=>{
   layers.clearLayers();
   for(const group of groupObserverMapNodes(visible,n=>map.project([n.latitude,n.longitude],map.getZoom()))){
    const first=group[0],point:L.LatLngTuple=[first.latitude,first.longitude];
    if(group.length===1){
     const label=document.createElement("span");
     const prefix=observerMapPrefixWidth(first)==="unknown"?"kein belegter Präfix":first.prefix!.toUpperCase();
     label.textContent=`${first.name||"Unbenannter Node"} · ${observerMapRole(first).label} · ${prefix} · ${first.observations} Empfänge · Ø RSSI ${first.average_rssi?.toFixed(1)??"—"} dBm · ADVERT zuletzt ${new Date(first.last_seen).toLocaleString("de-DE")}`;
     const icon=document.createElement("span");icon.className="observer-map-point";icon.style.background=observerMapRole(first).color;
     const size=Math.min(34,18+2*Math.log2(Math.max(1,first.observations)));
     const marker=L.marker(point,{icon:L.divIcon({className:"observer-map-point-icon",html:icon,iconSize:[size,size],iconAnchor:[size/2,size/2]}),title:label.textContent,alt:label.textContent,keyboard:true}).bindTooltip(label);
     if(onSelect)marker.on("click",()=>onSelect(first.id));
     marker.addTo(layers);continue;
    }
    const parts=observerMapRoles.map(r=>({...r,count:group.filter(n=>observerMapRole(n).id===r.id).length})).filter(r=>r.count);
    const summary=parts.map(r=>`${r.count} ${r.label}`).join(" · ");
    const icon=document.createElement("span");icon.className="observer-map-cluster-count";icon.textContent=String(group.length);
    let offset=0;icon.style.background=`conic-gradient(${parts.map(r=>{const start=offset;offset+=100*r.count/group.length;return `${r.color} ${start}% ${offset}%`}).join(",")})`;
    const popup=document.createElement("div");popup.className="observer-map-members";
    const title=document.createElement("strong");title.textContent=`${group.length} Kartenpunkte`;popup.append(title);
    const description=document.createElement("p");description.textContent=summary;popup.append(description);
    for(const n of group){
     const button=document.createElement("button");button.type="button";button.textContent=`${n.name||n.id.slice(0,12)} · ${observerMapRole(n).label} · ${observerMapPrefixWidth(n)==="unknown"?"—":n.prefix!.toUpperCase()}`;
     if(onSelect)button.addEventListener("click",()=>onSelect(n.id));else button.disabled=true;
     popup.append(button);
    }
    const marker=L.marker(point,{icon:L.divIcon({className:"observer-map-cluster",html:icon,iconSize:[42,42],iconAnchor:[21,21]}),title:`${group.length} Kartenpunkte: ${summary}`,keyboard:true}).bindPopup(popup,{maxWidth:250,maxHeight:210});
    marker.addTo(layers);
   }
  };
  if(visible.length)map.fitBounds(L.latLngBounds(visible.map(n=>[n.latitude,n.longitude] as L.LatLngTuple)),{padding:[35,35],maxZoom:12,animate:false});
  redraw();map.on("zoomend",redraw);
  return()=>{map.off("zoomend",redraw);layers.clearLayers()};
 },[visible,onSelect]);
 useEffect(()=>{
  if(!focusRequest||consumed.current===focusRequest)return;
  const node=located.find(n=>n.id===focusRequest.id);if(!node)return;
  if(role||width||hash){setRole("");setWidth("");setHash("");return}
  consumed.current=focusRequest;
  mapRef.current?.setView([node.latitude,node.longitude],15,{animate:false});
  ref.current?.scrollIntoView({block:"center",behavior:"auto"});
 },[focusRequest,located,role,width,hash]);
 return <section aria-label="Karte verifizierter öffentlicher ADVERT-Standorte">
  <div className="actions"><button type="button" aria-pressed={background} onClick={()=>setBackground(x=>!x)}>{background?"Externen Kartenhintergrund entfernen":"OpenStreetMap-Hintergrund laden"}</button></div>
  <div className="filters observer-map-filters"><label>Kartenrolle<select aria-label="Kartenrolle" value={role} onChange={e=>setRole(e.target.value)}><option value="">Alle</option>{observerMapRoles.map(r=><option key={r.id} value={r.id}>{r.label}</option>)}</select></label><label>Karten-Präfixbreite<select aria-label="Karten-Präfixbreite" value={width} onChange={e=>setWidth(e.target.value)}><option value="">Alle</option><option value="1">1 Byte</option><option value="2">2 Byte</option><option value="3">3 Byte</option><option value="unknown">Nicht belegt</option></select></label><label>Öffentlicher Kartenpräfix<input aria-label="Öffentlicher Kartenpräfix" value={hash} maxLength={6} onChange={e=>setHash(e.target.value.replace(/[^a-f0-9]/gi,""))}/></label></div>
  <div className="observer-map-legend" aria-label="Kartenrollen und Trefferzahlen">{observerMapRoles.map(r=><span key={r.id}><i style={{background:r.color}} aria-hidden="true"/>{r.label} · {visible.filter(n=>observerMapRole(n).id===r.id).length}</span>)}</div>
  <p className="caption" role="status">{visible.length} von {located.length} signierten ADVERT-Koordinaten. Die Punktgröße zeigt logarithmisch gespeicherte Empfänge; Gruppen zeigen die Zahl und Rollen der dargestellten Knoten, keine Funkreichweite. Eine Signatur bestätigt die Schlüsselzugehörigkeit, nicht die aktuelle Anwesenheit oder Erreichbarkeit. Die Präfixbreite bezeichnet den gespeicherten öffentlichen Schlüsselpräfix, nicht eine vermutete Routingbreite. Externe Kartenkacheln werden nur nach Klick geladen.</p>
  <div ref={ref} className="network-map" aria-label="Observer-Netzkarte"/>
  {!located.length?<p className="empty">Keine verifizierte öffentliche ADVERT-Koordinate im gewählten Zeitraum.</p>:!visible.length&&<p className="empty">Keine verifizierte Koordinate entspricht den Kartenfiltern.</p>}
 </section>;
}
