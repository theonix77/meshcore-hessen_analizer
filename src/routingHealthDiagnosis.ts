import type {HealthCheck} from "./ObserverHealthChecks";
import type {Test} from "./node";
import {structurallyValidTrace} from "./traceComparison";

type TargetStatus="beobachtet"|"nicht beobachtet"|"nicht bestimmbar";
export type RoutingHealthDiagnosis={
 version:1;startsAt:string;endsAt:string;
 matchMode:"frame"|"content";
 targets:{total:number;observed:number;notObserved:number;undetermined:number};
 otherObserved:number;
 paths:{available:number;multiHash:number;bounded:boolean};
 trace:{state:"not-selected"|"confirmed"|"timeout"|"device-ack"|"unconfirmed";hops?:number;receiveSnr?:number};
 findings:string[];checks:string[];limitation:string;
};
function validCount(n:number):boolean{return Number.isSafeInteger(n)&&n>=0;}
function date(value:string):string{
 const parsed=Date.parse(value);
 return Number.isFinite(parsed)?new Date(parsed).toISOString():"Unbekannt";
}
/** The backend accepts a 32-bit trace tag and an explicit time window. Equal
 * tags are only candidates; imported tests or a timestamp outside the window
 * must never be treated as a matching local radio test. */
export function localRoutingTraceCandidates(check:HealthCheck,tests:readonly Test[]):Test[]{
 const tag=check.trace_tag;
 if(check.match_mode==="content"||typeof tag!=="number"||!Number.isInteger(tag)||tag<=0||tag>0xffffffff)return [];
 const from=Date.parse(check.starts_at),to=Date.parse(check.ends_at);
 if(!Number.isFinite(from)||!Number.isFinite(to)||from>to)return [];
 return tests.filter(t=>t.id===String(tag)&&t.provenance==="local"&&
  t.source==="Lokaler Companion"&&t.timeBasis==="browser-send"&&
  /^(?:0|[1-9][0-9]*)$/.test(t.id)&&Date.parse(t.at)>=from&&Date.parse(t.at)<=to);
}
export function diagnoseRoutingHealth(check:HealthCheck,tests:readonly Test[],selected?:Test):RoutingHealthDiagnosis{
 const candidates=localRoutingTraceCandidates(check,tests);
 // An explicit choice of the same in-memory candidate is required. The
 // report juxtaposes evidence; the tag alone cannot prove common origin.
 const trace=selected&&candidates.includes(selected)?selected:undefined;
 const expected=new Set(check.expected_observers.filter(id=>typeof id==="string"&&id.length>0));
 const rows=new Map<string,TargetStatus[]>();
 for(const o of check.observers){
  if(typeof o.observer_id!=="string"||!o.observer_id)continue;
  const status:TargetStatus=o.status==="beobachtet"&&validCount(o.receipts)&&o.receipts>0?"beobachtet":
   o.status==="nicht beobachtet"&&o.receipts===0?"nicht beobachtet":"nicht bestimmbar";
  rows.set(o.observer_id,[...(rows.get(o.observer_id)??[]),status]);
 }
 const statusFor=(id:string):TargetStatus=>{
  const values=rows.get(id);
  // Missing/contradictory status must not silently become failed coverage.
  return values?.length===1?values[0]:"nicht bestimmbar";
 };
 const targets={total:expected.size,observed:0,notObserved:0,undetermined:0};
 for(const id of expected){
  const status=statusFor(id);
  if(status==="beobachtet")targets.observed++;
  else if(status==="nicht beobachtet")targets.notObserved++;
  else targets.undetermined++;
 }
 const otherObserved=[...rows.keys()].filter(id=>!expected.has(id)&&statusFor(id)==="beobachtet").length;
 const pathLists=check.paths.filter(p=>Array.isArray(p.path)&&p.path.length<=63&&p.path.every(h=>typeof h==="string"&&/^(?:[0-9a-f]{2}){1,3}$/i.test(h))&&validCount(p.receipts)&&p.receipts>0);
 const paths={available:pathLists.length,multiHash:pathLists.filter(p=>p.path.length>1).length,bounded:true};
 const traceResult:RoutingHealthDiagnosis["trace"]=!trace?{state:"not-selected"}:
  structurallyValidTrace(trace)&&trace.reply?{state:"confirmed",hops:trace.route.length,receiveSnr:trace.reply.lastSnr}:
  trace.status==="Zeitüberschreitung"?{state:"timeout"}:
  trace.status==="An Gerät übergeben"?{state:"device-ack"}:{state:"unconfirmed"};
 const findings:string[]=[];
 if(!targets.total)findings.push("Keine Ziel-Observer definiert. Empfang außerhalb des eigenen Bereichs ist damit nicht auswertbar.");
 else{
  findings.push(targets.observed+" von "+targets.total+" ausgewählten Ziel-Observern mit zugeordnetem Empfang; "+targets.notObserved+" nicht beobachtet; "+targets.undetermined+" nicht bestimmbar.");
  if(targets.notObserved)findings.push("In den gespeicherten Testbelegen fehlt bei mindestens einem Ziel-Observer ein passender Empfang. Das ist keine Aussage darüber, ob ein Paket ausgesendet, weitergeleitet oder außerhalb des Beobachtungsbereichs empfangen wurde.");
  if(targets.undetermined)findings.push("Offene oder unvollständige Beobachtungsdaten dürfen nicht als ausgefallene Funkverbindung gewertet werden.");
 }
 if(otherObserved)findings.push(otherObserved+" weitere, nicht als Ziel ausgewählte Observer lieferten Empfangsbelege. Sie erhöhen die Zielgruppenquote nicht.");
 if(paths.multiHash)findings.push("Öffentliche Mehrhash-Pfadfolgen liegen vor. Hashfolgen und Zeitreihen beweisen keine physische Funkstrecke oder eindeutige Weiterleitung.");
 else findings.push("Im begrenzten Pfadausschnitt liegt keine Mehrhash-Pfadfolge vor; daraus kann kein defekter Hop abgeleitet werden.");
 if(check.match_mode==="content")findings.push("Die Zuordnung verwendet Inhaltskandidaten; dies ist keine eindeutige Paketidentität.");
 if(traceResult.state==="confirmed")findings.push("Der bewusst ausgewählte lokale Trace enthält eine technisch passende Antwort. Das belegt den lokalen Test, nicht automatisch die zugeordneten zentralen Beobachtungen oder eine andere Paketart.");
 else if(traceResult.state==="timeout")findings.push("Der bewusst ausgewählte lokale Trace endete ohne passende Antwort. Der betroffene Hop ist nicht bestimmbar.");
 else if(traceResult.state==="device-ack")findings.push("Nur die Übergabe an den eigenen Companion ist bestätigt, keine Funkantwort.");
 else if(traceResult.state==="unconfirmed")findings.push("Der ausgewählte lokale Test liefert keinen technisch bestätigten Antwortbeleg.");
 else findings.push("Kein ausdrücklich zugeordneter lokaler Trace-Beleg; die Diagnose nutzt ausschließlich die zentralen Empfangsmetadaten.");
 const checks=[
  "Ziel-Observer, tatsächliche Region, erlaubte Datenquelle, MQTT-/TLS-Empfang und betrachtetes Zeitfenster prüfen; die räumliche Abdeckung ist nicht aus der Zielliste ableitbar.",
  "Kompatible Frequenz, Bandbreite, Spreading Factor, Coding Rate sowie Scope-/Routing-Konfiguration separat und berechtigt prüfen. Keine Funkparameter fremder Repeater aus den Empfangszeilen erraten.",
  "Falls zulässig, einen neuen bewussten lokalen Einzeltrace mit korrekt geprüfter Route durchführen und getrennt mit passenden Beobachtungen vergleichen.",
  "Datenlücken, Aufbewahrung und Pfad-/Tag-Mehrdeutigkeiten prüfen; keine automatische Konfigurationsänderung oder Wiederholung."
 ];
 return {version:1,startsAt:date(check.starts_at),endsAt:date(check.ends_at),matchMode:check.match_mode==="content"?"content":"frame",
  targets,otherObserved,paths,trace:traceResult,findings,checks,
  limitation:"Keine bestätigte geografische Abdeckung, Funkzustellung, Repeater-Identität, Fehlerursache oder Kausalität zwischen lokalem Trace und zentralem Empfang. Bericht ist ein Aggregat ohne Observer-IDs, Tag, vollständige Kontaktschlüssel, Nachrichten oder Rohpakete."};
}
export function routingHealthDiagnosisText(report:RoutingHealthDiagnosis):string{
 return ["MeshCore Hessen – Routing- und Empfangsdiagnose","Zeitfenster (UTC): "+report.startsAt+" bis "+report.endsAt,
  "Zielgruppe: "+report.targets.observed+"/"+report.targets.total+" beobachtet, "+report.targets.notObserved+" nicht beobachtet, "+report.targets.undetermined+" nicht bestimmbar",
  "Lokaler Trace: "+report.trace.state,
  ...(report.trace.hops===undefined?[]:["Geplante Hopzahl: "+report.trace.hops]),
  ...(report.trace.receiveSnr===undefined?[]:["Empfangs-SNR am eigenen Node: "+report.trace.receiveSnr+" dB"]),
  "", "BELEGE",...report.findings.map(v=>"- "+v),"","NÄCHSTE PRÜFUNGEN",...report.checks.map(v=>"- "+v),"",report.limitation].join("\n");
}
