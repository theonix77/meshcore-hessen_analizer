import{describe,expect,it}from"vitest";
import{compareDecimalReceiptIds}from"./decimalReceiptId";
describe("verlustfreier BIGINT-Empfangscursorvergleich",()=>{
 it("ordnet 64-Bit-Dezimalstrings einschließlich über Number.MAX_SAFE_INTEGER",()=>{
  const ids=["18446744073709551615","9","10","9007199254740993","9007199254740992","1"];
  expect([...ids].sort(compareDecimalReceiptIds)).toEqual([
   "1","9","10","9007199254740992","9007199254740993","18446744073709551615"
  ]);
 });
 it("behandelt ungültige API-Strings ohne Absturz oder IEEE-754-Konvertierung",()=>{
  expect(compareDecimalReceiptIds("oops","10")).toBeGreaterThan(0);
  expect(compareDecimalReceiptIds("9","9")).toBe(0);
 });
});
