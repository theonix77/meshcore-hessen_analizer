import {expect,it} from "vitest";
import {exportLocalSettings,parseLocalSettings,normalizeSavedRoutes} from "./localSettings";

const key="ab".repeat(32);
it("exportiert und importiert ausschließlich öffentliche Stationsfavoriten und Routen",()=>{
 const raw=exportLocalSettings([key],JSON.stringify([{name:"Testweg",keys:[key]}]));
 expect(raw).not.toContain("privateKey");
 expect(parseLocalSettings(raw)).toEqual({
  favoriteStations:[key],routes:[{name:"Testweg",keys:[key]}]
 });
});
it("lehnt unvollständige und zu große Importdateien ohne Teilimport ab",()=>{
 expect(()=>parseLocalSettings('{"version":1}')).toThrow();
 expect(()=>parseLocalSettings("x".repeat(100001))).toThrow();
 expect(()=>parseLocalSettings(JSON.stringify({version:1,favoriteStations:["private"],routes:[]}))).toThrow();
});
it("verwirft doppelte und ungültige gespeicherte Hoprouten",()=>{
 expect(normalizeSavedRoutes([
  {name:"A",keys:[key,key]},
  {name:"B",keys:["SECRET"]},
  {name:"Zulässig",keys:[key]}
 ])).toEqual([{name:"Zulässig",keys:[key]}]);
});
