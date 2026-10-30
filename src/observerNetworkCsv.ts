import{csvField}from"./storage";

export type ObserverNetworkCsvNode={id:string;prefix:string;role:number;observations:number;observers:number;last_seen:string;average_rssi?:number;average_snr?:number;name?:string;latitude?:number;longitude?:number;clock_drift_seconds?:number;clock_checked_at?:string};
const roles:Record<number,string>={0:"Ohne Rolle",1:"Chat",2:"Repeater",3:"Raum",4:"Sensor"};
export function networkCsv(nodes:ObserverNetworkCsvNode[]){return [["node","name","prefix","role","observations","observers","last_seen","latitude","longitude","avg_rssi","avg_snr","advert_clock_drift_seconds","clock_checked_at"],...nodes.map(n=>[n.id,n.name??"",n.prefix,roles[n.role]??n.role,n.observations,n.observers,n.last_seen,n.latitude??"",n.longitude??"",n.average_rssi??"",n.average_snr??"",n.clock_drift_seconds??"",n.clock_checked_at??""])].map(row=>row.map(value=>csvField(String(value))).join(";")).join("\r\n")}
