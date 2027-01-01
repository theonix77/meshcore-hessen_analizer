export type ObserverMapNode={
 id:string;name?:string;prefix?:string;role:number;last_seen:string;observations:number;
 latitude?:number;longitude?:number;average_rssi?:number;average_snr?:number;
};
export type LocatedObserverNode=ObserverMapNode&{latitude:number;longitude:number};
export const observerMapRoles=[
 {id:"2",label:"Repeater",color:"#269c38"},{id:"1",label:"Chat",color:"#3478d5"},
 {id:"3",label:"Raum",color:"#9758c7"},{id:"4",label:"Sensor",color:"#c17a16"},
 {id:"unknown",label:"Ohne bekannte Rolle",color:"#77828b"},
] as const;
export function observerMapRole(node:ObserverMapNode){return observerMapRoles.find(r=>r.id===String(node.role))??observerMapRoles[4]}
export function hasObserverMapLocation(node:ObserverMapNode):node is LocatedObserverNode{
 return typeof node.latitude==="number"&&Number.isFinite(node.latitude)&&Math.abs(node.latitude)<=90&&typeof node.longitude==="number"&&Number.isFinite(node.longitude)&&Math.abs(node.longitude)<=180;
}
export function observerMapPrefixWidth(node:ObserverMapNode):string{
 return typeof node.prefix==="string"&&/^(?:[a-f0-9]{2}){1,3}$/i.test(node.prefix)?String(node.prefix.length/2):"unknown";
}
export function filterObserverMapNodes(nodes:ObserverMapNode[],role:string,width:string,hash:string){
 return nodes.filter(hasObserverMapLocation).filter(n=>(!role||observerMapRole(n).id===role)&&(!width||observerMapPrefixWidth(n)===width)&&(!hash||(observerMapPrefixWidth(n)!=="unknown"&&n.prefix!.toLowerCase().startsWith(hash.toLowerCase()))));
}
// Geographic positions remain original signed coordinates. Screen-space bins group symbols only.
export function groupObserverMapNodes(nodes:LocatedObserverNode[],project:(n:LocatedObserverNode)=>{x:number;y:number},cell=48){
 const groups=new Map<string,LocatedObserverNode[]>();
 for(const n of [...nodes].sort((a,b)=>a.id.localeCompare(b.id))){
  const p=project(n),key=String(Math.floor(p.x/cell))+":"+String(Math.floor(p.y/cell));
  const group=groups.get(key);if(group)group.push(n);else groups.set(key,[n]);
 }
 return [...groups.values()];
}
