import {adminApi} from "./adminApi";
import {parseObserverLocations} from "./observerGeoTargets";
import {parseRfSamples} from "./observerRfFleet";
import {parseScopeDeclarations} from "./observerScopeAudit";

export type EvidenceKind="geo"|"rf"|"scope";
export type EvidenceCatalog={kind:EvidenceKind;revision:string;expires_at?:string;rows:unknown[]};
export const evidenceLabels:Record<EvidenceKind,string>={scope:"Scope-Deklarationen",rf:"RF-/TX-Messwerte",geo:"Observer-Standorte"};
export function parseEvidenceRows(kind:EvidenceKind,text:string):unknown[]{
 return kind==="geo"?parseObserverLocations(text):kind==="rf"?parseRfSamples(text):parseScopeDeclarations(text);
}
export function validateEvidenceCatalog(kind:EvidenceKind,value:unknown):EvidenceCatalog{
 if(!value||typeof value!=="object")throw Error("Ungültige Katalogantwort.");
 const x=value as Record<string,unknown>;
 if(x.kind!==kind||typeof x.revision!=="string"||(x.revision!==""&&!/^[0-9a-f]{32}$/.test(x.revision))||!Array.isArray(x.rows)||
  (x.expires_at!==undefined&&(typeof x.expires_at!=="string"||!Number.isFinite(Date.parse(x.expires_at))||!x.revision))||
  (x.rows.length>0&&(!x.revision||typeof x.expires_at!=="string"||Date.parse(x.expires_at)<=Date.now())))
  throw Error("Ungültige oder abgelaufene Katalogantwort.");
 const rows=x.rows.length?parseEvidenceRows(kind,JSON.stringify(x.rows)):[];
 return {kind,revision:x.revision,rows,...(typeof x.expires_at==="string"?{expires_at:x.expires_at}:{})};
}
export function loadEvidenceCatalog(kind:EvidenceKind,signal?:AbortSignal):Promise<EvidenceCatalog>{
 return adminApi<unknown>("observer/evidence-catalog?kind="+kind,{signal}).then(v=>validateEvidenceCatalog(kind,v));
}
