import type {Test} from "./node";
import {isCompanionSnr} from "./protocol";

/** Called only after validatedLocalTrace: label local historical SNR, not live links. */
export function traceMapSegmentLabel(test:Test,index:number):string{
 const snr=test.reply?.snrs[index];
 const direction=index<test.route.length?"Hinweg":"Rückweg";
 return "Gespeicherte lokale Trace-Antwort "+test.at+
  " · Abschnitt "+index+" ("+direction+")"+
  (isCompanionSnr(snr)?" · gemeldeter Hop-SNR "+snr+" dB":" · kein gültiger Hop-SNR")+
  " · kein aktueller Online-Nachweis";
}
