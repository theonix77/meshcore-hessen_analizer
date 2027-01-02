import { test, expect } from "@playwright/test";

// Unlike the regular UI tests, do not use page.route()/route.fulfill().
// The isolated Compose service is running at 127.0.0.1:8081 and its
// database transport uses certificate-verified MariaDB TLS.
test("echtes Go-/MariaDB-Backend: Browser REST und Status-WebSocket", async ({ page, request }) => {
  const health = await request.get("http://127.0.0.1:5173/api/health");
  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({ status: "ok" });

  await page.goto("/#Hilfe");
  await expect(page.getByRole("heading", { name: "Hilfe", exact: true })).toBeVisible();

  const responseSeen = page.waitForResponse(
    response => new URL(response.url()).pathname === "/api/status",
  );
  const socketSeen = page.waitForEvent("websocket", {
    predicate: socket => new URL(socket.url()).pathname === "/ws/status",
  });
  await page.getByRole("button", { name: "Backend und Statusstream prüfen" }).click();
  const statusResponse = await responseSeen;
  expect(statusResponse.status()).toBe(200);
  const responseData = await statusResponse.json();
  expect(responseData.source).toBe("backend");
  expect(responseData.recorded_starts).toBeGreaterThanOrEqual(1);

  const socket = await socketSeen;
  expect(new URL(socket.url()).pathname).toBe("/ws/status");
  await expect(page.getByRole("status")).toContainText("Statusstream aktiv", {
    timeout: 15_000,
  });
  await page.getByRole("button", { name: "Statusstream trennen" }).click();
  await expect(page.getByRole("status")).toHaveText("Nicht verbunden");
});

test("reale API weist fremde Origins und anonyme Administration zurück", async ({ request }) => {
  const protectedRoute = await request.get("http://127.0.0.1:5173/api/admin/config");
  expect(protectedRoute.status()).toBe(401);

  const privateObserver = await request.get(
    "http://127.0.0.1:5173/api/admin/observer/observations",
  );
  expect(privateObserver.status()).toBe(401);

  const crossOrigin = await request.get("http://127.0.0.1:8081/api/status", {
    headers: { Origin: "https://untrusted.invalid" },
  });
  expect(crossOrigin.status()).toBe(403);
});
