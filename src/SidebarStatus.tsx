import type {NodeClient} from "./node";

/** Display only already-read data from the currently connected device.
 * The sidebar neither issues requests nor extrapolates device counters. */
export function SidebarStatus({node}:{node:NodeClient}){
 const core=node.connected?node.deviceStats.find(row=>row.stats.type===0):undefined;
 const radio=node.connected?node.deviceStats.find(row=>row.stats.type===1):undefined;
 const format=(at:string)=>new Date(at).toLocaleTimeString("de-DE");
 return <section className="sidebar-foot" aria-label="Companion-Kurzstatus">
  <span className="sidebar-label">Datenquelle</span>
  <span className="sidebar-value"><span className={"dot"+(node.connected?" is-connected":"")} aria-hidden="true"/>{node.connected?"Lokaler Companion":node.busy?"Verbindungsaufbau":"Keine aktive Verbindung"}</span>
  {node.connected&&<dl className="sidebar-readings">
   <div><dt>Transport</dt><dd>{node.connectionKind==="serial"?"USB":node.connectionKind==="ble"?"Bluetooth":"Unbekannt"}</dd></div>
   {node.info&&node.info.frequency>0&&<div><dt>Frequenz</dt><dd>{node.info.frequency.toLocaleString("de-DE",{maximumFractionDigits:4})} MHz</dd></div>}
   {core?.stats.type===0&&<div><dt>Gerätelaufzeit</dt><dd>{core.stats.data.uptimeSecs.toLocaleString("de-DE")} s <small>Stand {format(core.at)}</small></dd></div>}
   {radio?.stats.type===1&&<>
    <div><dt>Letzter RSSI</dt><dd>{radio.stats.data.lastRssi} dBm</dd></div>
    <div><dt>Letzter SNR</dt><dd>{radio.stats.data.lastSnr} dB</dd></div>
    <div><dt>Funkwerte</dt><dd>Stand {format(radio.at)}</dd></div>
   </>}
   {(!core||!radio)&&<div><dt>Statistik</dt><dd><a href="#Mein%20Node">Manuell lesen</a></dd></div>}
  </dl>}
 </section>;
}
