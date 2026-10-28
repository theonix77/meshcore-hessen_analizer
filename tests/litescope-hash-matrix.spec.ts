import { test, expect } from "@playwright/test";

test("liteScope: Hashmatrix ist integriert, 256 Zellen und ehrlicher Leerzustand", async ({page}) => {
  const posts: string[] = [];
  page.on("request", request => {
    if (request.method() === "POST") posts.push(request.url());
  });
  await page.goto("/#Regionen%20%26%20Routing");
  await expect(page.getByRole("heading", {name:"Hash-Matrix der bekannten Nodes"})).toBeVisible();
  await expect(page.locator(".hash-matrix-cell")).toHaveCount(256);
  await expect(page.locator(".hash-matrix-cell:disabled")).toHaveCount(256);
  await expect(page.getByText("Noch keine Kontakte von einem Companion vorhanden.",{exact:false})).toBeVisible();
  await expect(page.getByRole("button",{name:"1 Byte",exact:true})).toHaveAttribute("aria-pressed","true");
  expect((await page.locator("body").innerText()).toLowerCase()).not.toMatch(/observer|mqtt/);
  expect(posts).toEqual([]);
});

test("liteScope: Byte-Umschaltung und horizontales Scrollen ohne Seitenüberlauf", async ({page}) => {
  await page.goto("/#Regionen%20%26%20Routing");
  for (const bytes of [2,4,1]) {
    const toggle=page.getByRole("button",{name:`${bytes} Byte`,exact:true});
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed","true");
    await expect(page.getByRole("group",{name:`Hashmatrix, ${bytes} Byte`})).toBeVisible();
    await expect(page.locator(".hash-matrix-cell")).toHaveCount(256);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
