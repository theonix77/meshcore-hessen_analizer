import {afterEach,expect,it,vi} from "vitest";
import {applyLocalSettings,getLocalRoutesRaw} from "./localSettings";

afterEach(()=>{vi.unstubAllGlobals();});
const ROUTES="meshcore-hessen-routes-v1";
const FAV="meshcore-hessen-favorite-stations-v1";
const key="ab".repeat(32);
function fakeStorage(failFavorites=false) {
 const data=new Map<string,string>([[ROUTES,'[{"name":"Alt","keys":["'+key+'"]}]'],[FAV,"[]"]]);
 return {
  getItem:(k:string)=>data.get(k)??null,
  setItem:(k:string,v:string)=>{if(failFavorites&&k===FAV&&v!=="[]")throw Error("QuotaExceededError");data.set(k,v);},
  removeItem:(k:string)=>{data.delete(k);}
 };
}
it("importiert Routen und Favoriten gemeinsam, dann erst Signal an offene Routenansichten",()=>{
 const store=fakeStorage(),dispatchEvent=vi.fn();
 vi.stubGlobal("localStorage",store);
 vi.stubGlobal("window",{dispatchEvent});
 applyLocalSettings({favoriteStations:[key],routes:[{name:"Neu",keys:[key]}]});
 expect(JSON.parse(getLocalRoutesRaw()!)[0].name).toBe("Neu");
 expect(JSON.parse(store.getItem(FAV)!)).toEqual([key]);
 expect(dispatchEvent).toHaveBeenCalledOnce();
});
it("rollt Routen beim verweigerten Favoritenspeichern zurück und meldet keinen Erfolg",()=>{
 const store=fakeStorage(true),dispatchEvent=vi.fn();
 vi.stubGlobal("localStorage",store);vi.stubGlobal("window",{dispatchEvent});
 expect(()=>applyLocalSettings({favoriteStations:[key],routes:[{name:"Neu",keys:[key]}]})).toThrow();
 expect(JSON.parse(store.getItem(ROUTES)!)[0].name).toBe("Alt");
 expect(store.getItem(FAV)).toBe("[]");
 expect(dispatchEvent).not.toHaveBeenCalled();
});
