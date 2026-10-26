import {expect,it} from "vitest";
import {normalizeFavorites,toggleFavoriteStation} from "./stationFavorites";

const a="ab".repeat(32),b="cd".repeat(32);
it("speichert nur eindeutige öffentliche Schlüssel und keine Namen oder Geheimnisse",()=>{
 expect(normalizeFavorites([a,a.toUpperCase(),b,"private-token",{},17])).toEqual([a,b]);
 expect(normalizeFavorites("not-an-array")).toEqual([]);
});
it("fügt Favoriten hinzu und entfernt sie ohne die übrigen Kontakte zu verändern",()=>{
 expect(toggleFavoriteStation([],a)).toEqual([a]);
 expect(toggleFavoriteStation([a],a)).toEqual([]);
 expect(toggleFavoriteStation([a],b)).toEqual([a,b]);
 expect(toggleFavoriteStation([a],"invalid")).toEqual([a]);
});
it("begrenzt die browserlokale Favoritenliste",()=>{
 const keys=Array.from({length:250},(_,i)=>i.toString(16).padStart(64,"0"));
 expect(normalizeFavorites(keys)).toHaveLength(200);
});
