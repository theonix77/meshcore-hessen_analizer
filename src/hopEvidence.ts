import type { Station } from "./protocol";
import type { Test } from "./node";
import { traceEvidence } from "./provenance";
import { isCompanionSnr } from "./protocol";
import { planTrace } from "./routeValidation";

export type HopStatus = "geplant" | "mehrdeutig" | "historisch-bestaetigt";
export interface HopEvidence {
  hop: number;
  from: string;
  to: string;
  status: HopStatus;
  description: string;
  evidenceAt?: string;
}

/**
 * Shared historical evidence check for hop view, station details and map.
 * A saved success status or isolated hash is not proof of a correlated route.
 */
export function validatedLocalTrace(t:Test,stations:Station[]):boolean{
 if(traceEvidence(t)!=="confirmed"||!t.reply||t.reply.auth!==0||
    !/^\d+$/.test(t.id)||Number(t.id)!==t.reply.tag||
    !Array.isArray(t.route)||t.route.length===0||t.route.length>16)return false;
 const width=t.hashWidth??1;
 if(![1,2,4].includes(width)||t.reply.flags!==Math.log2(width)||
    !Array.isArray(t.reply.hashes)||!Array.isArray(t.reply.snrs)||
    !isCompanionSnr(t.reply.lastSnr)||t.reply.snrs.some(n=>!isCompanionSnr(n)))return false;
 // Historical evidence must satisfy the SAME contact uniqueness, repeater
 // type, route order and hash-collision constraints as an active trace.
 // Firmware capability is not reconstructed from old history records.
 const plan=planTrace(stations,t.route,width,true);
 if(!plan.valid)return false;
 const expected=plan.path;
 if(t.reply.hashes.length!==expected.length||t.reply.snrs.length!==expected.length||
    expected.some((hash,i)=>hash.length!==width*2||
      typeof t.reply!.hashes[i]!=="string"||hash!==t.reply!.hashes[i].toLowerCase()))return false;
 return true;
}
function matchConfirmedTrace(route:string[],tests:Test[],stations:Station[],width:number):Test|undefined{
 return tests.find(t=>(t.hashWidth??1)===width&&t.route.length===route.length&&
  t.route.every((key,i)=>key===route[i])&&validatedLocalTrace(t,stations));
}

/**
 * Route hops are never inferred from generic RX packets or imported traces.
 * A verified matching local trace is only a historical measurement of
 * the chosen route, not a statement about present repeater availability.
 */
export function hopEvidence(route: string[], stations: Station[], tests: Test[], width: number): HopEvidence[] {
  if (route.length === 0) return [];
  const matching = matchConfirmedTrace(route,tests,stations,width);
  return route.map((key,i) => {
    const station = stations.find(s => s.key === key && s.type === 2);
    const name = station?.name || key.slice(0,8);
    const hash = key.slice(0,width*2).toLowerCase();
    const collisions = ![1,2,4].includes(width) ||
      stations.filter(s=>s.key.toLowerCase().startsWith(hash)).length !== 1 || !station;
    if (collisions) return {
      hop:i+1, from:i===0?"Eigener Node":stations.find(s=>s.key===route[i-1])?.name||route[i-1].slice(0,8),
      to:name,status:"mehrdeutig" as const,
      description:"Hash oder Kontakt nicht eindeutig. Dieser Abschnitt ist nicht als Station nachgewiesen."
    };
    return {
      hop:i+1,from:i===0?"Eigener Node":stations.find(s=>s.key===route[i-1])?.name||route[i-1].slice(0,8),
      to:name,status:matching?"historisch-bestaetigt" as const:"geplant" as const,
      description:matching
        ?"Passende lokal empfangene Trace-Antwort dieser gesamten Route; kein aktueller Online-Beleg."
        :"Nur ausgewählte Reihenfolge. Bisher keine passende bestätigte Trace-Antwort dieser Route.",
      ...(matching?{evidenceAt:matching.replyAt??matching.at}:{})
    };
  });
}
