import { expect,it } from "vitest";
import type { LocalEvent } from "./node";
import { defaultMonitorFilters,eventOrigin,filterMonitorEvents,monitorPacketTypeKey,nextMonitorRefreshDelay,validEventTime } from "./monitorFilters";
const now=Date.UTC(2026,9,20,12);
const make=(id:string,ago:number,type="Empfang",source="Lokaler Companion"):LocalEvent=>({
 id,at:new Date(now-ago).toISOString(),type,source,detail:"Funkpaket am eigenen Node beobachtet.",
 packet:{route:"Flood",hashes:["aa"],scopes:[],type:1,version:1,width:1,payloadBytes:0}
});
const data=[
 make("hour",20*60_000),
 make("day",5*3_600_000),
 make("week",4*86_400_000),
 make("import",30_000,"Import","Lokale Aufzeichnung (nicht live verifiziert)"),
 {...make("unknown",100_000),at:"invalid"},
 {...make("future",-3_600_000),at:new Date(now+3_600_000).toISOString()},
];
it("kombiniert Zeit, Herkunft, Typ und Kennung ohne Originaldaten zu verändern",()=>{
 const before=JSON.stringify(data);
 const seen=filterMonitorEvents(data,{...defaultMonitorFilters,period:"hour",origin:"local",type:"Empfang",query:"aa"},now);
 expect(seen.map(x=>x.id)).toEqual(["hour"]);
 expect(JSON.stringify(data)).toBe(before);
});
it("bietet echte Zeitfenster inklusive der 7-Tage-Grenze",()=>{
 expect(filterMonitorEvents(data,{...defaultMonitorFilters,period:"day"},now).map(x=>x.id)).toEqual(["import","hour","day"]);
 expect(filterMonitorEvents(data,{...defaultMonitorFilters,period:"week"},now).map(x=>x.id)).toEqual(["import","hour","day","week"]);
});
it("ignoriert ungültige und zukünftige Zeiten für die Zeitfenster, nicht als jetzt",()=>{
 expect(validEventTime("kaputt",now)).toBeNull();
 expect(validEventTime(new Date(now+5000).toISOString(),now)).toBeNull();
 expect(filterMonitorEvents(data,{...defaultMonitorFilters,period:"all"},now).slice(-2).map(x=>x.id).sort()).toEqual(["future","unknown"]);
});
it("benutzerdefinierten Zeitraum und aufsteigende Reihenfolge begrenzen",()=>{
 const from=new Date(now-6*3_600_000).toISOString();
 const result=filterMonitorEvents(data,{...defaultMonitorFilters,period:"custom",from,to:new Date(now-40_000).toISOString(),order:"oldest"},now);
 expect(result.map(x=>x.id)).toEqual(["day","hour"]);
});
it("klassifiziert nur belegbare Quellen als live bzw. importiert",()=>{
 expect(eventOrigin(make("x",0,"Import","Lokaler Companion"))).toBe("imported");
 expect(eventOrigin(make("x",0,"Advert","ab".repeat(32)))).toBe("local");
 expect(eventOrigin(make("x",0,"Empfang","fremder Datenstrom"))).toBe("unknown");
});
it("durchsucht nur erlaubte Metadaten, nicht nicht angezeigte Payloads",()=>{
 expect(filterMonitorEvents(data,{...defaultMonitorFilters,query:"aa"},now)).toHaveLength(data.length);
 expect(filterMonitorEvents(data,{...defaultMonitorFilters,query:"keine-erfundene-kennung"},now)).toHaveLength(0);
});

