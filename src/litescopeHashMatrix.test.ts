import { describe, expect, it } from "vitest";
import { buildLiteScopeHashMatrix } from "./litescopeHashMatrix";

const repeater = (key: string, name = "Repeater") => ({key, name, type: 2});
const client = (key: string, name = "Client") => ({key, name, type: 1});
const key = (prefix: string, fill = "0") => prefix + fill.repeat(64 - prefix.length);

describe("liteScope MIT hash matrix integration", () => {
  it("shows exactly 256 first-byte buckets and honest empty states", () => {
    const matrix = buildLiteScopeHashMatrix([], 1);
    expect(matrix.cells).toHaveLength(256);
    expect(matrix.cells[0].hex).toBe("00");
    expect(matrix.cells[255].hex).toBe("FF");
    expect(matrix.cells.every(cell => cell.state === "empty")).toBe(true);
    expect(matrix.trackedNodes).toBe(0);
    expect(matrix.collisions).toBe(0);
  });
  it("deduplicates locally known keys and validates 32-byte public keys", () => {
    const matrix = buildLiteScopeHashMatrix([
      repeater(key("ab", "1"), "A"),
      repeater(key("AB", "1"), "Repeated A"),
      client("not-a-valid-key"),
      client(key("cd", "2")),
    ], 1);
    expect(matrix.trackedNodes).toBe(2);
    expect(matrix.routingNodes).toBe(1);
    expect(matrix.excluded).toBe(1);
    expect(matrix.cells.find(cell => cell.hex === "AB")).toMatchObject({
      state:"taken", nodeCount:1, routingCount:1, collisionCount:0,
    });
  });
  it("marks a shared one-byte repeater prefix as ambiguous, not a verified radio path", () => {
    const matrix = buildLiteScopeHashMatrix([
      repeater(key("ab01"), "A"), repeater(key("ab02"), "B"),
    ], 1);
    expect(matrix.cells.find(cell => cell.hex === "AB")).toMatchObject({
      state:"collision", nodeCount:2, routingCount:2, collisionCount:1, maxGroup:2,
    });
    expect(matrix.collisions).toBe(1);
  });
  it("separates distinct two-byte prefixes sharing the same first byte", () => {
    const matrix = buildLiteScopeHashMatrix([
      repeater(key("ab01"), "A"), repeater(key("ab02"), "B"),
    ], 2);
    expect(matrix.cells.find(cell => cell.hex === "AB")).toMatchObject({
      state:"taken", nodeCount:2, routingCount:2, collisionCount:0,
    });
    expect(matrix.cells.find(cell => cell.hex === "AB")?.groups.map(g => g.prefix))
      .toEqual(["AB01", "AB02"]);
    expect(matrix.distinctPrefixes).toBe(2);
    expect(matrix.spaceTotal).toBe(65536);
  });
  it("supports four-byte collision detection without allocating billions of cells", () => {
    const matrix = buildLiteScopeHashMatrix([
      repeater(key("abcdef1234"), "A"),
      repeater(key("abcdef1256"), "B"),
    ], 4);
    expect(matrix.cells).toHaveLength(256);
    expect(matrix.cells.find(cell => cell.hex === "AB")?.groups).toHaveLength(1);
    expect(matrix.cells.find(cell => cell.hex === "AB")?.collisionCount).toBe(1);
    expect(matrix.spaceTotal).toBe(4294967296);
  });
  it("does not treat a repeater and a non-repeater as a repeater collision", () => {
    const matrix = buildLiteScopeHashMatrix([
      repeater(key("ef01")), client(key("ef02")),
    ], 1);
    expect(matrix.cells.find(cell => cell.hex === "EF")).toMatchObject({
      state:"taken", nodeCount:2, routingCount:1, collisionCount:0,
    });
  });
  it("rejects unsupported hash widths rather than silently changing radio semantics", () => {
    expect(() => buildLiteScopeHashMatrix([], 3 as never)).toThrow("1, 2 oder 4");
  });
});
