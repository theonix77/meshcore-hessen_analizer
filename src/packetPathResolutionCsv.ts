import{csvField}from"./storage";
export type PacketPathResolutionMatch={id:string;name?:string};
export type PacketPathResolution={hash:string;state:"unknown"|"unique"|"ambiguous"|"limited"|"invalid";matches:PacketPathResolutionMatch[]};

export function packetPathResolutionCsv(rows:readonly PacketPathResolution[],limited:boolean):string{
 const header="hash;state;match_count;node_id;node_name;catalog_limited";
 const body:string[]=[];
 for(const row of rows){
  if(!row.matches.length)body.push([row.hash,row.state,0,"","",limited].map(x=>csvField(String(x))).join(";"));
  else for(const match of row.matches)body.push([row.hash,row.state,row.matches.length,match.id,match.name??"",limited].map(x=>csvField(String(x))).join(";"));
 }
 return[header,...body].join("\r\n");
}
