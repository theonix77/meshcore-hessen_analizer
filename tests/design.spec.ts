import { test, expect } from "@playwright/test";

const views = [
  ["Dashboard", "dashboard"], ["Mein Node", "node"], ["Hop-Test", "hop-test"],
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
      await expect(page.getByRole("navigation").getByRole("link", { name: view, exact: true })).toHaveAttribute("aria-current", "page");
      await expect(page.getByRole("navigation").locator("svg")).toHaveCount(8);
      // A wide data table may scroll in its own container, never the whole page.
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({path: `test-results/design/${filename}-${info.project.name}-${theme}.png`,fullPage:true,animations:"disabled"});
    });
  }
}
