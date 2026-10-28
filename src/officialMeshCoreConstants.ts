/*
 * Selected public Companion transport constants from the official
 * meshcore-dev/meshcore.js src/constants.js (MIT).
 * Copyright (c) 2025-2026 Liam Cottle.
 * Upstream commit: 26193c059fcd1d0524f1ad5b19fd88287ecc5c61
 * Original: https://github.com/meshcore-dev/meshcore.js/blob/26193c059fcd1d0524f1ad5b19fd88287ecc5c61/src/constants.js
 * Full notice: third_party/meshcore-js/LICENSE.md
 */
export const officialMeshCoreConstants = {
  SerialFrameTypes: { Incoming: 0x3e, Outgoing: 0x3c },
  Ble: {
    ServiceUuid: "6e400001-b5a3-f393-e0a9-e50e24dcca9e",
    CharacteristicUuidRx: "6e400002-b5a3-f393-e0a9-e50e24dcca9e",
    CharacteristicUuidTx: "6e400003-b5a3-f393-e0a9-e50e24dcca9e",
  },
  CommandCodes: {
    AppStart: 1,
    GetContacts: 4,
    DeviceQuery: 22,
    SendTracePath: 36,
  },
  ResponseCodes: { SelfInfo:5, EndOfContacts:4, DeviceInfo:13 },
  PushCodes: { LogRxData:0x88, TraceData:0x89 },
} as const;
