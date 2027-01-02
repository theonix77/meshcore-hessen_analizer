import {useState} from "react";
import type {NodeClient} from "./node";
import {createLocalTestMarker} from "./localTestMarker";

export function LocalChannelPanel({node,demo}:{node:NodeClient;demo:boolean}){
 const [selected,setSelected]=useState("");
 const [message,setMessage]=useState("");
 const [confirmed,setConfirmed]=useState(false);
 const [notice,setNotice]=useState("");
 const [pending,setPending]=useState(false);
 const channels=node.connected?node.channels:[];
 const current=channels.find(c=>String(c.index)===selected);
 const textBytes=new TextEncoder().encode(message.trim()).length;
 const canSend=!!current&&!demo&&node.connected&&!node.busy&&!pending&&
   confirmed&&textBytes>0&&textBytes<=80;
 async function read(){
  setSelected("");setConfirmed(false);setMessage("");setNotice("");
  setPending(true);
  try{
   const channels=await node.loadChannels();
   setNotice(channels.length
    ?channels.length+" lokale Kanäle gelesen. Es wurden keine Geheimnisse übernommen."
    :"Keine benannten Kanäle vom Companion geliefert.");
  }catch(e){setNotice(e instanceof Error?e.message:"Kanalabfrage fehlgeschlagen.")}
  finally{setPending(false)}
 }
 async function readQueued(){
  setPending(true);setNotice("");
  try{
   const result=await node.readNextMessageMetadata();
   setNotice(result==="empty"
    ?"Der Companion meldet keine weitere wartende Nachricht."
    :result==="datagram"
     ?"Ein Kanal-Datagramm wurde ausschließlich als Metadaten in den lokalen Monitor übernommen."
     :"Eine wartende Nachricht wurde ausschließlich als Metadaten in den lokalen Monitor übernommen. Text und Kontaktpräfix wurden verworfen.");
  }catch(e){setNotice(e instanceof Error?e.message:"Nachrichtenmetadaten konnten nicht gelesen werden.")}
  finally{setPending(false)}
 }
 async function send(){
  if(!canSend||!current)return;
  setPending(true);setNotice("");
  try{
   await node.sendChannelText(current.index,message);
   setNotice("Text an den eigenen Companion übergeben. Funkzustellung ist nicht bestätigt.");
   setMessage("");setConfirmed(false);
  }catch(e){setNotice(e instanceof Error?e.message:"Companion konnte den Text nicht übernehmen.")}
  finally{setPending(false)}
 }
 return <article className="panel" aria-label="Lokale MeshCore-Kanäle und manueller Testversand">
  <h2>Lokale Kanäle und manueller Testversand</h2>
  <p className="caption">Nur der eigene verbundene Companion wird abgefragt. Kanalgeheimnisse und Nachrichtentexte werden weder gespeichert noch an den Analyzer-Server übertragen. Der Versand erfolgt erst nach deiner Bestätigung. Ein Geräte-OK ist keine Funkzustellbestätigung.</p>
  <div className="actions">
   <button type="button" disabled={demo||!node.connected||node.busy||pending} onClick={()=>void read()}>
    Kanäle am Gerät lesen
   </button>
   <button type="button" disabled={demo||!node.connected||node.busy||pending} onClick={()=>void readQueued()}>
    Nächste wartende Nachricht nur als Metadaten abrufen
   </button>
  </div>
  <p className="caption">Der zweite Knopf ruft bewusst genau einen Warteschlangeneintrag ab. Nachrichtentext und Kontaktpräfix werden sofort verworfen; nur Typ, Byteanzahl, Routingangabe, Senderzeit und vorhandenes SNR erscheinen browserlokal im Paketmonitor.</p>
  {node.connected&&channels.length>0&&<>
   <label>Kanal für den manuellen Versand
    <select aria-label="Kanal für Testnachricht" value={selected} onChange={e=>{
     setSelected(e.target.value);setConfirmed(false);
    }}>
     <option value="">Kanal auswählen</option>
     {channels.map(c=><option key={c.index} value={c.index}>{c.index}: {c.name}</option>)}
    </select>
   </label>
   <div className="actions">
    <button type="button" disabled={demo||node.busy||pending} onClick={()=>{
     setMessage(createLocalTestMarker());
     setConfirmed(false);setNotice("Zufällige MHC-Testkennung als Text vorbereitet. Noch nichts versendet.");
    }}>MHC-Testkennung als Nachricht vorbereiten</button>
   </div>
   <p className="caption">Der Text „MHC-…“ ist nur eine zufällige manuelle Testkennung. Die zentrale Empfangskorrelation benötigt zusätzlich einen tatsächlich beobachteten vollständigen Paketfingerabdruck oder Trace-Tag. Eine automatische GroupText-Entschlüsselung findet nicht statt.</p>
   <label>Kanalnachricht (maximal 80 UTF-8-Bytes)
    <textarea aria-label="Manuelle Kanalnachricht" value={message} maxLength={80}
      rows={3} onChange={e=>{setMessage(e.target.value);setConfirmed(false);}}/>
   </label>
   <p className="caption">{textBytes} von 80 UTF-8-Bytes. Dieses Limit ist eine vorsichtige Anwendungsgrenze, keine behauptete Protokollgrenze.</p>
   <label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/>
    Ich habe Kanal und Text geprüft und möchte die Nachricht ausdrücklich über meinen Node senden.
   </label>
   <div className="actions">
    <button type="button" disabled={!canSend} onClick={()=>void send()}>Nachricht einmalig an Companion übergeben</button>
   </div>
  </>}
  {notice&&<p role="status">{notice}</p>}
 </article>;
}
