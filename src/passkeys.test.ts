import {describe,it,expect} from "vitest";
import {decodePasskeyBytes,encodePasskeyBytes} from "./passkeys";
describe("WebAuthn base64url",()=>{
 it("encodes and decodes the complete byte range without padding",()=>{
  const data=Uint8Array.from({length:256},(_,i)=>i);
  const encoded=encodePasskeyBytes(data.buffer);
  expect(encoded).toMatch(/^[a-zA-Z0-9_-]+$/);
  expect(new Uint8Array(decodePasskeyBytes(encoded))).toEqual(data);
 });
 it("rejects malformed or non-url-safe inputs",()=>{
  for(const item of ["","!","a","a/b","abc="])expect(()=>decodePasskeyBytes(item)).toThrow();
 });
});
