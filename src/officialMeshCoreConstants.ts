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
  StatsTypes: { Core:0, Radio:1, Packets:2 },
  BinaryRequestTypes: { GetNeighbours:0x06 },
  CommandCodes: {
    AppStart: 1,
    SendTxtMsg: 2,
    GetContacts: 4,
    GetDeviceTime: 5,
    SyncNextMessage: 10,
    DeviceQuery: 22,
    GetBatteryVoltage: 20,
    SendStatusReq: 27,
    GetChannel: 31,
    SendTelemetryReq: 39,
    SendBinaryReq: 50,
    GetStats: 56,
    SendChannelTxtMsg: 3,
    SendTracePath: 36,
  },
  // MeshCore companion_protocol.md documents 0x1B as received channel datagram.
  ResponseCodes: {
    Ok:0, Error:1, ContactsStart:2, Contact:3, EndOfContacts:4, SelfInfo:5,
    MessageSent:6, ContactMsgRecv:7, ChannelMsgRecv:8, CurrTime:9,
    NoMoreMessages:10, BatteryVoltage:12, DeviceInfo:13,
    ContactMsgRecvV3:16, ChannelMsgRecvV3:17, ChannelInfo:18, Stats:24,
    ChannelDataRecv:0x1b,
  },
  PushCodes: {
    Advert:0x80, PathUpdate:0x81, Ack:0x82, MessagesWaiting:0x83,
    RawData:0x84, StatusResponse:0x87, LogRxData:0x88, TraceData:0x89,
    NewAdvert:0x8a, TelemetryResponse:0x8b, BinaryResponse:0x8c,
    PathDiscoveryResponse:0x8d, ControlData:0x8e, ContactDeleted:0x8f,
    ContactsFull:0x90,
  },
} as const;
