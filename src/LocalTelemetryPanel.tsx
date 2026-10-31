import {useState} from "react";
import type {NodeClient} from "./node";
import {csvField,download} from "./storage";
import {resolveLocalNeighbour} from "./localNeighbours";

export function LocalTelemetryPanel({node,demo}:{node:NodeClient;demo:boolean}){
 const[target,setTarget]=useState(""),[confirmed,setConfirmed]=useState(false),[pending,setPending]=useState(false),[notice,setNotice]=useState("");
 const contacts=node.stations.filter(x=>/^[0-9a-f]{64}$/i.test(x.key)).filter((x,i,a)=>a.findIndex(y=>y.key.toLowerCase()===x.key.toLowerCase())===i).sort((a,b)=>a.name.localeCompare(b.name,"de"));
 const current=contacts.find(x=>x.key===target),responseIdentity=current?resolveLocalNeighbour(current.key.slice(0,12),node.stations):undefined,sample=node.contactTelemetry.find(x=>x.key===target);
 async function request(){if(!current||!confirmed)return;setPending(true);setNotice("");try{const t=await node.requestContactTelemetry(current.key);setNotice(t.unsupportedType===undefined?"Telemetrieantwort lokal ausgewertet.":"Telemetrie bis zum unbekannten LPP-Typ "+t.unsupportedType+" ausgewertet.");setConfirmed(false)}catch(e){setNotice(e instanceof Error?e.message:"Telemetrieanfrage fehlgeschlagen.")}finally{setPending(false)}}
 function json(){if(!current||!sample)return;download("meshcore-kontakttelemetrie.json",JSON.stringify({version:1,source:"Manuell angefragter lokaler Companion-Kontakt",contact:{name:current.name,keyPrefix:current.key.slice(0,12)},at:sample.at,...sample.telemetry,evidenceLimit:"Momentaufnahme; kein Online-, Standort- oder Zustellnachweis."},null,2))}
 function csv(){if(!current||!sample)return;download("meshcore-kontakttelemetrie.csv",["at;name;key_prefix;channel;type;sensor;unit;value",...sample.telemetry.values.map(x=>[sample.at,current.name,current.key.slice(0,12),x.channel,x.type,x.name,x.unit,typeof x.value==="number"?x.value:JSON.stringify(x.value)].map(v=>csvField(String(v))).join(";"))].join("\r\n"),"text/csv;charset=utf-8")}
 return <article className="panel" aria-label="Manuelle Kontakttelemetrie">
  <h2>Kontakttelemetrie manuell abfragen</h2>
  <p className="caption">Einzelne aktive Funkanfrage an einen vollständigen lokalen Kontakt. Unterstützte Cayenne-LPP-Werte bleiben browserlokal; Rohpayload wird nicht gespeichert. GPS-Werte sind eine vom Kontakt gemeldete Momentaufnahme, kein bestätigter aktueller Standort.</p>
  {!node.connected?<p className="empty">Verbinde zuerst deinen eigenen Companion.</p>:contacts.length===0?<p className="empty">Keine lokalen Kontakte mit vollständiger Kennung vorhanden.</p>:<>
   <label>Telemetrieziel<select value={target} onChange={e=>{setTarget(e.target.value);setConfirmed(false)}}><option value="">Kontakt auswählen</option>{contacts.map(x=><option key={x.key} value={x.key}>{x.name||"Unbenannter Kontakt"} · {x.key.slice(0,12)}…</option>)}</select></label>
   <label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Ich möchte diese einzelne aktive Telemetrieanfrage jetzt über meinen Node senden.</label>
   <div className="actions"><button type="button" disabled={!current||responseIdentity?.state!=="unique"||!confirmed||demo||node.busy||pending} onClick={()=>void request()}>Telemetrie einmalig abfragen</button></div>
   {current&&responseIdentity?.state!=="unique"&&<p className="warning" role="status">Das 6-Byte-Antwortpräfix dieses Kontakts ist nicht eindeutig. Telemetrieabfrage und Zuordnung bleiben gesperrt.</p>}
  </>}
  {notice&&<p role="status">{notice}</p>}
  {current&&sample&&<>{sample.telemetry.values.length?<div className="table-wrap"><table><thead><tr><th>Kanal</th><th>Sensor</th><th>Wert</th></tr></thead><tbody>{sample.telemetry.values.map((x,i)=><tr key={i}><td>{x.channel}</td><td>{x.name} (Typ {x.type})</td><td>{typeof x.value==="number"?x.value+" "+x.unit:JSON.stringify(x.value)}</td></tr>)}</tbody></table></div>:<p className="empty">Keine unterstützten Telemetriewerte enthalten.</p>}<div className="actions"><button type="button" onClick={json}>Momentaufnahme als JSON</button><button type="button" onClick={csv}>Momentaufnahme als CSV</button></div></>}
 </article>;
}
