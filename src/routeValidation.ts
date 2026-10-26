import type { Station } from "./protocol";

export interface TracePlan {
  valid: boolean;
  errors: string[];
  path: string[];
  forward: string[];
  hops: number;
  bytes: number;
}

/**
 * Validate locally known repeater hashes without assuming globally unique addresses.
 * A confirmed answer requires matching radio packets; this is only a preflight.
 */
export function planTrace(
  stations: Pick<Station, "key" | "type">[],
  route: string[],
  width: number,
  allowMultibyte: boolean,
): TracePlan {
  const errors: string[] = [];
  if (![1, 2, 4].includes(width)) errors.push("Nicht unterstützte Trace-Hashbreite: nur 1, 2 oder 4 Byte.");
  if (route.length === 0) errors.push("Wähle mindestens einen Ziel-Repeater.");
  if (route.length > 16) errors.push("Maximal 16 Repeater in der Hinroute.");
  if (new Set(route).size !== route.length)
    errors.push("Ein Repeater darf in der Hinroute nur einmal vorkommen.");
  if (width !== 1 && !allowMultibyte)
    errors.push("Mehrbyte-Trace ist für die gemeldete Firmware nicht bestätigt.");

  const forward: string[] = [];
  for (const key of route) {
    if (!/^[0-9a-f]{64}$/i.test(key) || !stations.some((s) => s.key === key && s.type === 2)) {
      errors.push("Route enthält einen unbekannten oder ungültigen Repeater.");
      continue;
    }
    if (![1, 2, 4].includes(width)) continue;
    const hash = key.slice(0, width * 2).toLowerCase();
    if (stations.filter((s) => s.key.toLowerCase().startsWith(hash)).length !== 1)
      errors.push(`Hash ${hash} ist in den lokalen Kontakten mehrdeutig.`);
    forward.push(hash);
  }
  const path = [...forward, ...forward.slice(0, -1).reverse()];
  const bytes = path.length * width;
  if (path.length > 32 || bytes > 178)
    errors.push("Hin- und Rückweg überschreiten die zulässige Trace-Pfadlänge.");
  return {
    valid: errors.length === 0,
    errors: [...new Set(errors)],
    forward,
    path,
    hops: path.length,
    bytes,
  };
}
