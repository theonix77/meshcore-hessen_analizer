/*
 * Read-only GET_BATTERY_VOLTAGE response from the MIT-licensed
 * meshcore-dev/meshcore.js src/connection/connection.js,
 * commit 26193c059fcd1d0524f1ad5b19fd88287ecc5c61.
 * On-air transmission is not involved. No private keys are read.
 */
export function readBatteryMilliVolts(frame:Uint8Array):number{
 if(frame.length<3||frame[0]!==0x0c)
  throw Error("Ungültige Batteriespannungsantwort des Companion.");
 // Official response: response code + unsigned 16-bit millivolts (little-endian).
 return frame[1] | (frame[2]<<8);
}
