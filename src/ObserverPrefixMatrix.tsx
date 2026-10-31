import {useMemo,useState} from "react";
import "./LiteScopeHashMatrix.css";

export type ObservedPrefixNode={id:string;prefix:string;role:number;name?:string};
type Width=1|2|3;

/** Public ADVERT key-prefix evidence. The 64-hex node ID is a SHA-256
 * pseudonym and must never be treated as the original public key. */
export function observedPrefixGroups(nodes:ObservedPrefixNode[],bytes:Width){
 const unique=new Map<string,Map<string,ObservedPrefixNode>>();
 const seen=new Set<string>();
 for(const node of nodes){
  if(!/^[a-f0-9]{64}$/i.test(node.id)||!/^(?:[a-f0-9]{2}){1,3}$/i.test(node.prefix))continue;
  const id=node.id.toLowerCase(),prefix=node.prefix.toLowerCase();
  seen.add(id);
  if(prefix.length<bytes*2)continue;
  const key=prefix.slice(0,bytes*2);
  if(!unique.has(key))unique.set(key,new Map());
  unique.get(key)!.set(id,node);
 }
 const groups=[...unique.entries()].map(([prefix,items])=>({prefix,nodes:[...items.values()],repeaters:[...items.values()].filter(node=>node.role===2).length}))
 .sort((a,b)=>a.prefix.localeCompare(b.prefix));
 const tracked=new Set(groups.flatMap(group=>group.nodes.map(node=>node.id.toLowerCase()))).size;
 return {groups,tracked,unavailable:seen.size-tracked,collisionGroups:groups.filter(group=>group.repeaters>1).length};
}

export function ObserverPrefixMatrix({nodes,limited,onInspectNode,localMatches,onChooseRepeater}:{
 nodes:ObservedPrefixNode[];limited:boolean;onInspectNode:(id:string)=>void;
 localMatches?:Map<string,string>;onChooseRepeater?:(localPublicKey:string)=>void;
}){
 const [bytes,setBytes]=useState<Width>(1),[selected,setSelected]=useState("");
 const result=useMemo(()=>observedPrefixGroups(nodes,bytes),[nodes,bytes]);
 const firstBytes=useMemo(()=>new Set(result.groups.map(group=>group.prefix.slice(0,2))),[result]);
 const selectedGroups=result.groups.filter(group=>group.prefix.startsWith(selected));
 const hex="0123456789ABCDEF";
 return <article className="panel" aria-label="Hashmatrix signaturgeprüfter öffentlicher ADVERT-Präfixe">
  <h3>Hashmatrix öffentlicher ADVERT-Präfixe</h3>
  <p className="caption">Die Node-Kennungen sind SHA-256-Pseudonyme, keine vollständigen Public Keys. Die Matrix nutzt ausschließlich separat gespeicherte, signaturgeprüfte öffentliche Schlüsselpräfixe (maximal 3 Byte). Sie erfindet keine zusätzlichen Präfixbytes und zeigt keine unbestätigten Funkstrecken.</p>
  <div className="actions" role="group" aria-label="Breite des tatsächlich verfügbaren ADVERT-Präfixes">
   {([1,2,3] as const).map(w=><button type="button" key={w} aria-pressed={bytes===w} onClick={()=>{setBytes(w);setSelected("");}}>{w} Byte</button>)}
  </div>
  <p className="caption">{result.tracked} Nodes mit belegtem {bytes}-Byte-Präfix · {result.collisionGroups} bekannte Präfixgruppen mit mehreren Repeatern · {result.unavailable} Nodes ohne ausreichend langen Präfix. 4-Byte-Präfixe sind aus diesen gespeicherten ADVERT-Daten nicht verfügbar.</p>
  <div className="hash-matrix-scroller"><div className="hash-matrix-grid" role="group" aria-label="256 erste Präfixbytes">
   <span className="hash-matrix-axis" aria-hidden="true"/>
   {[...hex].map(ch=><span className="hash-matrix-axis" key={"h-"+ch}>{ch}</span>)}
   {[...hex].map(row=><div className="hash-matrix-row" key={row}><span className="hash-matrix-axis" aria-hidden="true">{row}</span>
    {[...hex].map(col=>{const key=(row+col).toLowerCase(),active=firstBytes.has(key);return <button className={"hash-matrix-cell hash-matrix-"+(active?"taken":"empty")} type="button" disabled={!active} aria-pressed={selected===key} aria-label={"Präfix "+key} key={key} onClick={()=>setSelected(v=>v===key?"":key)}>{row+col}</button>})}
   </div>)}
  </div></div>
  {selected&&<div className="table-wrap"><table aria-label="Tatsächlich bekannte ADVERT-Präfixkandidaten">
   <thead><tr><th>Öffentlicher Präfix</th><th>Verifizierte Node-Pseudonyme</th><th>Repeater</th><th>Aktionen</th></tr></thead>
   <tbody>{selectedGroups.map(group=><tr key={group.prefix}><td><code>{group.prefix}</code></td><td>{group.nodes.length}{group.repeaters>1?" · mehrdeutig":""}</td><td>{group.repeaters}</td><td>{group.nodes.map(node=><div key={node.id}><button type="button" onClick={()=>onInspectNode(node.id)}>{node.name||node.id.slice(0,12)+"…"}</button>{onChooseRepeater&&localMatches?.has(node.id.toLowerCase())&&node.role===2&&<button type="button" onClick={()=>onChooseRepeater(localMatches.get(node.id.toLowerCase())!)}>Lokalen Repeater zum Hop-Test</button>}</div>)}</td></tr>)}</tbody>
  </table></div>}
  {limited&&<p className="caption">Der Serverkatalog wurde begrenzt. Nicht gefundene oder scheinbar eindeutige Präfixe gelten ausdrücklich nicht als vollständiger Identitätsnachweis.</p>}
  <p className="caption">Auch ein innerhalb des geladenen Katalogs einmaliger Präfix identifiziert nicht nachweislich jeden möglichen Funksender. Lokale Routenübernahme erfolgt ausschließlich nach SHA-256-Abgleich mit einem vollständig bekannten Repeaterkontakt im eigenen Browser.</p>
 </article>;
}
