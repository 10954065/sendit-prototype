import { readFile } from "node:fs/promises";
import { devices, expect, test, type BrowserContext, type Page } from "@playwright/test";
import { BASE, createAccount, db, findMessage, grantRole, pngSize, sendViaUi, stubNativeShare, uid } from "./helpers";

test.describe.configure({ mode: "serial" });

const phone = devices["Pixel 7"];
let alice: BrowserContext;
let alicePage: Page;
let aliceUsername = "";
let aliceId = "";
let guest: BrowserContext;
let bob: BrowserContext;
let bobAccount: Awaited<ReturnType<typeof createAccount>>;
let guestMessageText = "";

test.beforeAll(async ({ browser }) => {
  alice = await browser.newContext({ ...phone, baseURL: BASE, acceptDownloads: true });
  await stubNativeShare(alice);
  alicePage = await alice.newPage();
  guest = await browser.newContext({ ...phone, baseURL: BASE });
  bob = await browser.newContext({ ...phone, baseURL: BASE });
});

test.afterAll(async () => {
  await Promise.all([alice?.close(), guest?.close(), bob?.close()]);
});

test("1 to 3. register, onboard and get a personal anonymous link", async () => {
  const page = alicePage;
  aliceUsername = uid("alice");
  await page.goto("/register");
  await page.locator("input[name=name]").fill("Alice Asante");
  await page.locator("input[name=email]").fill(`${aliceUsername}@e2e.test`);
  await page.locator("input[name=password]").fill("lowkie12345");
  await page.locator("input[name=acceptTerms]").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/onboarding/);
  await page.getByLabel("Username").fill(aliceUsername);
  await expect(page.getByText("Available!").first()).toBeVisible();
  await page.getByRole("button", { name: "Create my link" }).click();
  await expect(page.getByRole("heading", { name: "Your link is live" })).toBeVisible();
  await expect(page.getByTestId("my-link")).toContainText(`/send/${aliceUsername}`);
  const row = await db.query<{ user_id: string }>("SELECT user_id FROM profiles WHERE username = $1", [aliceUsername]);
  aliceId = row.rows[0]!.user_id;
});

test("4 to 7. a guest in another browser sends a message; it arrives without sender identity", async () => {
  const gp = await guest.newPage();
  guestMessageText = `what's your comfort food? ${uid("g")}`;
  await sendViaUi(gp, aliceUsername, guestMessageText);
  await expect(gp.getByTestId("send-success")).toBeVisible();
  await expect(gp.getByTestId("viral-cta")).toHaveAttribute("href", `/register?ref=${aliceUsername}`);

  await alicePage.goto("/inbox");
  // The inbox shows sealed envelopes only: the text appears once the message is opened.
  await expect(alicePage.getByTestId("inbox-item").first()).toBeVisible();
  expect(await alicePage.locator("main").innerText()).not.toContain(guestMessageText);
  const item = await findMessage(alicePage, guestMessageText);
  await expect(item).toHaveAttribute("data-unread", "true");
  await item.click();
  await expect(alicePage.getByTestId("message-body")).toHaveText(guestMessageText);
  const html = await alicePage.content();
  expect(html).not.toMatch(/ip_hash|ipHash|sender_user_id|senderUserId|127\.0\.0\.1/);
  await expect(alicePage.getByText("From: someone lowkie")).toBeVisible();
});

