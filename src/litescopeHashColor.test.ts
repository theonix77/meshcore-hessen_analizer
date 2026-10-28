import { expect, it } from "vitest";
import { liteScopeHashColor } from "./litescopeHashColor";
it("liteScope colors distinguish packet prefixes deterministically without using signal data",()=>{
  const first=liteScopeHashColor("AB01");
  expect(first).toBe(liteScopeHashColor("AB01"));
  expect(first).toMatch(/^hsl\(\d{1,3}, 65%, 55%\)$/);
  expect(liteScopeHashColor("AB01")).not.toBe(liteScopeHashColor("CD02"));
  expect(liteScopeHashColor("")).toBe("hsl(0, 65%, 55%)");
});
