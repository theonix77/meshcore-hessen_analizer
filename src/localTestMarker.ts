/**
 * Ephemeral MHC-style manual test markers. These are public identifiers,
 * NOT encrypted packet fingerprints, authentication tokens or observer proof.
 * Original workflow reference:
 * yellowcooln/meshcore-health-check@8ac330b8206c94d2c5d5d0836939cf30207a283e
 * (repository license not established; independent implementation only).
 */
export function createLocalTestMarker(hexDigits=6,randomBytes?:Uint8Array):string{
 if(!Number.isInteger(hexDigits)||hexDigits<6||hexDigits>16)
  throw Error("Testkennung muss 6 bis 16 Hexstellen enthalten.");
 const needed=Math.ceil(hexDigits/2);
 const bytes=randomBytes??crypto.getRandomValues(new Uint8Array(needed));
 if(bytes.length!==needed)
  throw Error("Ungültige Zufallsdatenlänge.");
 return "MHC-"+Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("").slice(0,hexDigits).toUpperCase();
}
