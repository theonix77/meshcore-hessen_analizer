import { useState } from "react";
const storageKey = "meshcore-hessen-routes-v1";
interface SavedRoute {
  name: string;
  keys: string[];
}
function load(): SavedRoute[] {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) || "[]");
    if (!Array.isArray(data)) return [];
    return data
      .slice(0, 50)
      .filter(
        (r) =>
          r &&
          typeof r.name === "string" &&
          r.name.length <= 60 &&
          Array.isArray(r.keys) &&
          r.keys.length <= 16 &&
          r.keys.every(
            (k: unknown) => typeof k === "string" && /^[a-f0-9]{64}$/i.test(k),
          ),
      );
  } catch {
    return [];
  }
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
  function save(next: SavedRoute[]) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setRoutes(next);
      setError("");
    } catch {
      setError("Routen konnten nicht lokal gespeichert werden.");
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
          routes.length >= 50
        }
        onClick={() => {
          save([...routes, { name: name.trim(), keys: [...route] }]);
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
