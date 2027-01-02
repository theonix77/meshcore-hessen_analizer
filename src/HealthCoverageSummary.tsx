import {observerHealthCoverage,type ObserverReceiptStatus} from "./observerHealthCoverage";

export function HealthCoverageSummary({expected,receipts}:{expected:string[];receipts:ObserverReceiptStatus[]}){
 const result=observerHealthCoverage(expected,receipts);
 if(result.total===0)return <p className="caption">Keine Zielgruppe festgelegt – keine Empfangsquote berechenbar.</p>;
 return <p className="caption">Ziel-Observer mit Paketempfang: {result.observed} von {result.total}
  {result.percent===null?" · Testfenster noch offen oder nicht bestimmbar":" · "+result.percent+" % der gewählten Zielgruppe"}
  {result.pending>0?" · "+result.pending+" noch unbestimmt":""}.
  Keine Aussage über Netzabdeckung, Funkzustellung oder andere Observer.
 </p>;
}
