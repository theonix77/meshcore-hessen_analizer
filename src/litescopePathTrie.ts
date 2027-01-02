/**
 * Trie construction and weighted leaf layout adapted from RikoDEV/litescope,
 * frontend/src/pages/PacketTrace.tsx (buildTrie, assignLayout, collectAll),
 * f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9. Copyright (c) 2026 riko.dev, MIT.
 * License: third_party/litescope/LICENSE.md.
 * Here every branch denotes only a reported hash sequence, not a radio link,
 * transmitter, timing measurement or resolved identity.
 */
export type TrieCandidate={id:string;observer_id:string;exact_frame:boolean;path_hashes:string[]};
export type PathTrieNode={id:string;label:string;kind:"root"|"hash"|"observer";children:PathTrieNode[];depth:number;y:number;leafCount:number;receiptIds:string[];exactFrame?:boolean};
const makeNode=(id:string,label:string,kind:PathTrieNode["kind"]):PathTrieNode=>({id,label,kind,children:[],depth:0,y:0,leafCount:0,receiptIds:[]});
const validPath=(path:unknown):path is string[]=>Array.isArray(path)&&path.length>0&&path.length<=63&&path.every(x=>typeof x==="string"&&/^(?:[a-f0-9]{2}|[a-f0-9]{4}|[a-f0-9]{6}|[a-f0-9]{8})$/i.test(x)&&x.length===path[0].length);
function assignLayout(node:PathTrieNode,depth:number,slotStart:number,slotH:number):number{
 node.depth=depth;
 if(node.children.length===0){node.y=slotStart+slotH/2;node.leafCount=1;return slotStart+slotH;}
 let next=slotStart,totalLeaves=0,sumY=0;
 for(const child of node.children){next=assignLayout(child,depth+1,next,slotH);totalLeaves+=child.leafCount;sumY+=child.y*child.leafCount;}
 node.y=sumY/totalLeaves;node.leafCount=totalLeaves;return next;
}
export function buildPathTrie(rows:readonly TrieCandidate[],limit=40){
 const root=makeNode("root","Paketkennung","root");
 const shown=new Set<string>();let invalid=0,omitted=0;
 for(const row of rows){
  if(!row||!validPath(row.path_hashes)||typeof row.observer_id!=="string"||!row.observer_id||typeof row.id!=="string"||!/^\d{1,20}$/.test(row.id)||typeof row.exact_frame!=="boolean"){invalid++;continue;}
  if(shown.has(row.id))continue;
  if(shown.size>=limit){omitted++;continue;}
  shown.add(row.id);
  let current=root;
  for(const hash of row.path_hashes){
   const label=hash.toUpperCase(),id=current.id+"/h:"+label;
   let child=current.children.find(c=>c.id===id);
   if(!child){child=makeNode(id,label,"hash");current.children.push(child);}
   current=child;
  }
  const id=current.id+"/o:"+JSON.stringify([row.observer_id,row.exact_frame]);
  let leaf=current.children.find(c=>c.id===id);
  if(!leaf){leaf=makeNode(id,row.observer_id,"observer");leaf.exactFrame=row.exact_frame;current.children.push(leaf);}
  leaf.receiptIds.push(row.id);
 }
 assignLayout(root,0,20,58);
 const nodes:PathTrieNode[]=[],edges:[PathTrieNode,PathTrieNode][]=[];
 function collect(node:PathTrieNode){nodes.push(node);for(const child of node.children){edges.push([node,child]);collect(child);}}
 collect(root);
 return {nodes,edges,shown:shown.size,omitted,invalid,leafCount:root.leafCount,maxDepth:nodes.reduce((max,node)=>Math.max(max,node.depth),0)};
}
