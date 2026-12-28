import {useEffect,useRef,useState} from "react";
import type {LocalEvent,Test} from "./node";
import type {Station} from "./protocol";
import {localSearch,searchKinds,localSearchLimit,type LocalSearchTarget,type SearchKind} from "./localSearch";

export function LocalSearch({stations,events,tests,onSelect}:{stations:Station[];events:LocalEvent[];tests:Test[];onSelect:(target:LocalSearchTarget)=>void}){
 const dialog=useRef<HTMLDialogElement>(null),input=useRef<HTMLInputElement>(null),trigger=useRef<HTMLButtonElement>(null);
 const [open,setOpen]=useState(false),[query,setQuery]=useState(""),[kind,setKind]=useState<"all"|SearchKind>("all"),[active,setActive]=useState(0);
 const {results,total}=open?localSearch(query,kind,stations,events,tests):{results:[],total:0};
 const activeIndex=Math.min(active,Math.max(0,results.length-1));
 function close(){
  dialog.current?.close();setOpen(false);setQuery("");setKind("all");setActive(0);
 }
 function show(){
  if(!dialog.current?.open){dialog.current?.showModal();setOpen(true);input.current?.focus();}
 }
 useEffect(()=>{
  const key=(event:KeyboardEvent)=>{
   if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="k"){
    event.preventDefault();show();
   }
  };
  window.addEventListener("keydown",key);
  return()=>window.removeEventListener("keydown",key);
 },[]);
 function select(index:number){
  const result=results[index];
  if(!result)return;
  close();onSelect(result.target);
 }
 return <>
  <button type="button" ref={trigger} className="search-trigger" onClick={show} aria-keyshortcuts="Control+k Meta+k" aria-label="Lokale Schnellsuche öffnen">
   <span aria-hidden="true">⌕</span> Suche <kbd>Strg K</kbd>
  </button>
  <dialog ref={dialog} className="local-search-dialog" aria-labelledby="local-search-title"
   onCancel={event=>{event.preventDefault();close();trigger.current?.focus();}}>
   <div className="local-search-heading"><h2 id="local-search-title">Lokale Schnellsuche</h2>
    <button type="button" onClick={()=>{close();trigger.current?.focus();}} aria-label="Schnellsuche schließen">Schließen</button></div>
   <label>Suchbegriff<input ref={input} value={query} maxLength={120} placeholder="Kontakt, Pfad-Hash, Paket, Testergebnis" onChange={event=>{setQuery(event.target.value);setActive(0);}}
    onKeyDown={event=>{
     if(event.key==="ArrowDown"||event.key==="ArrowUp"){
      event.preventDefault();
      if(results.length)setActive((activeIndex+(event.key==="ArrowDown"?1:-1)+results.length)%results.length);
     }else if(event.key==="Enter"&&results.length){event.preventDefault();select(activeIndex);}
    }}/></label>
   <div className="local-search-filters" aria-label="Suchbereich">
    {(["all","station","event","test"] as const).map(value=><button type="button" key={value} aria-pressed={kind===value} onClick={()=>{setKind(value);setActive(0);input.current?.focus();}}>{value==="all"?"Alle":searchKinds[value]}</button>)}
   </div>
   <p role="status">{query.trim().length<2?"Mindestens zwei Zeichen eingeben.":total?results.length+" von "+total+" Treffern · maximal "+localSearchLimit+" pro Bereich":"Keine passenden lokalen Daten."}</p>
   <div className="local-search-results">
    {results.map((result,index)=><button type="button" key={result.key} className={index===activeIndex?"search-result is-active":"search-result"} onMouseEnter={()=>setActive(index)} onClick={()=>select(index)}>
      <span className="search-result-kind">{searchKinds[result.target.kind]}</span>
      <span><strong>{result.title}</strong><small>{result.subtitle}</small></span>
    </button>)}
   </div>
   <p className="caption">Nur Daten dieses Browsers. Es werden keine Suchanfragen an einen Server gesendet.</p>
  </dialog>
 </>;
}
