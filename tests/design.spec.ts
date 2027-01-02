import { test, expect } from "@playwright/test";

const views = [
  ["Dashboard", "dashboard"], ["Netzkarte", "netzkarte"], ["Paketdecoder", "decoder"], ["RF-Analyse", "rf-analyse"], ["Hashmatrix", "hashmatrix"], ["Mein Node", "node"], ["Hop-Test", "hop-test"],
  ["Paketmonitor", "paketmonitor"], ["Regionen & Routing", "routing"],
  ["Testhistorie", "historie"], ["Hilfe", "hilfe"], ["Administration", "admin-login"],
] as const;

for (const [view, filename] of views) {
  for (const theme of ["light", "dark"] as const) {
    test(`Oberfläche: ${view}, ${theme}`, async ({ page }, info) => {
      await page.goto("/#" + encodeURIComponent(view));
      await expect(page.getByRole("heading", { name: view, exact: true })).toBeVisible();
      if (theme === "dark") await page.getByRole("button", { name: "Farbschema umschalten" }).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      if (view !== "Administration") await expect(page.getByRole("navigation").getByRole("link", { name: view, exact: true })).toHaveAttribute("aria-current", "page");
      await expect(page.getByRole("navigation").getByRole("link", { name: "Administration", exact: true })).toHaveCount(0);
      await expect(page.getByRole("navigation").locator("svg")).toHaveCount(views.length - 1);
      await expect(page.locator(".brand-version")).toHaveText(/^v\d+\.\d+\.\d+/);
      const logo=page.getByRole("img",{name:"MeshCore Hessen",exact:true});
      await expect(logo).toBeVisible();
      await expect(logo).toHaveAttribute("src",new RegExp("logo-"+theme+".*\\.webp$"));
      await expect.poll(()=>logo.evaluate((el:HTMLImageElement)=>el.complete&&el.naturalWidth===(el.getAttribute("width")==="465"?465:2048))).toBe(true);
      if(info.project.name==="desktop"){
        const summary=page.getByRole("region",{name:"Companion-Kurzstatus"});
        await expect(summary).toContainText("Keine aktive Verbindung");
        await expect(summary).not.toContainText("Letzter RSSI");
      }
      // A wide data table may scroll in its own container, never the whole page.
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (view === "Regionen & Routing") {
        const checkbox = page.getByLabel("Erwartete Pfad-Hashfolge vergleichen");
        const box = await checkbox.boundingBox();
        expect(box?.width).toBeLessThan(30);
        const labelBox = await checkbox.locator("..").boundingBox();
        expect(labelBox?.height).toBeLessThan(105);
      }
      if (view === "Hop-Test" && info.project.name === "desktop") {
        const status = await page.getByRole("region", {name:"Lokaler Verbindungsstatus"}).boundingBox();
        const route = await page.getByRole("heading", {name:"Route zusammenstellen"}).boundingBox();
        const map = await page.getByRole("heading", {name:"Geplante Route"}).boundingBox();
        expect(status!.width).toBeGreaterThan(900);
        expect(Math.abs(route!.y-map!.y)).toBeLessThan(5);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({path: `test-results/design/${filename}-${info.project.name}-${theme}.png`,fullPage:true,animations:"disabled"});
      if(info.project.name==="desktop"){
        await page.setViewportSize({width:820,height:1180});
        await expect(page.getByRole("heading",{name:view,exact:true})).toBeVisible();
        expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
        await page.screenshot({path:`test-results/design/${filename}-tablet-${theme}.png`,fullPage:true,animations:"disabled"});
      }
    });
  }
}

for (const theme of ["light", "dark"] as const) {
 test("Schnellsuche – "+theme, async({page},info)=>{
  await page.goto("/#Dashboard");
  if(theme==="dark")await page.getByRole("button",{name:"Farbschema umschalten"}).click();
  await page.getByRole("button",{name:"Lokale Schnellsuche öffnen"}).click();
  const dialog=page.getByRole("dialog",{name:"Lokale Schnellsuche"});
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate(el=>el.getBoundingClientRect().width<=innerWidth)).toBe(true);
  await page.screenshot({path:"test-results/design/schnellsuche-"+info.project.name+"-"+theme+".png",fullPage:true,animations:"disabled"});
  await page.keyboard.press("Escape");
  await expect(dialog).not.toBeVisible();
 });
}


test("Tastatur-Sprunglink bleibt ohne Fokus verborgen und mit Fokus erreichbar",async({page})=>{
 await page.goto("/#Dashboard");
 const skip=page.getByRole("link",{name:"Zum Inhalt springen"});
 await expect(skip).toHaveCSS("opacity","0");
 await skip.focus();
 await expect(skip).toBeFocused();
 await expect(skip).toHaveCSS("opacity","1");
 await skip.press("Enter");
 await expect(page.locator("#main-content")).toBeFocused();
 await expect(skip).toHaveCSS("opacity","0");
});

for(const width of [320,390,700]) {
 test("Alle Navigationseinträge ohne horizontales Scrollen bei "+width+" px",async({page},info)=>{
  test.skip(info.project.name!=="desktop","Viewport wird gezielt gesetzt");
  await page.setViewportSize({width,height:900});
  await page.goto("/#Dashboard");
  const nav=page.getByRole("navigation");
  await expect(nav.getByRole("link")).toHaveCount(views.length - 1);
  expect(await nav.evaluate(el=>el.scrollWidth<=el.clientWidth)).toBe(true);
  for(const [name] of views) {
   if (name === "Administration") continue;
   const box=await nav.getByRole("link",{name,exact:true}).boundingBox();
   expect(box).not.toBeNull();
   expect(box!.x).toBeGreaterThanOrEqual(0);
   expect(box!.x+box!.width).toBeLessThanOrEqual(width);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 });
}
