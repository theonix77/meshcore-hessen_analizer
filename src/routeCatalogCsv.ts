import{csvField}from"./storage";
export type RouteCatalogRow={path:string[];hash_size?:number;packet_type?:number;route_type?:number;observations:number;observers:number;first_seen:string;last_seen:string;ambiguous:boolean;evidence:string};
export function routeCatalogCsv(routes:RouteCatalogRow[]){return [["path","hash_size","packet_type","route_type","observations","observers","first_seen","last_seen","ambiguous","evidence"],...routes.map(route=>[route.path.join(">"),route.hash_size??"",route.packet_type??"",route.route_type??"",route.observations,route.observers,route.first_seen,route.last_seen,route.ambiguous,route.evidence])].map(row=>row.map(value=>csvField(String(value))).join(";")).join("\r\n")}

export type RouteCatalogFilter={text:string;packet:string;route:string;hashSize:string};
export function filterRouteCatalog(routes:RouteCatalogRow[],filter:RouteCatalogFilter){return routes.filter(item=>(!filter.text||item.path.join(">").includes(filter.text.toLowerCase()))&&(!filter.packet||String(item.packet_type)===filter.packet)&&(!filter.route||String(item.route_type)===filter.route)&&(!filter.hashSize||String(item.hash_size)===filter.hashSize))}
