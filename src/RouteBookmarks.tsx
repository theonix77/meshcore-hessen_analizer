import { useEffect,useState } from "react";
import {getLocalRoutesRaw,normalizeSavedRoutes,storeLocalRoutes,type SavedRoute} from "./localSettings";
function load(): SavedRoute[] {
  try {return normalizeSavedRoutes(JSON.parse(getLocalRoutesRaw()||"[]"));}
  catch{return [];}
}
export function RouteBookmarks({
  route,
  onLoad,
}: {
  route: string[];
  onLoad: (keys: string[]) => void;
}) {
  const [routes, setRoutes] = useState(load),
    [name, setName] = useState(""),
    [error, setError] = useState("");
  useEffect(()=>{
    // Settings imported elsewhere in the same browser become visible immediately.
    const refresh=()=>setRoutes(load());
    window.addEventListener("meshcore-local-routes-updated",refresh);
    return()=>window.removeEventListener("meshcore-local-routes-updated",refresh);
  },[]);
  function save(next: SavedRoute[]): boolean {
    try {
      const normalized=normalizeSavedRoutes(next);
      if(normalized.length!==next.length)throw Error("Ungültige oder doppelte Route.");
      storeLocalRoutes(normalized);
      setRoutes(normalized);
      setError("");
      return true;
    } catch {
      setError("Routen konnten nicht lokal gespeichert werden.");
      return false;
    }
  }
  return (
    <details>
      <summary>Routenfavoriten auf diesem Gerät</summary>
      <p className="caption">
        Speichert nur nach deinem Klick Namen und öffentliche Routenkennungen
        lokal. Beim Laden werden keine Funkpakete gesendet.
      </p>
      <label>
        Routenname
        <input
          maxLength={60}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <button
        disabled={
          !name.trim() ||
          !route.length ||
          route.length > 16 ||
          routes.length >= 50 ||
          new Set(route).size !== route.length
        }
        onClick={() => {
          if(save([...routes, { name: name.trim(), keys: [...route] }]))
            setName("");
        }}
      >
        Route als Favorit speichern
      </button>
      {error && <p role="alert">{error}</p>}
      {routes.map((r, i) => (
        <div className="station" key={i}>
          <button onClick={() => onLoad([...r.keys])}>{r.name} laden</button>
          <button
            aria-label={`${r.name} löschen`}
            onClick={() => save(routes.filter((_, n) => n !== i))}
          >
            Löschen
          </button>
        </div>
      ))}
    </details>
  );
}
