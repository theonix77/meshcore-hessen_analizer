import { test, expect } from "@playwright/test";

test("Trennen waehrend einer Statusabfrage verhindert einen neuen Statusstream", async ({ page }) => {
  await page.goto("/#Hilfe");
  let requestStarted!: () => void;
  let respond!: () => void;
  const started = new Promise<void>(resolve => { requestStarted = resolve; });
  const allowedToRespond = new Promise<void>(resolve => { respond = resolve; });
  let websocketCount = 0;
  page.on("websocket", () => { websocketCount++; });
  await page.route("**/api/status", async route => {
    requestStarted();
    await allowedToRespond;
    try {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({source: "backend", recorded_starts: 1}),
      });
    } catch { /* The application may already have aborted the request. */ }
  });
  await page.getByRole("button", {name: "Backend und Statusstream prüfen"}).click();
  await started;
  await page.getByRole("button", {name: "Statusstream trennen"}).click();
  respond();
  await page.waitForTimeout(200);
  expect(websocketCount).toBe(0);
  await expect(page.getByText("Nicht verbunden", {exact: true})).toBeVisible();
});
