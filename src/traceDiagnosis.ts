import type {Test} from "./node";
import {structurallyValidTrace} from "./traceComparison";
import {traceEvidence} from "./provenance";

/** Never attribute radio failure to a particular repeater without independent evidence. */
export function diagnoseLocalTrace(test:Test):{headline:string;notes:string[]}{
 const confirmed=structurallyValidTrace(test)&&traceEvidence(test)==="confirmed";
 if(confirmed)return {
  headline:"Trace-Antwort lokal bestätigt",
  notes:["Die gemeldeten Hop-Werte gehören zu dieser Antwort und dem angegebenen Testpfad.",
    "Die Messung belegt keine dauerhafte Erreichbarkeit und keine vollständige Netzabdeckung."]
 };
 if(test.status==="An Gerät übergeben")return {
  headline:"Nur Übergabe an das eigene Gerät bestätigt",
  notes:["Das Geräte-ACK belegt weder eine Aussendung über Funk noch eine Antwort vom Ziel.",
    "Auf Trace-Antwort warten oder später bewusst einen neuen Einzeltest starten."]
 };
 if(test.status==="Zeitüberschreitung")return {
  headline:"Keine passende Trace-Antwort innerhalb des Zeitfensters",
  notes:["Aus einem Timeout lässt sich nicht bestimmen, welcher Repeater betroffen ist.",
    "Mögliche Ursachen sind unzureichende Funkabdeckung, Auslastung, Routing oder fehlender Rückweg; keine davon ist nachgewiesen."]
 };
 if(test.status==="Protokollfehler")return {
  headline:"Trace-Antwort nicht zuverlässig zuordenbar",
  notes:["Hashkollision, unzulässiger Antwortpfad oder abweichendes Protokollformat können die Auswertung verhindern.",
    "Kein Hop-SNR-Wert darf aus dieser Antwort als bestätigt übernommen werden."]
 };
 if(test.status==="Abgebrochen")return {
  headline:"Test abgebrochen",
  notes:["Der Abbruch enthält keinen Nachweis einer erfolgreichen oder fehlgeschlagenen Funkverbindung."]
 };
 if(test.status==="Antwort empfangen")return {
  headline:"Gespeicherte Antwort ist nicht unabhängig bestätigt",
  notes:["Die Struktur oder Herkunft genügt nicht für einen lokal bestätigten Hop-Test.",
    "Unbestätigte oder importierte Antworten nicht als aktuelle Funkmessung ausgeben."]
 };
 return {headline:"Keine bestätigte Funkantwort",notes:[
  "Gerätezustand, gewählte Route und Kompatibilität der Trace-Hashbreite prüfen.",
  "Keine Aussage über einen einzelnen defekten Repeater ohne unabhängigen Nachweis."]};
}
