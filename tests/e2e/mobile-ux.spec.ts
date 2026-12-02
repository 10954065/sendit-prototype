import { devices, expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { BASE, createAccount, grantRole, sendViaUi, stubNativeShare } from "./helpers";

/** A real touch swipe through Chrome's input pipeline (fires touchstart/move/end like a finger). */
async function swipe(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, steps = 8) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
  for (let i = 1; i <= steps; i++) {
    const x = from.x + ((to.x - from.x) * i) / steps;
    const y = from.y + ((to.y - from.y) * i) / steps;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}

async function photoFile() {
  const buffer = await sharp({ create: { width: 900, height: 1200, channels: 3, background: { r: 40, g: 120, b: 200 } } }).jpeg().toBuffer();
  return { name: "selfie.jpg", mimeType: "image/jpeg", buffer };
}

test("a post with a photo: the style dresses it, and the link page and preview show it", async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices["Pixel 7"], baseURL: BASE });
  await createAccount(ctx.request, "photo");
  const page = await ctx.newPage();
  await page.goto("/home");
  await page.getByTestId("post-input").fill("rate my fit 1 to 10 👀");
  await page.getByTestId("post-photo-input").setInputFiles(await photoFile());
  await expect(page.getByTestId("post-photo-selected")).toBeVisible();
  await expect(page.getByText("Pick a style. Your photo takes its look.")).toBeVisible();
  await page.getByTestId("theme-romantic").click();

  const uploaded = page.waitForResponse((r) => /\/api\/prompts\/[^/]+\/photo$/.test(r.url()) && r.request().method() === "POST");
  await page.getByTestId("post-create").click();
  expect((await uploaded).status()).toBe(200);
  await page.keyboard.press("Escape");
  const link = (await page.getByTestId("post-created").innerText()).match(/\/p\/([a-z0-9]+)/)?.[1];
  expect(link).toBeTruthy();

  const photo = await page.request.get(`/api/post-photo/${link}`);
  expect(photo.status()).toBe(200);
  expect(photo.headers()["content-type"]).toBe("image/webp");

  const friend = await browser.newPage({ ...devices["Pixel 7"], baseURL: BASE });
  await friend.goto(`/p/${link}`);
  await expect(friend.getByTestId("post-photo").locator("img")).toBeVisible();
  expect(await friend.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  await friend.close();

  await page.goto("/posts");
  await expect(page.getByTestId("post-thumb").first()).toBeVisible();
  await ctx.close();
});

test("inbox: sealed envelopes hide the text, tabs swipe, sheets drag closed, edge swipe goes back", async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices["Pixel 7"], baseURL: BASE });
  const owner = await createAccount(ctx.request, "swipe");
  const guest = await browser.newPage({ baseURL: BASE });
  await sendViaUi(guest, owner.username, "my secret text that must not show in the list");
  await expect(guest.getByTestId("send-success")).toBeVisible();
  await guest.close();

  const page = await ctx.newPage();
  await page.goto("/inbox");
  const tile = page.getByTestId("inbox-item").first();
  await expect(tile).toHaveAttribute("data-unread", "true");
  await expect(tile).toContainText("New message");
  expect(await page.locator("main").innerText()).not.toContain("my secret text");

  // Swipe the envelopes left: the next tab (Unread) becomes active; swipe right to go back.
  const box = (await tile.boundingBox())!;
  const y = box.y + box.height / 2;
  await swipe(page, { x: 330, y }, { x: 80, y });
  await expect(page.getByRole("button", { name: "Unread", exact: true })).toHaveAttribute("aria-pressed", "true");
  await swipe(page, { x: 80, y }, { x: 330, y });
  await expect(page.getByRole("button", { name: "All", exact: true })).toHaveAttribute("aria-pressed", "true");

  // Opening the envelope reveals the message.
  await page.getByTestId("inbox-item").first().click();
  await expect(page.getByTestId("message-body")).toHaveText("my secret text that must not show in the list");

  // Bottom sheets close when dragged down by their grab bar.
  await page.getByTestId("block-open").click();
  const grabber = page.locator("dialog[open]").getByTestId("sheet-grabber");
  await expect(grabber).toBeVisible();
  await page.waitForTimeout(400); // let the slide-up animation settle before measuring the grab bar
  const g = (await grabber.boundingBox())!;
  await swipe(page, { x: g.x + g.width / 2, y: g.y + 8 }, { x: g.x + g.width / 2, y: g.y + 158 });
  await expect(page.locator("dialog[open]")).toHaveCount(0);

  // Swiping in from the left edge goes back, like a native app.
  await swipe(page, { x: 4, y: 400 }, { x: 220, y: 410 });
  await expect(page).toHaveURL(/\/inbox$/);
  await ctx.close();
});

