import { describe, expect, it } from "vitest";
import { officialMeshCoreConstants as Official } from "./officialMeshCoreConstants";
import { SerialDecoder, traceCommand } from "./protocol";

describe("official meshcore.js transport constant integration",()=>{
  it("retains the official Nordic UART BLE UUID mapping",()=>{
    expect(Official.Ble.ServiceUuid).toBe("6e400001-b5a3-f393-e0a9-e50e24dcca9e");
    expect(Official.Ble.CharacteristicUuidRx).toBe("6e400002-b5a3-f393-e0a9-e50e24dcca9e");
    expect(Official.Ble.CharacteristicUuidTx).toBe("6e400003-b5a3-f393-e0a9-e50e24dcca9e");
  });
  it("uses documented companion constants, not undocumented magic numbers",()=>{
    expect(Official.CommandCodes.AppStart).toBe(1);
    expect(Official.CommandCodes.DeviceQuery).toBe(22);
    expect(Official.CommandCodes.GetContacts).toBe(4);
    expect(Official.CommandCodes.SendTracePath).toBe(36);
    expect(Official.CommandCodes.SendBinaryReq).toBe(50);
    expect(Official.BinaryRequestTypes.GetNeighbours).toBe(0x06);
    expect(Official.ResponseCodes.ChannelDataRecv).toBe(0x1b);
    expect(Official.SerialFrameTypes.Incoming).toBe(0x3e);
    expect(Official.SerialFrameTypes.Outgoing).toBe(0x3c);
  });
  it("uses the official trace command code without changing path data",()=>{
    const payload=traceCommand(0x11223344,["ab"],1);
    expect(payload[0]).toBe(Official.CommandCodes.SendTracePath);
    expect(payload[9]).toBe(0);
    expect(payload[10]).toBe(0xab);
  });
  it("uses official incoming USB framing",()=>{
    const decoder=new SerialDecoder();
    const incoming=new Uint8Array([Official.SerialFrameTypes.Incoming,2,0,0x23,0x42]);
    expect(decoder.push(incoming)).toEqual([new Uint8Array([0x23,0x42])]);
  });
});
