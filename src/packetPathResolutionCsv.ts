import{csvField}from"./storage";
export type PacketPathResolutionMatch={id:string;name?:string;prefix_evidence?:"full_prefix_match"|"short_prefix_possible"};
export type PacketPathResolution={hash:string;state:"unknown"|"unique"|"ambiguous"|"insufficient_prefix"|"limited"|"invalid";matches:PacketPathResolutionMatch[]};

export function packetPathResolutionCsv(rows:readonly PacketPathResolution[],limited:boolean):string{
 const header="hash;state;match_count;node_id;node_name;prefix_evidence;catalog_limited";
 const body:string[]=[];
 for(const row of rows){
  if(!row.matches.length)body.push([row.hash,row.state,0,"","","",limited].map(x=>csvField(String(x))).join(";"));
  else for(const match of row.matches)body.push([row.hash,row.state,row.matches.length,match.id,match.name??"",match.prefix_evidence??"unspecified",limited].map(x=>csvField(String(x))).join(";"));
 }
 return[header,...body].join("\r\n");
}
