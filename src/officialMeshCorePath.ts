// Adapted from meshcore-dev/meshcore.js src/meshcore_path.js, MIT.
// Copyright (c) 2025-2026 Liam Cottle.
// Upstream: https://github.com/meshcore-dev/meshcore.js
// License: third_party/meshcore-js/LICENSE.md
export type PublicPath = { hashSize:number; hashCount:number; hashes:string[] };
export function meshCorePathFromBytes(path:Uint8Array, lengthCode:number):PublicPath {
  if(!(path instanceof Uint8Array) || !Number.isInteger(lengthCode) ||
     lengthCode<0 || lengthCode>=255) throw Error("Ungültiger Pfadheader.");
  const hashSize=(lengthCode>>6)+1, hashCount=lengthCode&63;
  if(hashSize>3 || hashCount*hashSize>64 || path.length!==hashCount*hashSize)
    throw Error("Ungültige öffentliche Pfadbytes.");
  const hashes:string[]=[];
  for(let i=0;i<hashCount;i++) {
    const start=i*hashSize;
    hashes.push(Array.from(path.subarray(start,start+hashSize),
      b=>b.toString(16).padStart(2,"0")).join(""));
  }
  return {hashSize,hashCount,hashes};
}
