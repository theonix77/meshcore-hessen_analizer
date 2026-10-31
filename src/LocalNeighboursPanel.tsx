import{useState}from"react";
import type{NodeClient}from"./node";
import{csvField,download}from"./storage";
import{resolveLocalNeighbour,type LocalNeighbourOrder}from"./localNeighbours";

const orderLabels:Record<LocalNeighbourOrder,string>={
 0:"neueste zuerst",1:"älteste zuerst",2:"stärkstes SNR zuerst",3:"schwächstes SNR zuerst",
};

export function LocalNeighboursPanel({node,demo,onChooseRepeater}:{node:NodeClient;demo:boolean;onChooseRepeater?:(key:string)=>void}){
 const[target,setTarget]=useState(""),[confirmed,setConfirmed]=useState(false),[pending,setPending]=useState(false),[notice,setNotice]=useState("");
 const[offset,setOffset]=useState(0),[order,setOrder]=useState<LocalNeighbourOrder>(2),[prefixBytes,setPrefixBytes]=useState(8);
 const pageSize=20;
 const repeaters=node.stations.filter(x=>x.type===2&&/^[0-9a-f]{64}$/i.test(x.key)).filter((x,i,a)=>a.findIndex(y=>y.key.toLowerCase()===x.key.toLowerCase())===i).sort((a,b)=>a.name.localeCompare(b.name,"de"));
 const current=repeaters.find(x=>x.key===target);
 const sample=node.contactNeighbours.find(x=>x.key===target&&x.result.offset===offset&&x.result.order===order&&x.result.prefixBytes===prefixBytes);
 const fetchedPages=node.contactNeighbours.filter(x=>x.key===target&&x.result.order===order&&x.result.prefixBytes===prefixBytes).sort((a,b)=>(a.result.offset??0)-(b.result.offset??0));
 async function request(){
  if(!current||!confirmed)return;
  setPending(true);setNotice("");
  try{
   const result=await node.requestRepeaterNeighbours(current.key,pageSize,offset,order,prefixBytes);
   const first=result.neighbours.length?offset+1:0,last=offset+result.neighbours.length;
   setNotice(`Einträge ${first}–${last} von ${result.total} lokal ausgewertet.`);
   setConfirmed(false);
  }catch(e){setNotice(e instanceof Error?e.message:"Nachbarabfrage fehlgeschlagen.")}
  finally{setPending(false)}
 }
 function json(){
  if(!current||!sample)return;
  download("meshcore-repeater-nachbarn.json",JSON.stringify({
   version:2,source:"Manuelle GET_NEIGHBOURS-Antwort",
   repeater:{name:current.name,keyPrefix:current.key.slice(0,12)},at:sample.at,
   total:sample.result.total,offset:sample.result.offset,requestedCount:sample.result.requestedCount,
   order:sample.result.order,orderLabel:orderLabels[order],prefixBytes:sample.result.prefixBytes,
   neighbours:sample.result.neighbours.map(x=>{const resolution=resolveLocalNeighbour(x.publicKeyPrefix,node.stations);return{...x,localResolution:resolution.state,localMatches:resolution.matches.map(match=>({name:match.name,key:match.key,type:match.type}))}}),
   evidenceLimit:"Vom Repeater gemeldete Empfangshistorie; kein direkter Link-, Standort- oder Online-Nachweis.",
  },null,2))
 }
 function csv(){
  if(!current||!sample)return;
  download("meshcore-repeater-nachbarn.csv",[
   "at;repeater;repeater_key_prefix;offset;order;prefix_bytes;neighbour_prefix;heard_seconds_ago;snr_db;local_resolution;local_match_count;local_match_key",
   ...sample.result.neighbours.map(x=>{const resolution=resolveLocalNeighbour(x.publicKeyPrefix,node.stations);return[sample.at,current.name,current.key.slice(0,12),offset,orderLabels[order],prefixBytes,x.publicKeyPrefix,x.heardSecondsAgo,x.snr,resolution.state,resolution.matches.length,resolution.state==="unique"?resolution.matches[0].key:""].map(v=>csvField(String(v))).join(";")}),
  ].join("\r\n"),"text/csv;charset=utf-8")
 }
 function changeQuery(nextOrder:LocalNeighbourOrder,nextPrefix:number){
  setOrder(nextOrder);setPrefixBytes(nextPrefix);setOffset(0);setConfirmed(false);setNotice("");
 }
 return <article className="panel" aria-label="Manuelle Repeater-Nachbarabfrage">
  <h2>Repeater-Nachbarn manuell abfragen</h2>
  <p className="caption">Offizielle MeshCore-GET_NEIGHBOURS-Binäranfrage an genau einen vollständigen lokalen Repeaterkontakt. Jede Seite wird einzeln bestätigt. Präfix, gemeldetes Alter und SNR bleiben browserlokal; ein Eintrag beweist weder eine direkte Funkstrecke noch aktuellen Online-Status.</p>
  {!node.connected?<p className="empty">Verbinde zuerst deinen eigenen Companion.</p>:repeaters.length===0?<p className="empty">Keine lokalen Repeaterkontakte mit vollständiger Kennung vorhanden.</p>:<>
   <label>Repeater<select value={target} onChange={e=>{setTarget(e.target.value);setOffset(0);setConfirmed(false);setNotice("")}}><option value="">Repeater auswählen</option>{repeaters.map(x=><option key={x.key} value={x.key}>{x.name||"Unbenannter Repeater"} · {x.key.slice(0,12)}…</option>)}</select></label>
   <label>Sortierung<select value={order} onChange={e=>changeQuery(Number(e.target.value)as LocalNeighbourOrder,prefixBytes)}>{([0,1,2,3]as LocalNeighbourOrder[]).map(value=><option key={value} value={value}>{orderLabels[value]}</option>)}</select></label>
   <label>Präfixbreite<select value={prefixBytes} onChange={e=>changeQuery(order,Number(e.target.value))}>{[4,6,8,12,16].map(value=><option key={value} value={value}>{value} Byte</option>)}</select></label>
   <p className="caption">Vorbereitete Seite: Offset {offset}, maximal {pageSize} Einträge. Größere Präfixe verringern Mehrdeutigkeiten, sofern die Repeater-Firmware sie unterstützt.</p>
   <label><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/> Ich möchte diese einzelne aktive Nachbarabfrage jetzt über meinen Node senden.</label>
   <div className="actions"><button type="button" disabled={!current||!confirmed||demo||node.busy||pending} onClick={()=>void request()}>Diese Seite einmalig abfragen</button></div>
  </>}
  {notice&&<p role="status">{notice}</p>}
  {current&&fetchedPages.length>0&&<p className="caption">Browserlokal geladene Seiten dieser Sortierung: {fetchedPages.map(x=>(x.result.offset??0)/pageSize+1).join(", ")}.</p>}
  {current&&sample&&<>{sample.result.neighbours.length?<div className="table-wrap"><table><thead><tr><th>Nachbarpräfix</th><th>Lokale Zuordnung</th><th>Zuletzt laut Repeater</th><th>SNR</th></tr></thead><tbody>{sample.result.neighbours.map((x,i)=>{const resolution=resolveLocalNeighbour(x.publicKeyPrefix,node.stations),match=resolution.state==="unique"?resolution.matches[0]:undefined;return <tr key={x.publicKeyPrefix+i}><td><code>{x.publicKeyPrefix}</code></td><td>{resolution.state==="ambiguous"?`mehrdeutig (${resolution.matches.length})`:resolution.state==="unknown"?"kein lokaler Vollkontakt":resolution.state==="invalid"?"ungültiges Präfix":<>{match?.name||match?.key.slice(0,12)}{match?.type===2&&onChooseRepeater&&<><br/><button type="button" onClick={()=>onChooseRepeater(match.key)}>Zur Hop-Route</button></>}</>}</td><td>vor {x.heardSecondsAgo} Sek.</td><td>{x.snr} dB</td></tr>})}</tbody></table></div>:<p className="empty">Der Repeater meldete auf dieser Seite keine Nachbareinträge.</p>}
   <p className="caption">Einträge {sample.result.neighbours.length?offset+1:0}–{offset+sample.result.neighbours.length} von {sample.result.total}; {orderLabels[order]}; Präfixbreite {sample.result.prefixBytes} Byte. Präfixe werden nur bei genau einem vollständigen lokalen Kontakt zugeordnet.</p>
   <div className="actions">
    <button type="button" disabled={offset===0||pending} onClick={()=>{setOffset(Math.max(0,offset-pageSize));setConfirmed(false);setNotice("")}}>Vorherige Seite</button>
    <button type="button" disabled={offset+sample.result.neighbours.length>=sample.result.total||pending} onClick={()=>{setOffset(offset+pageSize);setConfirmed(false);setNotice("")}}>Nächste Seite vorbereiten</button>
    <button type="button" onClick={json}>Diese Seite als JSON</button><button type="button" onClick={csv}>Diese Seite als CSV</button>
   </div>
  </>}
 </article>;
}
