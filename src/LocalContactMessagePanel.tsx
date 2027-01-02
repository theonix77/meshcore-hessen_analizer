import {useState} from "react";
import type {NodeClient} from "./node";

export function LocalContactMessagePanel({node,demo}:{node:NodeClient;demo:boolean}){
 const [target,setTarget]=useState("");
 const [message,setMessage]=useState("");
 const [confirmed,setConfirmed]=useState(false);
 const [pending,setPending]=useState(false);
 const [notice,setNotice]=useState("");
 const contacts=node.stations
  .filter(x=>/^[0-9a-f]{64}$/i.test(x.key))
  .filter((x,i,all)=>all.findIndex(y=>y.key.toLowerCase()===x.key.toLowerCase())===i)
  .sort((a,b)=>a.name.localeCompare(b.name,"de"));
 const current=contacts.find(x=>x.key===target);
 const textBytes=new TextEncoder().encode(message.trim()).length;
 const canSend=!!current&&!demo&&node.connected&&!node.busy&&!pending&&
  confirmed&&textBytes>0&&textBytes<=80;
 async function send(){
  if(!canSend||!current)return;
  setPending(true);setNotice("");
  try{
   await node.sendContactText(current.key,message);
   setNotice("Direkttext an den eigenen Companion übergeben. Funkzustellung ist nicht bestätigt.");
   setMessage("");setConfirmed(false);
  }catch(e){setNotice(e instanceof Error?e.message:"Companion konnte den Direkttext nicht übernehmen.")}
  finally{setPending(false)}
 }
 return <article className="panel" aria-label="Manueller Direkttext an lokalen Kontakt">
  <h2>Manueller Direkttext an Kontakt</h2>
  <p className="caption">Nur an einen vollständig geladenen Kontakt des eigenen Companions. Der Text bleibt im Browser und im Gerätekommando, wird nicht in Historie, Paketmonitor oder Server gespeichert. Geräteannahme ist keine Zustellbestätigung.</p>
  {!node.connected?<p className="empty">Verbinde zuerst deinen eigenen Companion.</p>:
   contacts.length===0?<p className="empty">Keine Kontakte mit vollständiger 32-Byte-Kennung geladen.</p>:<>
    <label>Zielkontakt
     <select value={target} onChange={e=>{setTarget(e.target.value);setConfirmed(false);}}>
      <option value="">Kontakt auswählen</option>
      {contacts.map(x=><option key={x.key} value={x.key}>{x.name||"Unbenannter Kontakt"} · {x.key.slice(0,12)}…</option>)}
     </select>
    </label>
    <label>Direktnachricht (maximal 80 UTF-8-Bytes)
     <textarea rows={3} maxLength={80} value={message} onChange={e=>{setMessage(e.target.value);setConfirmed(false);}}/>
    </label>
    <p className="caption">{textBytes} von 80 UTF-8-Bytes. Das Limit ist eine vorsichtige Anwendungsgrenze.</p>
    <label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>
     Ich habe Ziel und Text geprüft und möchte diese einzelne Nachricht ausdrücklich über meinen Node senden.
    </label>
    <div className="actions"><button type="button" disabled={!canSend} onClick={()=>void send()}>Direkttext einmalig an Companion übergeben</button></div>
   </>}
  {notice&&<p role="status">{notice}</p>}
 </article>;
}
