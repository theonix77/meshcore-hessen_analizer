import {useEffect,useRef,useState} from "react";
import {adminApi} from "./adminApi";
import {parseObserverLocations} from "./observerGeoTargets";

export function ObserverSignedGeoLoad({onLoad}:{onLoad:(json:string)=>void}){
 const[busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const request=useRef(0);useEffect(()=>()=>{request.current++},[]);
 async function load(){
  const token=++request.current;setBusy(true);setNotice("");
  try{
   const result=await adminApi<{source:string;rows:unknown[]}>("observer/signed-geo");
   if(request.current!==token)return;
   if(result.source!=="signed_advert_exact_observer_key"||!Array.isArray(result.rows))throw Error("Ungültige Standortantwort.");
   if(!result.rows.length){setNotice("Keine aktuellen signierten Koordinaten mit exakt passender freigegebener Observer-Kennung. Manuelle Quellen bleiben möglich.");return;}
   const json=JSON.stringify(result.rows,null,2);const rows=parseObserverLocations(json);
   onLoad(json);setNotice(rows.length+" signierte Standortangaben geladen. Herkunft und tatsächliche Position vor Übernahme prüfen.");
  }catch(e){if(request.current===token)setNotice(e instanceof Error?e.message:"Signierte Standorte nicht verfügbar.");}finally{if(request.current===token)setBusy(false);}
 }
 return <div className="actions"><button type="button" disabled={busy} onClick={()=>void load()}>{busy?"Signierte Standortangaben werden geprüft":"Signierte Observer-Standorte aus ADVERTs laden"}</button>{notice&&<p role="status">{notice}</p>}</div>;
}