test("8 to 12. a registered sender chooses Anonymous Forever (default) and then Reveal-Eligible with explicit consent", async () => {
  bobAccount = await createAccount(bob.request, "bob");
  const bp = await bob.newPage();
  await bp.goto(`/send/${aliceUsername}`);
  await expect(bp.getByTestId("consent-anonymous")).toBeChecked();
  await bp.getByTestId("consent-reveal").check();
  await expect(bp.getByTestId("reveal-explainer")).toContainText("Nothing is revealed today");
  await bp.getByTestId("send-input").fill("reveal attempt without ticking");
  await bp.waitForTimeout(1600);
  await bp.getByTestId("send-submit").click();
  await expect(bp.getByTestId("send-error")).toContainText("confirm");

  await sendViaUi(bp, aliceUsername, `bob anonymous ${uid("a")}`);
  await expect(bp.getByTestId("send-success")).toBeVisible();
  await sendViaUi(bp, aliceUsername, `bob reveal eligible ${uid("r")}`, { reveal: true });
  await expect(bp.getByTestId("send-success")).toBeVisible();

  const consents = await db.query<{ choice: string; explicit: boolean; consent_version: string }>(
    "SELECT choice, explicit, consent_version FROM message_consent_records WHERE sender_user_id = $1 ORDER BY consented_at",
    [bobAccount.id],
  );
  expect(consents.rows.map((r) => r.choice)).toEqual(["anonymous_forever", "reveal_eligible"]);
  expect(consents.rows[1]).toMatchObject({ explicit: true });
  expect(consents.rows[1]!.consent_version).toMatch(/v\d/);
  // 10. Anonymous Forever can never become reveal-eligible (DB-enforced).
  await expect(db.query("UPDATE message_consent_records SET choice = 'reveal_eligible', explicit = true WHERE sender_user_id = $1 AND choice = 'anonymous_forever'", [bobAccount.id])).rejects.toThrow(/immutable/);
});

test("13. there is no payment or identity-reveal functionality in V1", async () => {
  const reveal = await findMessage(alicePage, "bob reveal eligible");
  await reveal.click();
  await expect(alicePage.getByTestId("message-body")).toBeVisible();
  const text = (await alicePage.locator("main").innerText()).toLowerCase();
  for (const word of ["reveal sender", "unmask", "who sent", "pay", "purchase", "buy", "unlock"]) expect(text).not.toContain(word);
  expect(text).not.toContain(bobAccount.username);
});

test("14 to 21. answer, theme, generate a 1080×1920 card, download, native share and WhatsApp", async () => {
  const page = alicePage;
  await (await findMessage(page, guestMessageText)).click();
  await page.getByTestId("answer-input").fill("Waakye with extra shito, no debate 🔥");
  // The message page has two style pickers (share-as-is and answer); use the answer one.
  const answerStudio = page.locator("section#answer");
  await answerStudio.getByTestId("theme-dark").click();
  await expect(answerStudio.getByTestId("theme-dark")).toHaveAttribute("aria-checked", "true");
  await page.getByRole("radio", { name: /Public on profile/ }).click();
  await page.getByTestId("create-story").click();

  const canvas = page.getByTestId("story-canvas");
  await expect(canvas).toHaveJSProperty("width", 1080);
  await expect(canvas).toHaveJSProperty("height", 1920);

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("share-download").click()]);
  expect(download.suggestedFilename()).toMatch(/^lowkie-answer-.*\.png$/);
  const file = await download.path();
  expect(pngSize(await readFile(file))).toEqual({ width: 1080, height: 1920 });

  await page.getByTestId("share-native").click();
  const shares = await page.evaluate(() => (window as unknown as { __shares: Array<{ files?: Array<{ type: string; size: number }> }> }).__shares);
  expect(shares.at(-1)?.files?.[0]).toMatchObject({ type: "image/png" });
  expect(shares.at(-1)?.files?.[0]?.size).toBeGreaterThan(50_000);

  const wa = page.getByTestId("share-whatsapp");
  const href = await wa.getAttribute("href");
  expect(href).toMatch(/^https:\/\/wa\.me\/\?text=/);
  expect(decodeURIComponent(href!)).toContain("/answers/");

  const shareRows = await db.query<{ channel: string }>("SELECT channel FROM answer_shares WHERE user_id = $1", [aliceId]);
  expect(shareRows.rows.map((r) => r.channel)).toEqual(expect.arrayContaining(["download", "native"]));
  await page.keyboard.press("Escape");
});