it("RX-02: filtert Pakettypen getrennt nach Payload-Version, ohne Ereignistypen zu verwechseln",()=>{
 const receive=(id:string,type:number,version:number):LocalEvent=>({
  ...make(id,1000),packet:{...make(id,1000).packet!,type,version,hashes:["aabb"],scopes:[],width:2}
 });
 const input=[receive("trace-v1",9,1),receive("trace-v2",9,2),
   receive("text-v1",2,1),{...make("no-header",1000),packet:undefined}];
 expect(filterMonitorEvents(input,{...defaultMonitorFilters,packetType:"1:9"},now).map(e=>e.id))
   .toEqual(["trace-v1"]);
 expect(filterMonitorEvents(input,{...defaultMonitorFilters,packetType:"2:9"},now).map(e=>e.id))
   .toEqual(["trace-v2"]);
 expect(filterMonitorEvents(input,{...defaultMonitorFilters,packetType:"all"},now)).toHaveLength(4);
 expect(filterMonitorEvents(input,{...defaultMonitorFilters,type:"Trace",packetType:"1:9"},now))
   .toHaveLength(0);
});
it("RX-02: ungültige und fehlende Paketheader werden nicht als bestätigte Pakettypen angeboten",()=>{
 const normal={...make("valid",0),packet:{...make("valid",0).packet!,hashes:["aabb"],scopes:[],width:2}};
 expect(monitorPacketTypeKey(normal)).toBe("1:1");
 expect(monitorPacketTypeKey({...normal,packet:undefined})).toBeNull();
 expect(monitorPacketTypeKey({...normal,packet:{...normal.packet!,type:16}})).toBeNull();
 expect(monitorPacketTypeKey({...normal,packet:{...normal.packet!,version:0}})).toBeNull();
 expect(monitorPacketTypeKey({...normal,packet:{...normal.packet!,type:NaN}})).toBeNull();
 expect(monitorPacketTypeKey({...normal,packet:{...normal.packet!,route:"not-a-route"}})).toBeNull();
 expect(monitorPacketTypeKey({...normal,packet:{...normal.packet!,hashes:["aabbcc"]}})).toBeNull();
});

it("RX-02: Suche übernimmt ausschließlich validierte Hash- und Scope-Felder",()=>{
 const good=make("good",0);
 const invalid={...good,id:"invalid",packet:{...good.packet!,hashes:["deadbeef"],scopes:[19]}};
 expect(filterMonitorEvents([good,invalid],{...defaultMonitorFilters,query:"deadbeef"},now)).toHaveLength(0);
 expect(filterMonitorEvents([good,invalid],{...defaultMonitorFilters,query:"19"},now)).toHaveLength(0);
 expect(filterMonitorEvents([good,invalid],{...defaultMonitorFilters,query:"aa"},now).map(e=>e.id))
   .toEqual(["good"]);
});

it("RX-02: relative Paketmonitor-Zeitfenster aktualisieren sich auch ohne neuen Empfang",()=>{
 const justBefore=make("boundary",3_600_000-1000);
 const current=[justBefore];
 expect(filterMonitorEvents(current,{...defaultMonitorFilters,period:"hour"},now)).toHaveLength(1);
 expect(nextMonitorRefreshDelay(current,"hour",now)).toBe(1001);
 expect(filterMonitorEvents(current,{...defaultMonitorFilters,period:"hour"},now+1001)).toHaveLength(0);
 expect(nextMonitorRefreshDelay(current,"hour",now+1001)).toBe(60_000);
 expect(nextMonitorRefreshDelay(current,"all",now)).toBeNull();
 expect(nextMonitorRefreshDelay(current,"custom",now)).toBeNull();
});
it("RX-02: auch 24-Stunden-/7-Tage-Grenzen und zukünftige Empfangszeiten planen",()=>{
 const day=make("day-boundary",86_400_000-300);
 const week=make("week-boundary",604_800_000-700);
 expect(nextMonitorRefreshDelay([day],"day",now)).toBe(301);
 expect(nextMonitorRefreshDelay([week],"week",now)).toBe(701);
 const future={...day,at:new Date(now+250).toISOString()};
 expect(filterMonitorEvents([future],{...defaultMonitorFilters,period:"day"},now)).toHaveLength(0);
 expect(nextMonitorRefreshDelay([future],"day",now)).toBe(250);
 expect(filterMonitorEvents([future],{...defaultMonitorFilters,period:"day"},now+250)).toHaveLength(1);
 expect(nextMonitorRefreshDelay([{...day,at:"ungültig"}],"day",now)).toBe(60_000);
});

it("0x1B: sucht Kanal-Datagrammtypen auch bei importierten Metadaten",()=>{
 const datagram:LocalEvent={
  ...make("received-datagram",0,"Import","Lokale Aufzeichnung (nicht live verifiziert)"),
  packet:undefined,datagram:{
   channelIndex:3,dataType:0x1234,payloadBytes:10,route:"direct",
  },detail:"Importierter Metadatensatz",
 };
 expect(filterMonitorEvents([datagram],{...defaultMonitorFilters,query:"0x1234"},now)).toHaveLength(1);
 expect(filterMonitorEvents([datagram],{...defaultMonitorFilters,query:"fake_private_payload"},now)).toHaveLength(0);
 expect(filterMonitorEvents([datagram],{...defaultMonitorFilters,type:"Kanal-Datagramm"},now)).toHaveLength(0);
});
