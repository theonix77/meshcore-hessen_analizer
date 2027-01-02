import{lazy,Suspense,useState}from"react";
import{type PacketPathResolution,type PacketPathLocation}from"./packetPathResolutionCsv";
const EvidenceMap=lazy(async()=>({default:(await import("./ObserverNetworkMap")).ObserverNetworkMap}));
export function historicalPacketLocations(rows:readonly PacketPathResolution[],limited:boolean,anchor:string){
 const grouped=new Map<string,{id:string;name?:string;location:PacketPathLocation;positions:number[]}>();
 const at=Date.parse(anchor);
 if(limited||!Number.isFinite(at))return [];
 rows.forEach((row,i)=>{
  if(row.state!=="unique"||row.matches.length!==1)return;
  const m=row.matches[0],l=m.location;
  if(m.prefix_evidence!=="full_prefix_match"||!l||!/^\d{1,20}$/.test(l.receipt_id)||
   !/^[a-f0-9]{64}$/i.test(m.id)||!Number.isFinite(l.latitude)||Math.abs(l.latitude)>90||
   !Number.isFinite(l.longitude)||Math.abs(l.longitude)>180||!Number.isFinite(Date.parse(l.received_at))||
   Date.parse(l.received_at)>at||Date.parse(l.received_at)<at-30*86400000)return;
  const old=grouped.get(m.id);if(old){old.positions.push(i+1);return}
  grouped.set(m.id,{id:m.id,name:m.name,location:l,positions:[i+1]});
 });
 return [...grouped.values()];
}
export function ObserverPacketGeoEvidence({rows,limited,anchor,onOpenNode,onOpenObservation}:{rows:PacketPathResolution[];limited:boolean;anchor:string;onOpenNode:(id:string)=>void;onOpenObservation?:(id:string)=>void}){
 const [open,setOpen]=useState(false);
 const points=historicalPacketLocations(rows,limited,anchor);
 if(!points.length)return null;
 return <section aria-label="Historische ADVERT-Kandidatenkarte">
  <button type="button" aria-expanded={open} onClick={()=>setOpen(x=>!x)}>{open?"Historische Kandidatenkarte schließen":"Historische Kandidatenkarte öffnen"}</button>
  {open&&<>
   <p className="caption">Nur gespeicherte, signierte ADVERT-Standorte eindeutiger Präfixkandidaten vor dem Paketempfang. Die Hashpositionen beziehen sich auf die dokumentierte Reihenfolge. Es werden weder Funkstrecken gezeichnet noch aktuelle Standorte, Sendereigenschaften oder Weiterleitungen abgeleitet.</p>
   <Suspense fallback={<p role="status">Karte wird geladen.</p>}><EvidenceMap nodes={points.map(p=>({id:p.id,name:p.name,role:p.location.role??0,prefix:p.location.prefix,latitude:p.location.latitude,longitude:p.location.longitude,last_seen:p.location.received_at,observations:1}))} onSelect={onOpenNode}/></Suspense>
   <div className="table-wrap"><table aria-label="Historische ADVERT-Standortbelege"><thead><tr><th>Hashposition(en)</th><th>Kandidat</th><th>Signierte Koordinate</th><th>ADVERT-Empfang (UTC)</th><th>Beleg</th></tr></thead><tbody>{points.map(p=><tr key={p.id}><td>{p.positions.join(", ")}</td><td><button type="button" onClick={()=>onOpenNode(p.id)}>{p.name||p.id.slice(0,12)}</button></td><td>{p.location.latitude.toFixed(6)}, {p.location.longitude.toFixed(6)}</td><td>{new Date(p.location.received_at).toISOString()}</td><td>{onOpenObservation?<button type="button" onClick={()=>onOpenObservation(p.location.receipt_id)}>ADVERT-Beleg #{p.location.receipt_id}</button>:p.location.receipt_id}</td></tr>)}</tbody></table></div>
  </>}
 </section>;
}
