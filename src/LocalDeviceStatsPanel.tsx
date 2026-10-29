import {useState} from "react";
import type {NodeClient} from "./node";
import type {StatsType} from "./localDeviceStats";

const types:{type:StatsType;label:string}[]=[
 {type:0,label:"Gerät"},{type:1,label:"Funk"},{type:2,label:"Pakete"},
];
export function LocalDeviceStatsPanel({node,demo}:{node:NodeClient;demo:boolean}){
 const[status,setStatus]=useState("");
 async function read(type:StatsType){
  setStatus("");
  try{await node.readDeviceStats(type);
   setStatus("Vom verbundenen Companion gelesen; es wurden keine Daten hochgeladen.");
  }catch(e){setStatus(e instanceof Error?e.message:"Statistik nicht verfügbar.")}
 }
 return <article className="panel" aria-label="Lokale Companion-Statistiken">
  <h2>Geräte- und Funkstatistik</h2>
  <p className="caption">Nur auf Klick gelesene Gerätezähler. Kein Funkversand, keine Telemetrieanfrage an fremde Nodes und keine Speicherung auf dem Server. Messwerte beschreiben ausschließlich den verbundenen Companion.</p>
  <div className="actions">
   {types.map(x=><button key={x.type} type="button" disabled={demo||!node.connected||node.busy}
    onClick={()=>void read(x.type)}>{x.label}-Statistik lesen</button>)}
  </div>
  {node.deviceStats.map(({at,stats})=><div key={stats.type} className="table-wrap">
    <h3>{types.find(x=>x.type===stats.type)?.label} – {new Date(at).toLocaleString("de-DE")}</h3>
    {stats.type===0&&<dl>
     <dt>Batterie (mV)</dt><dd>{stats.data.batteryMilliVolts}</dd>
     <dt>Laufzeit (s)</dt><dd>{stats.data.uptimeSecs}</dd>
     <dt>Gerätefehlerzähler</dt><dd>{stats.data.errors}</dd>
     <dt>Warteschlangenlänge</dt><dd>{stats.data.queueLen}</dd>
    </dl>}
    {stats.type===1&&<dl>
     <dt>Gemeldeter Rauschpegel</dt><dd>{stats.data.noiseFloor} dBm</dd>
     <dt>Letzter RSSI</dt><dd>{stats.data.lastRssi} dBm</dd>
     <dt>Letzter SNR</dt><dd>{stats.data.lastSnr} dB</dd>
     <dt>TX-Airtime-Zähler (s)</dt><dd>{stats.data.txAirSecs}</dd>
     <dt>RX-Airtime-Zähler (s)</dt><dd>{stats.data.rxAirSecs}</dd>
    </dl>}
    {stats.type===2&&<dl>
     <dt>Pakete empfangen</dt><dd>{stats.data.recv}</dd>
     <dt>Pakete gesendet</dt><dd>{stats.data.sent}</dd>
     <dt>Flood gesendet</dt><dd>{stats.data.nSentFlood}</dd>
     <dt>Direct gesendet</dt><dd>{stats.data.nSentDirect}</dd>
     <dt>Flood empfangen</dt><dd>{stats.data.nRecvFlood}</dd>
     <dt>Direct empfangen</dt><dd>{stats.data.nRecvDirect}</dd>
     <dt>Fehler beim Empfang</dt><dd>{stats.data.nRecvErrors??"Nicht geliefert"}</dd>
    </dl>}
   </div>)}
  {status&&<p role="status">{status}</p>}
 </article>;
}
