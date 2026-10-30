import{useState}from"react";
import type{NodeClient}from"./node";
import{csvField,download}from"./storage";

export function LocalNeighboursPanel({node,demo}:{node:NodeClient;demo:boolean}){
 const[target,setTarget]=useState(""),[confirmed,setConfirmed]=useState(false),[pending,setPending]=useState(false),[notice,setNotice]=useState("");
 const repeaters=node.stations.filter(x=>x.type===2&&/^[0-9a-f]{64}$/i.test(x.key)).filter((x,i,a)=>a.findIndex(y=>y.key.toLowerCase()===x.key.toLowerCase())===i).sort((a,b)=>a.name.localeCompare(b.name,"de"));
 const current=repeaters.find(x=>x.key===target),sample=node.contactNeighbours.find(x=>x.key===target);
 async function request(){if(!current||!confirmed)return;setPending(true);setNotice("");try{const r=await node.requestRepeaterNeighbours(current.key);setNotice(r.neighbours.length+" von "+r.total+" gemeldeten Nachbareinträgen lokal ausgewertet.");setConfirmed(false)}catch(e){setNotice(e instanceof Error?e.message:"Nachbarabfrage fehlgeschlagen.")}finally{setPending(false)}}
 function json(){if(!current||!sample)return;download("meshcore-repeater-nachbarn.json",JSON.stringify({version:1,source:"Manuelle GET_NEIGHBOURS-Antwort",repeater:{name:current.name,keyPrefix:current.key.slice(0,12)},at:sample.at,...sample.result,evidenceLimit:"Vom Repeater gemeldete Empfangshistorie; kein direkter Link-, Standort- oder Online-Nachweis."},null,2))}
 function csv(){if(!current||!sample)return;download("meshcore-repeater-nachbarn.csv",["at;repeater;repeater_key_prefix;neighbour_prefix;heard_seconds_ago;snr_db",...sample.result.neighbours.map(x=>[sample.at,current.name,current.key.slice(0,12),x.publicKeyPrefix,x.heardSecondsAgo,x.snr].map(v=>csvField(String(v))).join(";"))].join("\r\n"),"text/csv;charset=utf-8")}
 return <article className="panel" aria-label="Manuelle Repeater-Nachbarabfrage">
  <h2>Repeater-Nachbarn manuell abfragen</h2>
  <p className="caption">Offizielle MeshCore-GET_NEIGHBOURS-Binäranfrage an genau einen vollständigen lokalen Repeaterkontakt. Sie setzt kompatible Repeater-Firmware voraus. Präfix, gemeldetes Alter und SNR bleiben browserlokal; ein Eintrag beweist weder eine direkte Funkstrecke noch aktuellen Online-Status.</p>
  {!node.connected?<p className="empty">Verbinde zuerst deinen eigenen Companion.</p>:repeaters.length===0?<p className="empty">Keine lokalen Repeaterkontakte mit vollständiger Kennung vorhanden.</p>:<>
   <label>Repeater<select value={target} onChange={e=>{setTarget(e.target.value);setConfirmed(false)}}><option value="">Repeater auswählen</option>{repeaters.map(x=><option key={x.key} value={x.key}>{x.name||"Unbenannter Repeater"} · {x.key.slice(0,12)}…</option>)}</select></label>
   <label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Ich möchte diese einzelne aktive Nachbarabfrage jetzt über meinen Node senden.</label>
   <div className="actions"><button type="button" disabled={!current||!confirmed||demo||node.busy||pending} onClick={()=>void request()}>Nachbarn einmalig abfragen</button></div>
  </>}
  {notice&&<p role="status">{notice}</p>}
  {current&&sample&&<>{sample.result.neighbours.length?<div className="table-wrap"><table><thead><tr><th>Nachbarpräfix</th><th>Zuletzt laut Repeater</th><th>SNR</th></tr></thead><tbody>{sample.result.neighbours.map((x,i)=><tr key={x.publicKeyPrefix+i}><td><code>{x.publicKeyPrefix}</code></td><td>vor {x.heardSecondsAgo} Sek.</td><td>{x.snr} dB</td></tr>)}</tbody></table></div>:<p className="empty">Der Repeater meldete keine Nachbareinträge.</p>}<p className="caption">Ausschnitt {sample.result.neighbours.length} von {sample.result.total}; Präfixbreite {sample.result.prefixBytes} Byte. Präfixe können mehrdeutig sein.</p><div className="actions"><button type="button" onClick={json}>Momentaufnahme als JSON</button><button type="button" onClick={csv}>Momentaufnahme als CSV</button></div></>}
 </article>;
}
