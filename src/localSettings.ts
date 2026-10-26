import {normalizeFavorites} from "./stationFavorites";
const ROUTE_KEY="meshcore-hessen-routes-v1";
const MAX_BYTES=100_000;
export type SavedRoute={name:string;keys:string[]};
const validKey=(value:unknown):value is string=>
 typeof value==="string"&&/^[0-9a-f]{64}$/i.test(value);
export function normalizeSavedRoutes(value:unknown):SavedRoute[]{
 if(!Array.isArray(value))return [];
 const routes:SavedRoute[]=[];
 for(const row of value.slice(0,51)){
  if(!row||typeof row!=="object")continue;
  const record=row as Record<string,unknown>;
  if(typeof record.name!=="string"||!record.name.trim()||record.name.length>60||
    !Array.isArray(record.keys)||record.keys.length<1||record.keys.length>16||
    !record.keys.every(validKey))continue;
  const keys=(record.keys as string[]).map(key=>key.toLowerCase());
  if(new Set(keys).size!==keys.length)continue;
  routes.push({name:record.name.trim(),keys});
  if(routes.length===50)break;
 }
 return routes;
}
/** Explicit export only. Never include raw Companion packets, messages or keys other than public station identities. */
export function exportLocalSettings(favorites:string[],routeJSON:string|null):string{
 let routeData:unknown=[];
 try {routeData=JSON.parse(routeJSON||"[]");}catch{}
 return JSON.stringify({
  version:1,
  purpose:"MeshCore-Hessen-Analyzer browserlokale Einstellungen",
  favoriteStations:normalizeFavorites(favorites),
  routes:normalizeSavedRoutes(routeData),
 },null,2);
}
export function parseLocalSettings(text:string):{favoriteStations:string[];routes:SavedRoute[]}{
 if(text.length>MAX_BYTES)throw Error("Einstellungsdatei zu groß.");
 let value:unknown;
 try{value=JSON.parse(text);}catch{throw Error("Ungültiges Einstellungs-JSON.");}
 if(!value||typeof value!=="object"||Array.isArray(value))throw Error("Ungültiges Einstellungsformat.");
 const record=value as Record<string,unknown>;
 if(record.version!==1||!Array.isArray(record.favoriteStations)||!Array.isArray(record.routes))
  throw Error("Nicht unterstützte Einstellungsdatei.");
 if(record.favoriteStations.length>200||record.routes.length>50)
  throw Error("Zu viele Favoriten oder Routen.");
 const favoriteStations=normalizeFavorites(record.favoriteStations);
 const routes=normalizeSavedRoutes(record.routes);
 if(favoriteStations.length!==record.favoriteStations.length||routes.length!==record.routes.length)
  throw Error("Ungültige Kennung oder Route in der Einstellungsdatei.");
 return {favoriteStations,routes};
}
export function storeLocalRoutes(routes:SavedRoute[]):void{
 localStorage.setItem(ROUTE_KEY,JSON.stringify(normalizeSavedRoutes(routes)));
 if(typeof window!=="undefined")window.dispatchEvent(new Event("meshcore-local-routes-updated"));
}
export function getLocalRoutesRaw():string|null{
 try{return localStorage.getItem(ROUTE_KEY);}catch{return null;}
}
/**
 * Apply both local settings keys as one logical operation.
 * If storage blocks the second write, restore the prior values where possible.
 */
export function applyLocalSettings(settings:{favoriteStations:string[];routes:SavedRoute[]}):void {
 const FAVORITES_KEY="meshcore-hessen-favorite-stations-v1";
 const previousRoutes=localStorage.getItem(ROUTE_KEY);
 const previousFavorites=localStorage.getItem(FAVORITES_KEY);
 const cleanRoutes=normalizeSavedRoutes(settings.routes);
 const cleanFavorites=normalizeFavorites(settings.favoriteStations);
 if(cleanRoutes.length!==settings.routes.length||cleanFavorites.length!==settings.favoriteStations.length)
  throw Error("Ungültige lokale Einstellungen.");
 try{
  localStorage.setItem(ROUTE_KEY,JSON.stringify(cleanRoutes));
  localStorage.setItem(FAVORITES_KEY,JSON.stringify(cleanFavorites));
 }catch(error){
  try{
   if(previousRoutes===null)localStorage.removeItem(ROUTE_KEY);
   else localStorage.setItem(ROUTE_KEY,previousRoutes);
   if(previousFavorites===null)localStorage.removeItem(FAVORITES_KEY);
   else localStorage.setItem(FAVORITES_KEY,previousFavorites);
  }catch{ /* Browser may forbid rollback too. Do not report success. */ }
  throw error;
 }
 if(typeof window!=="undefined")window.dispatchEvent(new Event("meshcore-local-routes-updated"));
}
