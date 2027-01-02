import {csvField} from "./storage";

/** Only metadata persisted by the opt-in test; never channel keys, decrypted
 * texts, message bodies, raw frames or secret-derived channel fingerprints. */
export type MHCReportObserver={
 observer_id:string;receipts:number;status:string;first_seen?:string;
 last_seen?:string;average_rssi?:number;average_snr?:number;
};
export type MHCReportPath={path:string[];receipts:number;observers:number};
export type MHCScopeEvidence={observer_id:string;receipts:number;state:"candidate"|"ambiguous"|"unknown"|"unscoped"|"disabled"|"unavailable"|"not_present";names:string[]};
export const mhcScopeLabels:Record<MHCScopeEvidence["state"],string>={candidate:"Namenskandidat",ambiguous:"Mehrdeutige Namenskandidaten",unknown:"Kein Kandidat im freigegebenen Katalog",unscoped:"Ohne Scope-Code",disabled:"Namensabgleich nicht aktiviert",unavailable:"Nicht auswertbar",not_present:"Historisch nicht erfasst"};
export type MHCExportReport={
 id:string;label:string;starts_at:string;ends_at:string;status:string;
 receipts:number;expected_observers:string[];observers:MHCReportObserver[];
 paths:MHCReportPath[];paths_truncated?:boolean;
 scopes?:MHCScopeEvidence[];scopes_truncated?:boolean;
};

export function mhcReportCSV(report:MHCExportReport):string{
 const fields=(columns:(string|number)[])=>columns.map(v=>csvField(String(v))).join(";");
 const rows=[
  fields(["session_id","label","starts_at","ends_at","session_status","observer",
   "target_status","receipts","first_seen","last_seen","avg_rssi","avg_snr"]),
  ...report.observers.map(item=>fields([
   report.id,report.label,report.starts_at,report.ends_at,report.status,
   item.observer_id,item.status,item.receipts,item.first_seen??"",item.last_seen??"",
   item.average_rssi??"",item.average_snr??"",
  ])),
  "",
  fields(["public_hash_path","packet_receipts","observer_count","evidence"]),
  ...(report.paths_truncated?[fields(["Hinweis","Öffentliche Pfadliste serverseitig auf 50 Gruppen begrenzt","Keine Vollständigkeitsbehauptung"])]:[]),
  ...(report.paths??[]).map(item=>fields([
   item.path.join(" → "),item.receipts,item.observers,
   "Observer-Hopfingerprints; kein gesicherter Funkweg oder Zustellnachweis",
  ])),
 ];
 if(report.scopes){
  rows.push("",fields(["observer","scope_state","candidate_names","receipts","evidence"]),
   ...(report.scopes_truncated?[fields(["Hinweis","Scope-Gruppen serverseitig auf 50 begrenzt","","","Keine Vollständigkeitsbehauptung"])]:[]),
   ...report.scopes.map(item=>fields([item.observer_id,item.state,item.names.join(", "),item.receipts,"Paketabhängiger 16-Bit-Abgleich; kein Identitäts- oder Weiterleitungsnachweis"])));
 }else rows.push("",fields(["Scope-Belege","Nicht im Bericht enthalten"]));
 return rows.join("\r\n");
}
