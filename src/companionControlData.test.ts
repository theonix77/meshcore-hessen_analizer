import {expect,it,vi} from "vitest";
import {NodeClient} from "./node";
import {publicEventMetadata} from "./privacy";
it("protokolliert Companion ControlData (0x8E) ohne Rohinhalt oder vertrauliche Nutzdaten",()=>{
 const n=new NodeClient();
 const payload=new TextEncoder().encode("PRIVATE_CONTROL_SECRET");
 n.onChange=vi.fn();
 n.receive(new Uint8Array([0x8e,...payload]));
 expect(n.events[0].type).toBe("Steuerdaten");
 expect(n.lastReceivedAt).toBeDefined();
 expect(JSON.stringify(n.events)).not.toContain("PRIVATE_CONTROL_SECRET");
 const exported=publicEventMetadata(n.events[0]);
 expect(exported.type).toBe("Steuerdaten");
 expect(JSON.stringify(exported)).not.toContain("PRIVATE_CONTROL_SECRET");
});
