import { describe, expect, it } from "vitest";
import { observerCsv } from "./observerCsv";

describe("private Observer CSV export",()=>{
  it("exports only authorized aggregate columns and no packet content",()=>{
    const result=observerCsv([{observer_id:"HE-A",region:"HE",count:2,
      avg_rssi:-105,avg_snr:4.5,last_seen:"2026-10-28T12:00:00Z"}]);
    expect(result).toContain('"HE-A";"HE";"2";"-105";"4.5"');
    expect(result).not.toContain("raw_packet");
    expect(result).not.toContain("topic");
    expect(result).not.toContain("password");
  });
  it("escapes untrusted identifiers, separators and formulas",()=>{
    const result=observerCsv([{observer_id:'=IMPORTXML("evil","secret")',
      region:"  +cmd|/C", count:1,last_seen:"2026-10-28T12:00:00Z"}]);
    expect(result).toContain('"\'=IMPORTXML(""evil"",""secret"")"');
    expect(result).toContain('"\'  +cmd|/C"');
    expect(result).not.toContain('\r\n=IMPORTXML');
  });
  it("bounds the number of rows",()=>{
    const rows=Array.from({length:200},(_,i)=>({
      observer_id:"HE-"+i,region:"HE",count:i,last_seen:"2026-10-28T12:00:00Z"
    }));
    expect(observerCsv(rows).split("\r\n").filter(Boolean)).toHaveLength(101);
  });
});
