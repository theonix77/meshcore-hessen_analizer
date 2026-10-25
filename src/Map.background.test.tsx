import {expect,it} from "vitest";
import {renderToStaticMarkup} from "react-dom/server";
import {NetworkMap} from "./Map";

it("fordert einen externen Kartenhintergrund nur nach bewusstem Klick an",()=>{
  // Static rendering never runs map effects: the default must remain off.
  const html=renderToStaticMarkup(
    <NetworkMap stations={[]} route={[]} onSelect={()=>{}} />
  );
  expect(html).toContain("OpenStreetMap-Hintergrund laden");
  expect(html).toContain('aria-pressed="false"');
  expect(html).toContain("erst auf ausdrücklichen Klick");
  expect(html).not.toContain("tile.openstreetmap.org");
});
