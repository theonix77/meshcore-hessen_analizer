import {useMemo} from "react";
import {buildPathTrie,type TrieCandidate} from "./litescopePathTrie";
import "./ObserverPathTrie.css";

export function ObserverPathTrie({rows,onOpenObservation}:{rows:TrieCandidate[];onOpenObservation?:(id:string)=>void}){
 const tree=useMemo(()=>buildPathTrie(rows),[rows]);
 const x=(depth:number)=>20+depth*152;
 return <section aria-label="Verzweigte Hashpfade" className="observer-path-trie">
  <h5>Verzweigter Hashpfadgraph</h5>
  <p className="caption">Gemeinsame Präfixpositionen der gemeldeten Hashfolgen werden zusammengefasst. Die Linien zeigen keine bestätigten Funkverbindungen; die Wurzel bezeichnet die gemeinsame Inhaltskennung, nicht einen Sender. Leere oder ungültige Pfade bleiben in der nachfolgenden Belegtabelle.</p>
  {tree.shown>0?<><p role="status">{tree.shown} Beobachtungen im Graphen · {tree.invalid} ohne darstellbare Hashfolge{tree.omitted>0?" · "+tree.omitted+" weitere in der Tabelle":""}.</p>
   <div className="observer-path-trie-scroll" tabIndex={0} role="region" aria-label="Scrollbarer Hashpfadgraph">
    <svg width={x(tree.maxDepth)+152} height={40+tree.leafCount*58} aria-label="Gemeldete Hashfolgen nach gemeinsamem Präfix" role="img">
     {tree.edges.map(([a,b])=><path key={b.id} d={`M${x(a.depth)+118},${a.y} C${x(a.depth)+134},${a.y} ${x(b.depth)-16},${b.y} ${x(b.depth)},${b.y}`} className="path-trie-edge" fill="none"/>)}
     {tree.nodes.map(n=><g key={n.id} transform={`translate(${x(n.depth)},${n.y-19})`} className={`path-trie-node path-trie-${n.kind}`}>
      <title>{n.label}{n.kind==="observer"?" · "+(n.exactFrame?"Exakter Frame":"Abweichender Frame")+" · "+n.receiptIds.length+" Beleg(e)":""}</title>
      <rect width="118" height="38" rx="4"/>
      <text x="59" y={n.kind==="observer"?15:23} textAnchor="middle">{n.label.length>16?n.label.slice(0,15)+"…":n.label}</text>
      {n.kind==="observer"&&<text x="59" y="30" textAnchor="middle" className="path-trie-secondary">{n.exactFrame?"Exakt":"Variante"} · {n.receiptIds.length} Beleg(e)</text>}
     </g>)}
    </svg>
   </div>
   {onOpenObservation&&<details><summary>Belege der dargestellten Zweige öffnen</summary><ul className="path-trie-links">{tree.nodes.filter(n=>n.kind==="observer").map(n=><li key={n.id}>{n.label} · {n.receiptIds.map(id=><button type="button" key={id} onClick={()=>onOpenObservation(id)}>#{id} öffnen</button>)}</li>)}</ul></details>}
  </>:<p className="empty">Keine darstellbaren Pfadfolgen vorhanden.</p>}
 </section>;
}
