import { readFile } from "node:fs/promises";
import { devices, expect, test } from "@playwright/test";
import { BASE, createAccount, pngSize, stubNativeShare } from "./helpers";

const SNAPCHAT = /^https:\/\/(www\.)?snapchat\.com\/.*/;

test("answer a reply to your post and share the whole conversation, with or without the link", async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices["Pixel 7"], baseURL: BASE, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] });
  await stubNativeShare(ctx);
  const owner = await createAccount(ctx.request, "convo");
  const page = await ctx.newPage();
  const post = await page.request.post("/api/prompts", { data: { text: "tell me something", theme: "gradient" }, headers: { Origin: BASE } });
  const code = ((await post.json()) as { data: { code: string } }).data.code;

  // A friend replies to the post.
  const friend = await browser.newPage({ ...devices["Pixel 7"], baseURL: BASE });
  await friend.goto(`/p/${code}`);
  await friend.getByTestId("send-input").fill("dubai i twisted my leg");
  await friend.waitForTimeout(1600);
  await friend.getByTestId("send-submit").click();
  await expect(friend.getByTestId("send-success")).toBeVisible();
  await friend.close();

  // The owner answers it in the app. The live card shows the post, the reply and the answer.
  await page.goto("/inbox");
  await page.getByTestId("inbox-item").first().click();
  await expect(page.getByTestId("answer-mode-link")).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("radiogroup", { name: "Visibility" })).toHaveCount(0); // share only: never on the profile
  await page.getByTestId("answer-input").fill("oops that's bad, have you been to the doctor?");
  await page.getByTestId("create-story").click();

  // Attach link: every app gets the conversation link, previewed first.
  const dialog = page.locator("dialog[open]");
  await expect(page.getByTestId("share-whatsapp")).toHaveAttribute("href", /%2Fr%2F[a-z0-9]{8}/);
  await expect(dialog.getByTestId("link-preview")).toContainText("oops that's bad");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("share-download").click()]);
  expect(pngSize(await readFile(await download.path()))).toEqual({ width: 1080, height: 1920 });
  const whatsapp = decodeURIComponent((await page.getByTestId("share-whatsapp").getAttribute("href")) ?? "");
  const convoLink = whatsapp.match(/https?:\/\/\S+\/r\/[a-z0-9]{8}/)?.[0] ?? "";
  expect(convoLink).not.toBe("");
  const convoPath = new URL(convoLink).pathname;

  // Snapchat opens its camera with the conversation link attached, in the chosen style.
  await ctx.route(SNAPCHAT, (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<title>Snapchat</title>" }));
  await page.getByTestId("share-snapchat").click();
  await page.waitForURL(/snapchat\.com\/scan/);
  expect(new URL(page.url()).searchParams.get("attachmentUrl")).toBe(`${convoLink}?t=gradient`);

  // Whoever taps the link sees all three parts and can reply to the post.
  const reader = await browser.newPage({ ...devices["Pixel 7"], baseURL: BASE });
  await reader.goto(convoPath);
  await expect(reader.getByTestId("shared-reply-body")).toHaveText("dubai i twisted my leg");
  await expect(reader.getByTestId("shared-reply-answer-body")).toContainText("oops that's bad, have you been to the doctor?");
  await expect(reader.getByText("tell me something")).toBeVisible();
  await expect(reader.getByTestId("shared-reply-answer")).toHaveAttribute("href", `/p/${code}?src=reply`);
  await expect(reader.locator('meta[property="og:title"]')).toHaveAttribute("content", /oops that's bad/);
  const og = await reader.request.get(convoPath.replace("/r/", "/api/og/reply/"));
  expect(pngSize(await og.body())).toEqual({ width: 1200, height: 630 });
  await reader.close();

  // The answer stays off the profile.
  const profile = await browser.newPage({ baseURL: BASE });
  await profile.goto(`/u/${owner.username}`);
  await expect(profile.getByText("oops that's bad")).toHaveCount(0);
  await profile.close();

  // Reply only: the same card with no link anywhere.
  await page.goBack();
  await expect(page.getByTestId("answer-mode-reply")).toHaveCount(1);
  await page.getByTestId("answer-mode-reply").click();
  await page.getByTestId("create-story").click();
  await expect(page.getByTestId("share-whatsapp")).toBeVisible();
  const plain = decodeURIComponent((await page.getByTestId("share-whatsapp").getAttribute("href")) ?? "");
  expect(plain).toContain("oops that's bad");
  expect(plain).not.toMatch(/\/r\/|\/send\/|\/p\//);
  await ctx.close();
});