test("22. share a profile; public answer page renders with OG metadata", async () => {
  const page = alicePage;
  await page.goto(`/u/${aliceUsername}`);
  await expect(page.getByTestId("answer-card")).toContainText("Waakye");
  await page.getByTestId("share-profile").click();
  const shares = await page.evaluate(() => (window as unknown as { __shares: Array<{ url?: string }> }).__shares);
  expect(shares.at(-1)?.url).toContain(`/u/${aliceUsername}`);

  const anon = await guest.newPage();
  await anon.goto(`/u/${aliceUsername}`);
  await anon.getByRole("link", { name: "Open" }).first().click();
  await expect(anon).toHaveURL(/\/answers\//);
  await expect(anon.locator('meta[property="og:image"]')).toHaveAttribute("content", /opengraph-image/);
  const og = await anon.request.get(`${anon.url()}/opengraph-image`);
  expect(og.headers()["content-type"]).toContain("image/png");

  // Link previews for the send link and the site itself are full-size, branded PNGs.
  await anon.goto(`/send/${aliceUsername}`);
  const sendImage = await anon.locator('meta[property="og:image"]').getAttribute("content");
  expect(sendImage).toContain(`/u/${aliceUsername}/opengraph-image`);
  await expect(anon.locator('meta[name="twitter:image"]')).toHaveAttribute("content", /opengraph-image/);
  for (const url of [sendImage!, "/api/og/site"]) {
    const res = await anon.request.get(url);
    expect(res.headers()["content-type"]).toContain("image/png");
    expect(pngSize(await res.body())).toEqual({ width: 1200, height: 630 });
  }
  await anon.goto("/");
  await expect(anon.locator('meta[property="og:image"]')).toHaveAttribute("content", /\/api\/og\/site$/);
});

test("23 to 24. on-device idea generator (no AI) and AI reply suggestions", async () => {
  const page = alicePage;
  await page.goto("/home");
  // Ideas are generated on the device: no request reaches the AI endpoints.
  const aiCalls: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/api/ai/questions") || r.url().includes("/api/ai/starters")) aiCalls.push(r.url()); });
  await page.getByTestId("idea-topic").fill("afrobeats");
  await page.getByTestId("ai-generate").click();
  await expect(page.getByTestId("ai-results").locator("li")).toHaveCount(5);
  await expect(page.getByTestId("idea-heading")).toHaveText(/Ideas about afrobeats/i);
  const first = await page.getByTestId("ai-results").locator("li p").allInnerTexts();
  await page.getByTestId("ai-generate").click();
  await expect(page.getByTestId("ai-results").locator("li p").first()).not.toHaveText(first[0]!);
  const second = await page.getByTestId("ai-results").locator("li p").allInnerTexts();
  expect(second.filter((s) => first.includes(s))).toHaveLength(0);
  await page.getByTestId("idea-topic").fill("send nudes");
  await page.getByTestId("ai-generate").click();
  await expect(page.getByTestId("idea-error")).toBeVisible();
  await page.getByTestId("idea-surprise").click();
  await expect(page.getByTestId("ai-results").locator("li")).toHaveCount(5);
  const idea = (await page.getByTestId("ai-results").locator("li p").first().innerText()).trim();
  await page.getByTestId("ai-post-this").first().click();
  await expect(page.getByTestId("post-input")).toHaveValue(idea);
  expect(aiCalls).toEqual([]);

  await (await findMessage(page, "bob anonymous")).click();
  await page.getByTestId("ai-suggest").click();
  await page.getByTestId("ai-suggestions").getByRole("button").first().click();
  await expect(page.getByTestId("answer-input")).toHaveValue("Mock reply one 😌");
  await page.getByTestId("answer-input").fill("Mock reply one 😌 but edited by me");
  await expect(page.getByTestId("answer-input")).toHaveValue(/edited by me/);
  const usage = await db.query<{ feature: string; status: string }>("SELECT feature, status FROM ai_usage_logs WHERE user_id = $1", [aliceId]);
  // Reply suggestions use AI; idea generation does not, so it never appears in the AI usage log.
  expect(usage.rows).toEqual(expect.arrayContaining([{ feature: "reply", status: "ok" }]));
  expect(usage.rows.some((r) => r.feature === "questions" || r.feature === "starters")).toBe(false);
});

test("25. report a message and resolve it as staff", async () => {
  const page = alicePage;
  const gp = await guest.newPage();
  const nasty = `you're so ugly ${uid("x")}`;
  await sendViaUi(gp, aliceUsername, nasty);
  await expect(gp.getByTestId("send-success")).toBeVisible();

  await page.goto("/inbox");
  await page.getByTestId("inbox-item").first().click();
  await page.getByRole("button", { name: "Show message" }).click();
  await expect(page.getByTestId("message-body")).toHaveText(nasty);
  await page.getByTestId("report-open").click();
  await page.getByRole("radio", { name: "Harassment" }).click();
  await page.getByTestId("report-submit").click();
  await expect(page.getByText("our safety team will review")).toBeVisible();

  await grantRole(aliceId, "moderator");
  await page.goto("/admin/reports");
  await page.getByRole("link").filter({ hasText: nasty }).first().click();
  await page.getByLabel("Note (recorded in audit log)").fill("Harassment, removed");
  await page.getByTestId("resolve-report").click();
  await expect(page).toHaveURL(/\/admin\/reports$/);
  const status = await db.query<{ status: string }>("SELECT status FROM messages WHERE body = $1", [nasty]);
  expect(status.rows[0]?.status).toBe("removed");
});

test("26. block a guest sender; their messages are silently dropped", async () => {
  const page = alicePage;
  await (await findMessage(page, guestMessageText)).click();
  await page.getByTestId("block-open").click();
  await page.getByTestId("confirm-action").click();
  await expect(page.getByText("Blocked.")).toBeVisible();

  const gp = await guest.newPage();
  const dropped = `after block ${uid("b")}`;
  await sendViaUi(gp, aliceUsername, dropped);
  // No "you are blocked" signal (that would leak who shares a network), but nothing is delivered.
  await expect(gp.getByTestId("send-success")).toBeVisible();
  expect((await db.query("SELECT 1 FROM messages WHERE body = $1", [dropped])).rows).toHaveLength(0);
  // Registered senders on the same network are not collaterally blocked.
  const bp = await bob.newPage();
  await sendViaUi(bp, aliceUsername, `bob after block ${uid("c")}`);
  await expect(bp.getByTestId("send-success")).toBeVisible();
});

test("27. admin pages and APIs are protected", async ({ browser }) => {
  const bp = await bob.newPage();
  await bp.goto("/admin");
  await expect(bp).toHaveURL(/\/home/);
  expect((await bob.request.get("/api/admin/users")).status()).toBe(403);
  expect((await bob.request.put("/api/admin/settings", { data: { maintenanceMode: true }, headers: { Origin: BASE } })).status()).toBe(403);
  const anon = await browser.newContext({ baseURL: BASE });
  expect((await anon.request.get("/api/admin/users")).status()).toBe(401);
  await anon.close();
  // A moderator cannot open admin-only settings or perform sender lookups.
  expect((await alice.request.get("/api/admin/settings")).status()).toBe(403);
  const msg = await db.query<{ id: string }>("SELECT id FROM messages WHERE recipient_id = $1 LIMIT 1", [aliceId]);
  expect((await alice.request.post("/api/admin/sender-lookup", { data: { messageId: msg.rows[0]!.id, justification: "x".repeat(40) }, headers: { Origin: BASE } })).status()).toBe(403);
  await grantRole(aliceId, "admin");
  await alicePage.goto("/admin");
  await expect(alicePage.getByRole("heading", { name: "Overview" })).toBeVisible();
});

test("30. mobile bottom navigation reaches every primary destination", async () => {
  const page = alicePage;
  await page.goto("/home");
  const nav = page.getByRole("navigation", { name: "Primary" });
  for (const [label, path] of [["Inbox", "/inbox"], ["Discover", "/answers"], ["Alerts", "/notifications"], ["Me", "/me"], ["Home", "/home"]] as const) {
    await nav.getByRole("link", { name: new RegExp(`^${label}`) }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
  }
});