test("admin on a phone: slide-in sidebar opens from the menu or an edge swipe and closes with a swipe", async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices["Pixel 7"], baseURL: BASE });
  const admin = await createAccount(ctx.request, "adm");
  await grantRole(admin.id, "admin");
  const page = await ctx.newPage();
  await page.goto("/admin");
  const drawer = page.getByTestId("admin-drawer");
  const isOnScreen = async () => ((await drawer.boundingBox())?.x ?? -999) >= -1;

  // Menu button opens the sidebar; tapping a section navigates and closes it.
  await page.getByTestId("admin-menu").click();
  await expect.poll(isOnScreen).toBe(true);
  await drawer.getByRole("link", { name: /Reports/ }).click();
  await expect(page).toHaveURL(/\/admin\/reports$/);
  await expect.poll(isOnScreen).toBe(false);

  // Swipe in from the left edge to open, swipe left to close.
  await swipe(page, { x: 4, y: 450 }, { x: 200, y: 455 });
  await expect.poll(isOnScreen).toBe(true);
  await page.waitForTimeout(300);
  await swipe(page, { x: 250, y: 450 }, { x: 40, y: 455 });
  await expect.poll(isOnScreen).toBe(false);

  // No sideways overflow on any admin page at phone width.
  for (const path of ["/admin", "/admin/reports", "/admin/users", "/admin/appeals", "/admin/analytics", "/admin/settings", "/admin/audit"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBe(0);
  }
  await ctx.close();
});

test("one-tap sharing like NGL: story apps get the image via the phone's share menu, link copied", async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices["Pixel 7"], baseURL: BASE, permissions: ["clipboard-read", "clipboard-write"] });
  await stubNativeShare(ctx);
  const owner = await createAccount(ctx.request, "share");
  const page = await ctx.newPage();
  const shares = () => page.evaluate(() => (window as unknown as { __shares: Array<{ files?: Array<{ name: string; type: string; size: number }>; text?: string; url?: string }> }).__shares);
  let downloads = 0;
  page.on("download", () => downloads++);

  // Post share sheet: Instagram opens the share menu with the story image, no download, no guide.
  await page.goto("/home");
  await page.getByTestId("post-input").fill("rate my fit 1 to 10 👀");
  await page.getByTestId("post-create").click();
  await expect(page.getByTestId("share-instagram")).toBeVisible();
  await page.getByTestId("share-instagram").click();
  await expect.poll(async () => (await shares()).length).toBe(1);
  const [shared] = await shares();
  expect(shared?.files?.[0]?.type).toBe("image/png");
  expect(shared?.files?.[0]?.size).toBeGreaterThan(10_000);
  await expect(page.getByText(/Link copied 📋 In Instagram Stories, add it with the link sticker/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Post to Instagram Stories" })).toHaveCount(0);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/p\/[a-z0-9]+$/);
  await expect(page.getByTestId("share-sms")).toHaveAttribute("href", /^sms:\?&body=.*%2Fp%2F/);
  expect(downloads).toBe(0);
  await page.keyboard.press("Escape");

  // Link card: Snapchat gets a story image of the send-page prompt, link (with source tag) copied.
  await page.goto("/home");
  await page.waitForTimeout(1500); // the story image is prepared in the background
  await page.getByTestId("link-snapchat").click();
  // The navigation above loaded a fresh page, so the recorded shares start over.
  await expect.poll(async () => (await shares()).length).toBe(1);
  const linkShare = (await shares())[0];
  expect(linkShare?.files?.[0]?.name).toBe("lowkie-link.png");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(new RegExp(`/(s|send)/.+src=snapchat`));
  await expect(page.getByTestId("link-sms")).toHaveAttribute("href", new RegExp(`^sms:.*${owner.username}|^sms:.*%2Fs%2F`));
  expect(downloads).toBe(0);
  await ctx.close();
});
