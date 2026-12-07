import { expect, test } from "@playwright/test";
import { BASE, createAccount, db, sendViaUi } from "./helpers";

test.describe("security", () => {
  test("users cannot read or modify another user's inbox via the API", async ({ browser }) => {
    const ownerCtx = await browser.newContext({ baseURL: BASE });
    const intruderCtx = await browser.newContext({ baseURL: BASE });
    const owner = await createAccount(ownerCtx.request, "owner");
    await createAccount(intruderCtx.request, "intruder");
    const guest = await browser.newPage({ baseURL: BASE });
    await sendViaUi(guest, owner.username, "private to owner");
    await expect(guest.getByTestId("send-success")).toBeVisible();
    const { rows } = await db.query<{ id: string }>("SELECT id FROM messages WHERE recipient_id = $1", [owner.id]);
    const id = rows[0]!.id;
    const h = { Origin: BASE };
    expect((await intruderCtx.request.get(`/api/inbox/${id}`)).status()).toBe(404);
    expect((await intruderCtx.request.patch(`/api/inbox/${id}`, { data: { action: "archive" }, headers: h })).status()).toBe(404);
    expect((await intruderCtx.request.delete(`/api/inbox/${id}`, { headers: h })).status()).toBe(404);
    expect((await intruderCtx.request.post(`/api/inbox/${id}/block`, { headers: h })).status()).toBe(404);
    expect((await intruderCtx.request.post("/api/answers", { data: { messageId: id, body: "x", theme: "gradient", showCta: true, visibility: "public" }, headers: h })).status()).toBe(404);
    expect((await intruderCtx.request.post("/api/ai/reply", { data: { messageId: id, style: "funny" }, headers: h })).status()).toBe(404);
    const page = await intruderCtx.newPage();
    await page.goto(`/inbox/${id}`);
    // Streaming pages render the 404 UI (with noindex); the message is never sent to the intruder.
    await expect(page.getByText("This page is being very lowkie.")).toBeVisible();
    expect(await page.content()).not.toContain("private to owner");
    const owned = await ownerCtx.request.get(`/api/inbox/${id}`);
    const body = await owned.json();
    expect(body.data.body).toBe("private to owner");
    expect(JSON.stringify(body)).not.toMatch(/sender|ipHash|nonce/i);
    await Promise.all([ownerCtx.close(), intruderCtx.close(), guest.close()]);
  });

  test("unauthenticated requests are rejected and protected pages redirect", async ({ page, request }) => {
    expect((await request.get("/api/inbox")).status()).toBe(401);
    expect((await request.post("/api/answers", { data: {}, headers: { Origin: BASE } })).status()).toBe(401);
    expect((await request.post("/api/ai/questions", { data: { category: "funny" }, headers: { Origin: BASE } })).status()).toBe(401);
    expect((await request.get("/api/account/export")).status()).toBe(401);
    await page.goto("/inbox");
    await expect(page).toHaveURL(/\/login\?next=%2Finbox/);
  });

  test("cross-site (CSRF) mutations are blocked", async ({ browser }) => {
    const ctx = await browser.newContext({ baseURL: BASE });
    await createAccount(ctx.request, "csrf");
    const res = await ctx.request.patch("/api/profile", { data: { bio: "pwned" }, headers: { Origin: "https://evil.example" } });
    expect(res.status()).toBe(403);
    const send = await ctx.request.post("/api/messages", { data: {}, headers: { Origin: "https://evil.example" } });
    expect(send.status()).toBe(403);
    await ctx.close();
  });

  test("message submission rejects forged tokens, honeypots and oversize input; content renders as text", async ({ browser, request }) => {
    const ctx = await browser.newContext({ baseURL: BASE });
    const owner = await createAccount(ctx.request, "xss");
    const h = { Origin: BASE };
    const forged = await request.post("/api/messages", { data: { username: owner.username, body: "hi", clientNonce: "abcdefghijklmnopqrst", composeToken: "1700000000000.x.deadbeef" }, headers: h });
    expect(forged.status()).toBe(400);
    const honey = await request.post("/api/messages", { data: { username: owner.username, body: "hi", clientNonce: "abcdefghijklmnopqrsu", composeToken: "1.2.3", website: "spam" }, headers: h });
    expect(honey.status()).toBe(422);
    const big = await request.post("/api/messages", { data: { username: owner.username, body: "x".repeat(5000), clientNonce: "abcdefghijklmnopqrsv", composeToken: "1.2.3" }, headers: h });
    expect(big.status()).toBe(422);

    const guest = await browser.newPage({ baseURL: BASE });
    const payload = `<img src=x onerror="window.__xss=1"><script>window.__xss=1</script>`;
    await sendViaUi(guest, owner.username, payload);
    await expect(guest.getByTestId("send-success")).toBeVisible();
    const page = await ctx.newPage();
    await page.goto("/inbox");
    await page.getByTestId("inbox-item").first().click();
    await expect(page.getByTestId("message-body")).toHaveText(payload);
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
    await Promise.all([ctx.close(), guest.close()]);
  });

  test("security headers and CSP are set", async ({ request }) => {
    const res = await request.get("/");
    const h = res.headers();
    expect(h["content-security-policy"]).toMatch(/script-src 'self' 'nonce-/);
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    const api = await request.get("/api/health");
    expect(api.headers()["cache-control"]).toContain("no-store");
  });

  test("uploads are type-checked by content and re-encoded", async ({ browser }) => {
    const ctx = await browser.newContext({ baseURL: BASE });
    const u = await createAccount(ctx.request, "upl");
    const bad = await ctx.request.post("/api/profile/avatar", { multipart: { avatar: { name: "evil.png", mimeType: "image/png", buffer: Buffer.from("<svg onload=alert(1)>") } }, headers: { Origin: BASE } });
    expect(bad.status()).toBe(415);
    const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
    const good = await ctx.request.post("/api/profile/avatar", { multipart: { avatar: { name: "a.png", mimeType: "image/png", buffer: png } }, headers: { Origin: BASE } });
    expect(good.ok(), await good.text()).toBeTruthy();
    const img = await ctx.request.get(`/api/avatar/${u.id}`);
    expect(img.headers()["content-type"]).toBe("image/webp");
    await ctx.close();
  });

  test("send links give the phone an anonymous, httpOnly rate-limit ID (and keep it)", async ({ browser }) => {
    const ownerCtx = await browser.newContext({ baseURL: BASE });
    const owner = await createAccount(ownerCtx.request, "devid");
    const ctx = await browser.newContext({ baseURL: BASE });
    const page = await ctx.newPage();
    await page.goto(`/send/${owner.username}`);
    const first = (await ctx.cookies()).find((c) => c.name === "lowkie_did");
    expect(first?.value).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(first?.httpOnly).toBe(true);
    expect(first?.sameSite).toBe("Lax");
    await page.reload();
    expect((await ctx.cookies()).find((c) => c.name === "lowkie_did")?.value).toBe(first?.value);
    // App pages don't hand one out.
    const other = await browser.newContext({ baseURL: BASE });
    await (await other.newPage()).goto("/login");
    expect((await other.cookies()).some((c) => c.name === "lowkie_did")).toBe(false);
    await Promise.all([ownerCtx.close(), ctx.close(), other.close()]);
  });

  test("cron endpoint requires the secret", async ({ request }) => {
    expect((await request.get("/api/cron/cleanup")).status()).toBe(401);
    expect((await request.get("/api/cron/cleanup", { headers: { Authorization: "Bearer wrong" } })).status()).toBe(401);
    expect((await request.get("/api/cron/cleanup", { headers: { Authorization: "Bearer e2e-cron" } })).ok()).toBeTruthy();
  });

  test("offline send never pretends to succeed and retry works", async ({ browser }) => {
    const ownerCtx = await browser.newContext({ baseURL: BASE });
    const owner = await createAccount(ownerCtx.request, "offl");
    const ctx = await browser.newContext({ baseURL: BASE });
    const page = await ctx.newPage();
    await page.goto(`/send/${owner.username}`);
    await page.getByTestId("send-input").fill("sent while offline");
    await page.waitForTimeout(1600);
    await ctx.setOffline(true);
    await page.getByTestId("send-submit").click();
    await expect(page.getByTestId("send-error")).toContainText("NOT sent");
    await expect(page.getByTestId("send-input")).toHaveValue("sent while offline");
    await ctx.setOffline(false);
    await page.getByRole("button", { name: "Retry" }).click();
    await expect(page.getByTestId("send-success")).toBeVisible();
    const { rows } = await db.query("SELECT 1 FROM messages WHERE recipient_id = $1", [owner.id]);
    expect(rows).toHaveLength(1);
    await Promise.all([ownerCtx.close(), ctx.close()]);
  });
});
