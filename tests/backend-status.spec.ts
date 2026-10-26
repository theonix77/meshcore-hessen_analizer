import { test, expect } from "@playwright/test";

test("Trennen während ausstehender Backend-Antwort öffnet keinen Analyzer-Statusstream", async ({ page }) => {
  await page.goto("/#Hilfe");
  let signalRequested!: () => void;
  let releaseResponse!: () => void;
  let signalProcessed!: () => void;
  const requested = new Promise<void>(resolve => { signalRequested = resolve; });
  const released = new Promise<void>(resolve => { releaseResponse = resolve; });
  const processed = new Promise<void>(resolve => { signalProcessed = resolve; });
  const statusWebSockets: string[] = [];
  page.on("websocket", ws => {
    // Ignore Vite's HMR WebSocket and other unrelated browser connections.
    if (new URL(ws.url()).pathname.endsWith("/ws/status")) {
      statusWebSockets.push(ws.url());
    }
  });

  await page.route("**/api/status", async route => {
    signalRequested();
    await released;
    try {
      // Even if abort has already won, attempt the delayed server reply.
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ source: "backend", recorded_starts: 1 }),
      });
    } catch {
      // Aborting an in-flight request may prevent Playwright from fulfilling it.
    } finally {
      signalProcessed();
    }
  });

  await page.getByRole("button", { name: "Backend und Statusstream prüfen" }).click();
  await requested;
  await expect(page.getByRole("status")).toHaveText("Backend wird geprüft …");
  await page.getByRole("button", { name: "Statusstream trennen" }).click();
  await expect(page.getByRole("status")).toHaveText("Nicht verbunden");
  releaseResponse();
  await processed;
  // Wait for the HTTP-request lifecycle, not an arbitrary sleep duration.
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("status")).toHaveText("Nicht verbunden");
  expect(statusWebSockets).toEqual([]);
});
