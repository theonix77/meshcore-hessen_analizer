import{describe,expect,it}from"vitest";import{filterRouteCatalog,routeCatalogCsv}from"./routeCatalogCsv";
describe("Routenkatalog-Export",()=>{it("exportiert Evidenz und neutralisiert Formeln",()=>{const csv=routeCatalogCsv([{path:["aa","bb"],hash_size:1,packet_type:9,route_type:1,observations:2,observers:2,first_seen:"2026-10-31T00:00:00Z",last_seen:"2026-10-31T00:00:01Z",ambiguous:true,evidence:"=cmd"}]);expect(csv).toContain("aa>bb");expect(csv).toContain("'=cmd");expect(csv).not.toContain(";=cmd")});
 it("kombiniert Pfad-, Paket-, Routen- und Hashbreitenfilter",()=>{const rows=[{path:["aa","bb"],hash_size:1,packet_type:9,route_type:1,observations:2,observers:2,first_seen:"a",last_seen:"b",ambiguous:false,evidence:"e"},{path:["cc"],hash_size:2,packet_type:4,route_type:2,observations:1,observers:1,first_seen:"a",last_seen:"b",ambiguous:false,evidence:"e"}];expect(filterRouteCatalog(rows,{text:"aa",packet:"9",route:"1",hashSize:"1"})).toHaveLength(1);expect(filterRouteCatalog(rows,{text:"aa",packet:"4",route:"",hashSize:""})).toHaveLength(0)});
 it("filtert tatsächlich dekodierbare 3-Byte-MeshCore-Pfadfolgen",()=>{
  const route={path:["f1e299","aabbcc"],hash_size:3,packet_type:9,route_type:1,
   observations:1,observers:1,first_seen:"a",last_seen:"b",ambiguous:false,evidence:"signed route only"};
  expect(filterRouteCatalog([route],{text:"f1e299",packet:"",route:"",hashSize:"3"})).toHaveLength(1);
  expect(filterRouteCatalog([route],{text:"",packet:"",route:"",hashSize:"2"})).toHaveLength(0);
  expect(routeCatalogCsv([route])).toContain('"f1e299>aabbcc";"3";');
 });

});

