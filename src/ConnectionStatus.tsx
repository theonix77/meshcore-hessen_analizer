import type {NodeClient} from "./node";

function format(at?:string){return at?new Date(at).toLocaleString("de-DE"):"Noch kein Datenempfang";}
export function ConnectionStatus({node}:{node:NodeClient}){
 const mode=node.connectionKind==="serial"?"USB / Serial":node.connectionKind==="ble"?"Bluetooth":"Kein Verbindungstyp";
 const status=node.connected?"Verbunden":node.busy?"Verbindungsaufbau / Anfrage":"Nicht verbunden";
 const last=node.lastReceivedAt;
 const hasOldData=node.events.some(e=>e.provenance==="imported"||
  (e.connectionId!==undefined&&e.connectionId!==node.currentConnectionId));
 return <section className="panel connection-status" aria-label="Lokaler Verbindungsstatus">
  <h2>Lokale Datenquelle und Verbindungsstatus</h2>
  <dl>
   <div><dt>Verbindung</dt><dd className={node.connected?"status-ok":node.busy?"status-pending":""}>{status}</dd></div>
   <div><dt>Übertragung</dt><dd>{mode}</dd></div>
   <div><dt>Letztes empfangenes Gerätepaket</dt><dd>{format(last)}{!node.connected&&last?" (frühere Verbindung – nicht live)":""}</dd></div>
   <div><dt>Zuletzt verbunden</dt><dd>{node.lastConnectedAt?format(node.lastConnectedAt):"Noch nicht"}</dd></div>
   <div><dt>Letzte Trennung</dt><dd>{node.lastDisconnectAt?format(node.lastDisconnectAt):"Keine"}</dd></div>
  </dl>
  {node.connectionError&&<p role="alert" className="error">{node.connectionError}</p>}
  {!node.connected&&<p className="caption">Keine aktive Live-Datenquelle. Gespeicherte Tests und frühere Ereignisse bleiben erhalten, sind jedoch nicht aktuell.</p>}
  {hasOldData&&<p className="caption">Enthält Daten früherer Verbindungen oder Importe. Diese werden nicht als Empfang aus der aktuellen Verbindung ausgegeben.</p>}
 </section>;
}
