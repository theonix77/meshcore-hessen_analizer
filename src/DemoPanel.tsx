/** UI-only examples. Never written to NodeClient, storage, monitor or map. */
export function DemoPanel({page}:{page:string}){
 const descriptions:Record<string,string>={
  Dashboard:"Die folgenden Werte erklären die Ansicht ohne lokalen Funkempfang.",
  "Mein Node":"Beispiel eines Companion-Status. Es ist kein Gerät verbunden.",
  "Hop-Test":"Fiktive Hop-Reihenfolge. Es wird kein Funkpaket gesendet.",
  Paketmonitor:"Künstliche Paketmetadaten. Es wurde nichts empfangen.",
  Testhistorie:"Beispiel einer gespeicherten Messung, kein tatsächlicher Trace."
 };
 return <section className="panel" aria-label="Ausdrückliche Demodaten">
  <h2>DEMO – keine echten Messwerte</h2>
  <p>{descriptions[page]??"Ausschließlich künstliche Beispieldaten."}</p>
  <div className="table-wrap"><table><thead>
   <tr><th>Herkunft</th><th>Fiktive Route</th><th>SNR</th><th>Aussage</th></tr></thead>
   <tbody><tr><td>DEMO</td><td>Beispiel-Repeater A → B</td>
    <td>-8 dB (DEMO)</td><td>Kein bestätigter Funkweg</td></tr>
    <tr><td>DEMO</td><td>Beispiel-Repeater B → C</td>
    <td>kein Messwert</td><td>Keine Antwort ist kein 0-dB-Wert</td></tr></tbody>
  </table></div>
  <p className="caption">Die Beispiele gelangen niemals in die echte Node-Verbindung, Empfangshistorie, Karte oder Exporte. Beim Verlassen verschwinden sie sofort.</p>
 </section>;
}
