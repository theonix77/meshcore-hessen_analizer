import { expect, test } from "@playwright/test";

test("liteScope RF: empty state, origin and SNR/RSSI switch without backend",async({page})=>{
  const requests:string[]=[];
  page.on("request",req=>{if(req.method()==="POST")requests.push(req.url());});
  await page.goto("/#Paketmonitor");
  await expect(page.getByRole("heading",{name:"Signalverteilung aus Empfangsereignissen"})).toBeVisible();
  await expect(page.getByText("Keine gültigen SNR-Messwerte",{exact:false})).toBeVisible();
  const measure=page.getByLabel("Signalstatistik-Messwert");
  await measure.selectOption("rssi");
  await expect(page.getByText("Keine gültigen RSSI-Messwerte",{exact:false})).toBeVisible();
  await page.getByLabel("Signalstatistik-Herkunft").selectOption("imported");
  await expect(page.getByText("Keine gültigen RSSI-Messwerte",{exact:false})).toBeVisible();
  expect(requests).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
