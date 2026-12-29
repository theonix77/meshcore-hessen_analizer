import {useEffect,useRef,useState} from "react";
import {evidenceLabels,loadEvidenceCatalog,type EvidenceKind} from "./observerEvidenceCatalog";

/** Explicit, cancellable read through the existing authenticated admin API.
 * Local input never has to be uploaded for analysis. */
export function EvidenceCatalogLoad({kind,onLoad,disabled=false}:{kind:EvidenceKind;onLoad:(json:string)=>void;disabled?:boolean}){
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState("");
 const request=useRef<AbortController|null>(null);
 useEffect(()=>()=>request.current?.abort(),[]);
 async function load(){
  if(busy||disabled)return;
  request.current?.abort();const controller=new AbortController();request.current=controller;setBusy(true);setNotice("");
  try{
   const result=await loadEvidenceCatalog(kind,controller.signal);
   if(controller.signal.aborted)return;
   if(!result.rows.length){setNotice("Kein aktiver zentraler Katalog mit freigegebenen Datensätzen. Lokaler Import bleibt möglich.");return;}
   onLoad(JSON.stringify(result.rows,null,2));
   setNotice(result.rows.length+" zentral freigegebene Datensätze geladen. Bitte Übernahme bestätigen.");
  }catch(e){if(!controller.signal.aborted)setNotice(e instanceof Error?e.message:"Zentraler Katalog nicht verfügbar.");}
  finally{if(request.current===controller){request.current=null;setBusy(false);}}
 }
 return <div className="actions"><button type="button" disabled={busy||disabled} onClick={()=>void load()}>Zentrale {evidenceLabels[kind]} laden</button>{notice&&<p role="status">{notice}</p>}</div>;
}
