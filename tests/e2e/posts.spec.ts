import { readFile } from "node:fs/promises";
import { devices, expect, test } from "@playwright/test";
import { BASE, createAccount, db, pngSize } from "./helpers";

test("post a prompt, share its link, and receive anonymous replies tagged with it", async ({ browser }) => {
  const ownerCtx = await browser.newContext({ ...devices["Pixel 7"], baseURL: BASE, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] });
  const owner = await createAccount(ownerCtx.request, "poster");
  const page = await ownerCtx.newPage();

  // 1. Write a post (quick chip), see the live card, create it.
  await page.goto("/home");
  await page.getByRole("button", { name: "confession time 🤫 tell me your deepest secret" }).click();
  await expect(page.getByTestId("post-input")).toHaveValue("confession time 🤫 tell me your deepest secret");
  await page.getByTestId("post-create").click();

  // 2. The share sheet has a 1080×1920 image and the post's own link.
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("share-download").click()]);
  expect(pngSize(await readFile(await download.path()))).toEqual({ width: 1080, height: 1920 });
  const wa = decodeURIComponent((await page.getByTestId("share-whatsapp").getAttribute("href")) ?? "");
  expect(wa).toContain("confession time 🤫 tell me your deepest secret");
  const link = wa.match(/https?:\/\/\S+\/p\/[a-z0-9]+/)?.[0];
  expect(link).toBeTruthy();
  // Brand tiles: every network is offered with its logo; Instagram saves the image and shows its guide.
  for (const id of ["share-whatsapp", "share-instagram", "share-snapchat", "share-tiktok", "share-x", "share-facebook"]) {
    await expect(page.getByTestId(id).locator("svg path")).toHaveCount(1);
  }
  const [igSave] = await Promise.all([page.waitForEvent("download"), page.getByTestId("share-instagram").click()]);
  expect(igSave.suggestedFilename()).toMatch(/^lowkie-post-.*\.png$/);
  await expect(page.getByRole("heading", { name: "Post to Instagram Stories" })).toBeVisible();
  await expect(page.getByText("Image saved and link copied")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("post-created")).toBeVisible();

  // Link card tiles copy the link with app-specific, honest instructions.
  await page.getByTestId("link-instagram").click();
  await expect(page.getByText("Link copied. In Instagram, paste it in your bio")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/(s|send)\/.+src=instagram/);

  // 3. Link previews (WhatsApp etc.) get a real image for the post.
  const og = await page.request.get(`/api/og/prompt/${link!.split("/p/")[1]}`);
  expect(og.headers()["content-type"]).toContain("image/png");

  // 4. A friend opens the link (no account) and replies to *that* post.
  const friend = await browser.newContext({ ...devices["Pixel 7"], baseURL: BASE });
  const fp = await friend.newPage();
  await fp.goto(link!.replace(/^https?:\/\/[^/]+/, ""));
  await expect(fp).toHaveURL(/\/send\/.+\?p=/);
  await expect(fp.getByTestId("send-headline")).toHaveText("confession time 🤫 tell me your deepest secret");
  await expect(fp.locator('meta[property="og:image"]')).toHaveAttribute("content", /\/api\/og\/prompt\//);
  await fp.getByTestId("send-input").fill("i cried at a disney movie last week");
  await fp.waitForTimeout(1600);
  await fp.getByTestId("send-submit").click();
  await expect(fp.getByTestId("send-success")).toBeVisible();

  // 5. The reply lands in the owner's inbox, tagged with the post, and filterable.
  await page.goto("/inbox");
  const item = page.getByTestId("inbox-item").filter({ hasText: "disney" });
  await expect(item.getByTestId("inbox-item-post")).toContainText("confession time");
  await item.click();
  await expect(page.getByTestId("message-post")).toContainText("confession time");

  await page.goto("/posts");
  await expect(page.getByTestId("post-replies").first()).toHaveText("1 reply");
  await page.getByTestId("post-replies").first().click();
  await expect(page).toHaveURL(/\/inbox\?post=/);
  await expect(page.getByTestId("inbox-item")).toHaveCount(1);

  const rows = await db.query<{ prompt_text: string }>("SELECT m.prompt_text FROM messages m JOIN profiles p ON p.user_id = m.recipient_id WHERE p.username = $1", [owner.username]);
  expect(rows.rows[0]?.prompt_text).toBe("confession time 🤫 tell me your deepest secret");
  await Promise.all([ownerCtx.close(), friend.close()]);
});
