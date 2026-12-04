import { devices, expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { BASE, createAccount, grantRole, pngSize, sendViaUi, stubNativeShare } from "./helpers";

/** Stands in for snapchat.com so tests can see exactly where the Snapchat button goes. */
const SNAPCHAT = /^https:\/\/(www\.)?snapchat\.com\/.*/;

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

  // Swiping in from the left edge goes back, like a native app. Start beside the message card:
  // swipes that begin on a sideways-scrolling row (the action chips) are left to that row.
  const card = (await page.getByTestId("message-body").boundingBox())!;
  const edgeY = card.y + card.height / 2;
  await swipe(page, { x: 4, y: edgeY }, { x: 220, y: edgeY + 10 });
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
  await expect(page.getByText(/Link copied 📋 In Instagram Stories, add it as a link sticker/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Post to Instagram Stories" })).toHaveCount(0);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/p\/[a-z0-9]+$/);
  await expect(page.getByTestId("share-sms")).toHaveAttribute("href", /^sms:\?&body=.*%2Fp%2F/);
  expect(downloads).toBe(0);
  await page.keyboard.press("Escape");

  // Link card: a preview of the link, then Instagram gets a story image of the prompt, link copied.
  await page.goto("/home");
  await expect(page.getByTestId("link-preview")).toContainText(`Send @${owner.username} an anonymous message`);
  await page.waitForTimeout(1500); // the story image is prepared in the background
  await page.getByTestId("link-instagram").click();
  // The navigation above loaded a fresh page, so the recorded shares start over.
  await expect.poll(async () => (await shares()).length).toBe(1);
  const linkShare = (await shares())[0];
  expect(linkShare?.files?.[0]?.name).toBe("lowkie-link.png");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/(s|send)\/.+src=instagram/);
  await expect(page.getByTestId("link-sms")).toHaveAttribute("href", new RegExp(`^sms:.*${owner.username}|^sms:.*%2Fs%2F`));
  await expect(page.getByTestId("link-telegram")).toHaveAttribute("href", /^https:\/\/t\.me\/share\/url\?url=/);
  expect(downloads).toBe(0);

  // Snapchat works like sharing from X: its camera opens with the link attached (Creative Kit web link).
  await ctx.route(SNAPCHAT, (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<title>Snapchat</title>" }));
  await page.getByTestId("link-snapchat").click();
  await page.waitForURL(/snapchat\.com\/scan/);
  const attached = new URL(page.url()).searchParams.get("attachmentUrl") ?? "";
  expect(attached.endsWith(`/send/${owner.username}?src=snapchat`)).toBe(true);
  await ctx.close();
});

test("share a reply without answering: with link or reply only, over a camera photo", async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices["Pixel 7"], baseURL: BASE, permissions: ["clipboard-read", "clipboard-write"] });
  await stubNativeShare(ctx);
  await createAccount(ctx.request, "rshare");
  const page = await ctx.newPage();
  const post = await page.request.post("/api/prompts", { data: { text: "confession time 🤫 tell me your deepest secret", theme: "romantic" }, headers: { Origin: BASE } });
  const code = ((await post.json()) as { data: { code: string } }).data.code;

  const friend = await browser.newPage({ ...devices["Pixel 7"], baseURL: BASE });
  await friend.goto(`/p/${code}`);
  await friend.getByTestId("send-input").fill("i still sleep with my childhood teddy bear 🧸");
  await friend.waitForTimeout(1600);
  await friend.getByTestId("send-submit").click();
  await expect(friend.getByTestId("send-success")).toBeVisible();
  await friend.close();

  await page.goto("/inbox");
  await page.getByTestId("inbox-item").first().click();
  const studio = page.getByTestId("reply-share-studio");
  await expect(studio).toBeVisible();

  // "With my link" (default): the reply gets its own public page, previewed before sharing.
  await studio.getByTestId("reply-share").click();
  await expect(page.getByTestId("share-whatsapp")).toHaveAttribute("href", /%2Fr%2F[a-z0-9]{8}/);
  const preview = page.locator("dialog[open]").getByTestId("link-preview");
  await expect(preview).toContainText("i still sleep with my childhood teddy bear");
  await expect(preview.locator("img")).toHaveAttribute("src", /^\/api\/og\/reply\/[a-z0-9]{8}$/);
  const whatsappHref = decodeURIComponent((await page.getByTestId("share-whatsapp").getAttribute("href")) ?? "");
  const replyLink = whatsappHref.match(/https?:\/\/\S+\/r\/[a-z0-9]{8}/)?.[0] ?? "";
  expect(replyLink).not.toBe("");
  const replyPath = new URL(replyLink).pathname;
  await page.locator("dialog[open]").getByRole("button", { name: "Close" }).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(studio.getByTestId("reply-public-link")).toContainText("/r/");

  // Whoever taps the link reads the reply (no account needed) and can answer the same post.
  const reader = await browser.newPage({ ...devices["Pixel 7"], baseURL: BASE });
  await reader.goto(replyPath);
  await expect(reader.getByTestId("shared-reply-body")).toHaveText("i still sleep with my childhood teddy bear 🧸");
  await expect(reader.getByTestId("shared-reply-answer")).toHaveAttribute("href", `/p/${code}?src=reply`);
  expect(await reader.locator('meta[property="og:site_name"]').getAttribute("content")).toBe("Lowkie");
  const sticker = new URL((await reader.locator('meta[property="snapchat:sticker"]').getAttribute("content")) ?? "");
  const stickerRes = await reader.request.get(sticker.pathname);
  expect(stickerRes.headers()["content-type"]).toContain("image/png");
  // Big enough to fill most of the phone screen on Snapchat (it draws stickers at pixel size).
  expect(pngSize(await stickerRes.body())).toEqual({ width: 1080, height: 1080 });
  const ogRes = await reader.request.get(replyPath.replace("/r/", "/api/og/reply/"));
  expect(pngSize(await ogRes.body())).toEqual({ width: 1200, height: 630 });

  // Snapchat: camera with the reply card (in the style picked) and its link attached, like sharing from X.
  await ctx.route(SNAPCHAT, (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<title>Snapchat</title>" }));
  await studio.getByTestId("theme-romantic").click();
  await studio.getByTestId("reply-share").click();
  await page.getByTestId("share-snapchat").click();
  await page.waitForURL(/snapchat\.com\/scan/);
  const attachment = new URL(page.url()).searchParams.get("attachmentUrl") ?? "";
  expect(attachment).toBe(`${replyLink}?t=romantic`);
  await reader.goto(new URL(attachment).pathname + new URL(attachment).search);
  expect(await reader.locator('meta[property="snapchat:sticker"]').getAttribute("content")).toMatch(/\/api\/sticker\/reply\/[a-z0-9]{8}\?t=romantic$/);
  await page.goBack();
  // React may briefly hold a hidden copy of the streamed page while swapping it in; wait for it to settle.
  await expect(studio).toHaveCount(1);
  await expect(studio).toBeVisible();

  // Turning the link off: the page stops showing the reply.
  await studio.getByTestId("reply-unshare").click();
  await expect(studio.getByTestId("reply-public-link")).toHaveCount(0);
  const gone = await reader.goto(replyPath);
  expect(gone?.status()).toBe(404);
  await reader.close();

  // "Reply only" over a photo from the camera, then one tap to Instagram. No link anywhere.
  await page.evaluate(() => navigator.clipboard.writeText("untouched"));
  await studio.getByTestId("reply-mode-reply").click();
  const photo = await sharp({ create: { width: 1200, height: 1600, channels: 3, background: { r: 20, g: 160, b: 120 } } }).jpeg().toBuffer();
  await studio.getByTestId("reply-camera-input").setInputFiles({ name: "camera.jpg", mimeType: "image/jpeg", buffer: photo });
  await expect(studio.getByTestId("reply-photo-remove")).toBeVisible();
  const box = (await studio.getByTestId("reply-preview").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.3);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.75, { steps: 5 });
  await page.mouse.up();
  await studio.getByTestId("reply-share").click();
  await page.getByTestId("share-instagram").click();
  const shares = await page.evaluate(() => (window as unknown as { __shares: Array<{ files?: Array<{ type: string; size: number }> }> }).__shares);
  expect(shares.at(-1)?.files?.[0]?.type).toBe("image/png");
  expect(shares.at(-1)?.files?.[0]?.size).toBeGreaterThan(50_000);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("untouched");
  await expect(page.getByText(/Sent to your share menu/)).toBeVisible();
  const whatsapp = decodeURIComponent((await page.getByTestId("share-whatsapp").getAttribute("href")) ?? "");
  expect(whatsapp).toContain("i still sleep with my childhood teddy bear");
  expect(whatsapp).not.toMatch(/https?:\/\/\S+\/(r|p|send)\//);
  await expect(page.getByTestId("share-facebook")).toHaveCount(0);
  await ctx.close();
});
