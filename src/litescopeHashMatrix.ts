/*
 * Adapted from liteScope frontend/src/components/HashMatrix.tsx,
 * HashMatrixNode/SubGroup/Cell/MatrixData and grouped collision statistics.
 * Copyright (c) 2026 riko.dev. MIT license.
 * Upstream: https://github.com/RikoDEV/litescope/blob/f4ac86b26cd907484fd49b46d9b80b6a9fe21bb9/frontend/src/components/HashMatrix.tsx
 * Full original license: third_party/litescope/LICENSE.md
 *
 * R1 adaptation: no observer/MQTT API and no MUI dependencies. Data originates
 * exclusively from the browser's locally known Companion contacts.
 * A shared truncated hash is only an ambiguous local key prefix, not evidence
 * that either station transmitted, received or forwarded a radio packet.
 */
import type { Station } from "./protocol";

export type MatrixWidth = 1 | 2 | 4;
export type CellState = "empty" | "taken" | "collision";

export interface HashMatrixNode {
  pubKey: string;
  name: string;
  role: "repeater" | "other";
  currentHash: string;
}
export interface SubGroup {
  prefix: string;
  nodes: HashMatrixNode[];
  routingCount: number;
}
export interface Cell {
  hex: string;
  state: CellState;
  nodeCount: number;
  routingCount: number;
  maxGroup: number;
  collisionCount: number;
  groups: SubGroup[];
}
export interface MatrixData {
  bytes: MatrixWidth;
  trackedNodes: number;
  routingNodes: number;
  distinctPrefixes: number;
  spaceTotal: number;
  spacePct: number;
  collisions: number;
  excluded: number;
  cells: Cell[];
}

const HEX_KEY = /^[0-9a-f]{64}$/i;
const HEX = "0123456789ABCDEF".split("");

/** Build a bounded 16x16 first-byte grid, grouping nodes by full N-byte prefix. */
export function buildLiteScopeHashMatrix(
  stations: Pick<Station, "key" | "name" | "type">[],
  bytes: MatrixWidth,
): MatrixData {
  if (bytes !== 1 && bytes !== 2 && bytes !== 4) {
    throw new Error("Nur 1, 2 oder 4 Hashbytes sind für diese Ansicht zulässig.");
  }
  const unique = new Map<string, HashMatrixNode>();
  let excluded = 0;
  for (const station of stations) {
    if (!HEX_KEY.test(station.key)) { excluded++; continue; }
    const pubKey = station.key.toLowerCase();
    if (unique.has(pubKey)) continue;
    unique.set(pubKey, {
      pubKey,
      name: typeof station.name === "string" ? station.name.slice(0, 128) : "",
      role: station.type === 2 ? "repeater" : "other",
      currentHash: pubKey.slice(0, bytes * 2).toUpperCase(),
    });
  }

  // A 256-cell overview is maintained even for 2/4-byte mode. In those modes,
  // 0xAB means "prefix begins with AB", not a complete 2/4-byte identifier.
  const buckets = new Map<string, Map<string, HashMatrixNode[]>>();
  for (const node of unique.values()) {
    const first = node.currentHash.slice(0, 2);
    let groups = buckets.get(first);
    if (!groups) { groups = new Map(); buckets.set(first, groups); }
    const matching = groups.get(node.currentHash) ?? [];
    matching.push(node);
    groups.set(node.currentHash, matching);
  }

  let collisions = 0;
  let distinctPrefixes = 0;
  const cells = HEX.flatMap(a => HEX.map(c => {
    const hex = a + c;
    const bucket = buckets.get(hex) ?? new Map<string, HashMatrixNode[]>();
    const groups: SubGroup[] = [...bucket.entries()].map(([prefix, nodes]) => ({
      prefix,
      nodes: nodes.slice().sort((l, r) => l.name.localeCompare(r.name, "de")),
      routingCount: nodes.filter(n => n.role === "repeater").length,
    })).sort((l, r) => l.prefix.localeCompare(r.prefix));
    distinctPrefixes += groups.length;
    const nodeCount = groups.reduce((n, group) => n + group.nodes.length, 0);
    const routingCount = groups.reduce((n, group) => n + group.routingCount, 0);
    const collisionCount = groups.filter(group => group.routingCount >= 2).length;
    collisions += collisionCount;
    const maxGroup = groups.reduce((n, group) => Math.max(n, group.routingCount), 0);
    return {
      hex,
      state: (collisionCount > 0 ? "collision" : nodeCount > 0 ? "taken" : "empty") as CellState,
      nodeCount,
      routingCount,
      collisionCount,
      maxGroup,
      groups,
    };
  }));

  const trackedNodes = unique.size;
  const routingNodes = [...unique.values()].filter(n => n.role === "repeater").length;
  const spaceTotal = Math.pow(256, bytes);
  return {
    bytes,
    trackedNodes,
    routingNodes,
    distinctPrefixes,
    spaceTotal,
    spacePct: distinctPrefixes / spaceTotal * 100,
    collisions,
    excluded,
    cells,
  };
}
