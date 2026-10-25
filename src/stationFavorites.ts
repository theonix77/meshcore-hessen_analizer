/** Explicit, browser-local bookmarks for PUBLIC station keys only. */
const KEY = "meshcore-hessen-favorite-stations-v1";
const validKey = (key:unknown):key is string =>
  typeof key==="string" && /^[a-f0-9]{64}$/i.test(key);

export function normalizeFavorites(value:unknown):string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(validKey).map(key=>key.toLowerCase()))].slice(0,200);
}
export function loadFavoriteStations():string[] {
  try {return normalizeFavorites(JSON.parse(localStorage.getItem(KEY)||"[]"));}
  catch{return [];}
}
export function saveFavoriteStations(keys:string[]):void {
  const clean=normalizeFavorites(keys);
  localStorage.setItem(KEY,JSON.stringify(clean));
}
export function toggleFavoriteStation(keys:string[],key:string):string[] {
  if(!validKey(key))return normalizeFavorites(keys);
  const clean=normalizeFavorites(keys),id=key.toLowerCase();
  return clean.includes(id)?clean.filter(k=>k!==id):normalizeFavorites([...clean,id]);
}
