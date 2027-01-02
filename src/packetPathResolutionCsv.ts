import{csvField}from"./storage";
export type PacketPathLocation={receipt_id:string;received_at:string;latitude:number;longitude:number;role?:number;prefix:string};
export type PacketPathResolutionMatch={id:string;name?:string;prefix_evidence?:"full_prefix_match"|"short_prefix_possible";location?:PacketPathLocation};
export type PacketPathResolution={hash:string;state:"unknown"|"unique"|"ambiguous"|"insufficient_prefix"|"limited"|"invalid";matches:PacketPathResolutionMatch[]};

export function packetPathResolutionCsv(rows:readonly PacketPathResolution[],limited:boolean):string{
 const header="hash;state;match_count;node_id;node_name;prefix_evidence;catalog_limited;location_receipt_id;location_received_at;latitude;longitude;location_prefix";
 const body:string[]=[];
 for(const row of rows){
  if(!row.matches.length)body.push([row.hash,row.state,0,"","","",limited,"","","","",""].map(x=>csvField(String(x))).join(";"));
  else for(const match of row.matches){const location=!limited&&row.state==="unique"&&row.matches.length===1&&match.prefix_evidence==="full_prefix_match"?match.location:undefined;body.push([row.hash,row.state,row.matches.length,match.id,match.name??"",match.prefix_evidence??"unspecified",limited,location?.receipt_id??"",location?.received_at??"",location?.latitude??"",location?.longitude??"",location?.prefix??""].map(x=>csvField(String(x))).join(";"));}
 }
 return[header,...body].join("\r\n");
}
