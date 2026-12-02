import { expect, test } from "@playwright/test";
import { BASE, createAccount, pngSize } from "./helpers";

test.describe("PWA", () => {
  test("manifest is valid and complete", async ({ request }) => {
    const res = await request.get("/manifest.webmanifest");
    expect(res.ok()).toBeTruthy();
    const m = (await res.json()) as Record<string, unknown> & { icons: Array<{ src: string; sizes: string; purpose?: string }>; screenshots: Array<{ src: string; sizes: string }>; shortcuts: unknown[] };
    expect(m).toMatchObject({ name: "Lowkie", short_name: "Lowkie", display: "standalone", scope: "/", theme_color: "#FF5B37", background_color: "#FFF6EA" });
    expect(m.start_url).toMatch(/^\/home/);
    expect(m.description).toBeTruthy();
    expect(m.shortcuts.length).toBeGreaterThan(0);
    const sizes = m.icons.map((i) => i.sizes);
    for (const s of ["48x48", "72x72", "96x96", "128x128", "144x144", "152x152", "192x192", "256x256", "384x384", "512x512"]) expect(sizes).toContain(s);
    expect(m.icons.some((i) => i.purpose === "maskable" && i.sizes === "512x512")).toBe(true);
    for (const icon of [...m.icons, ...m.screenshots]) {
      const r = await request.get(icon.src);
      expect(r.ok(), icon.src).toBeTruthy();
      expect(r.headers()["content-type"]).toContain("image/png");
      const { width, height } = pngSize(Buffer.from(await r.body()));
      expect(`${width}x${height}`).toBe(icon.sizes);
    }
    for (const s of ["16", "32"]) {
      const r = await request.get(`/icons/icon-${s}.png`);
      expect(pngSize(Buffer.from(await r.body()))).toEqual({ width: Number(s), height: Number(s) });
    }
    expect((await request.get("/favicon.ico")).ok()).toBeTruthy();
  });

  test("iOS and theme metadata are present", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");
    await expect(page.locator('meta[name="apple-mobile-web-app-capable"]')).toHaveAttribute("content", "yes");
    await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute("content", "Lowkie");
    await expect(page.locator('meta[name="apple-mobile-web-app-status-bar-style"]')).toHaveAttribute("content", "black-translucent");
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", /apple-touch-icon\.png/);
    await expect(page.locator('meta[name="theme-color"]').first()).toHaveAttribute("content", /#/);
    await expect(page.locator('meta[name="viewport"]')).toHaveAttribute("content", /viewport-fit=cover/);
    const apple = await page.request.get("/apple-touch-icon.png");
    expect(pngSize(Buffer.from(await apple.body()))).toEqual({ width: 180, height: 180 });
  });

  test("service worker registers, controls the page and serves the offline fallback", async ({ page, context }) => {
    const sw = await page.request.get("/sw.js");
    expect(sw.headers()["cache-control"]).toContain("no-cache");
    expect(await sw.text()).toContain("lowkie-static-");
    await page.goto("/");
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
    await context.setOffline(true);
    await page.goto("/privacy").catch(() => undefined);
    await expect(page.getByRole("heading", { name: "You're offline" })).toBeVisible();
    await expect(page.getByText("Nothing was sent while you were offline")).toBeVisible();
    await context.setOffline(false);
  });

  test("never caches API responses or private pages", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    await page.goto("/answers");
    const cached = await page.evaluate(async () => {
      const urls: string[] = [];
      for (const name of await caches.keys()) {
        const c = await caches.open(name);
        for (const req of await c.keys()) urls.push(new URL(req.url).pathname);
      }
      return urls;
    });
    expect(cached.some((u) => u.startsWith("/api/"))).toBe(false);
    expect(cached.some((u) => ["/inbox", "/home", "/answers", "/settings"].includes(u))).toBe(false);
    expect(cached).toContain("/offline.html");
  });

  test("Chrome reports zero installability errors (DevTools Protocol)", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(async () => { await navigator.serviceWorker.ready; });
    await page.reload();
    const cdp = await page.context().newCDPSession(page);
    const manifest = (await cdp.send("Page.getAppManifest")) as { errors: unknown[]; url: string };
    expect(manifest.url).toContain("/manifest.webmanifest");
    expect(manifest.errors).toEqual([]);
    await expect.poll(async () => ((await cdp.send("Page.getInstallabilityErrors")) as { installabilityErrors: unknown[] }).installabilityErrors, { timeout: 15_000 }).toEqual([]);
  });

  test("install card offers the native prompt when the browser supports it, and 'Not now' snoozes it", async ({ browser }) => {
    const ctx = await browser.newContext({ baseURL: BASE });
    await createAccount(ctx.request, "pwa");
    const page = await ctx.newPage();
    await page.goto("/home");
    await expect(page.getByRole("region", { name: "Install Lowkie" })).toHaveCount(0);
    // Simulate the browser's install offer (what Chrome/Edge/Samsung Internet send when criteria are met).
    await page.evaluate(() => {
      const e = new Event("beforeinstallprompt") as Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
      Object.assign(e, { prompt: async () => { (window as unknown as { __prompted: boolean }).__prompted = true; }, userChoice: Promise.resolve({ outcome: "accepted" }) });
      window.dispatchEvent(e);
    });
    const card = page.getByRole("region", { name: "Install Lowkie" });
    await card.getByRole("button", { name: "Install app" }).click();
    expect(await page.evaluate(() => (window as unknown as { __prompted?: boolean }).__prompted)).toBe(true);
    await page.evaluate(() => {
      const e = new Event("beforeinstallprompt") as Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
      Object.assign(e, { prompt: async () => undefined, userChoice: Promise.resolve({ outcome: "dismissed" }) });
      window.dispatchEvent(e);
    });
    await card.getByRole("button", { name: "Not now" }).click();
    await expect(card).toHaveCount(0);
    await page.reload();
    await page.evaluate(() => window.dispatchEvent(Object.assign(new Event("beforeinstallprompt"), { prompt: async () => undefined, userChoice: Promise.resolve({ outcome: "dismissed" }) })));
    await expect(page.getByRole("region", { name: "Install Lowkie" })).toHaveCount(0);
    await ctx.close();
  });

  test("iPhone users get Add to Home Screen instructions, not a fake install button", async ({ browser }) => {
    const ctx = await browser.newContext({ baseURL: BASE, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await createAccount(ctx.request, "ios");
    const page = await ctx.newPage();
    await page.goto("/home");
    const card = page.getByRole("region", { name: "Install Lowkie" });
    await expect(card.getByRole("button", { name: "Install app" })).toHaveCount(0);
    await card.getByRole("button", { name: "How to install" }).click();
    await expect(page.getByText("Add to Home Screen").first()).toBeVisible();
    await expect(page.getByText("Tap the Share button", { exact: false })).toBeVisible();
    await ctx.close();
  });
});
