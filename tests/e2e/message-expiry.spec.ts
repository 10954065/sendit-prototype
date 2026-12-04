import { expect, test } from "@playwright/test";
import { BASE, createAccount, db, sendViaUi } from "./helpers";

test("recipients are warned that unanswered messages disappear after 48 hours", async ({ browser }) => {
  const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const acc = await createAccount(ctx.request, "exp");
  const guest = await browser.newPage({ baseURL: BASE });
  await sendViaUi(guest, acc.username, "will this vanish?");
  await expect(guest.getByTestId("send-success")).toBeVisible();
  await guest.close();
  const page = await ctx.newPage();

  // Fresh message: calm countdown and the general notice.
  await page.goto("/inbox");
  await expect(page.getByTestId("inbox-expiry-notice")).toContainText("Messages disappear 48 hours after they arrive");
  const chip = page.getByTestId("inbox-item-expiry");
  await expect(chip).toHaveText(/4[78]h left/);
  await expect(chip).toHaveAttribute("data-soon", "false");

  // Nearly out of time: loud countdown, the notice counts it, and the message page says so.
  const { rows } = await db.query<{ id: string }>("UPDATE messages SET expires_at = now() + interval '3 hours 10 minutes' WHERE recipient_id = $1 RETURNING id", [acc.id]);
  await page.reload();
  await expect(chip).toHaveText("3h left");
  await expect(chip).toHaveAttribute("data-soon", "true");
  await expect(page.getByTestId("inbox-expiry-notice")).toContainText("1 message disappears in the next 6 hours");
  await page.goto(`/inbox/${rows[0]!.id}`);
  // React may briefly hold a hidden copy of the streamed page while swapping it in; wait for it to settle.
  await expect(page.getByTestId("message-expiry")).toHaveCount(1);
  await expect(page.getByTestId("message-expiry")).toContainText("This message disappears in 3 hours");

  // Once it's past its time it's gone, even before the cleanup job runs.
  await db.query("UPDATE messages SET expires_at = now() - interval '1 minute' WHERE recipient_id = $1", [acc.id]);
  await page.goto("/inbox");
  await expect(page.getByTestId("inbox-item")).toHaveCount(0);
  await page.goto(`/inbox/${rows[0]!.id}`);
  await expect(page.getByRole("heading", { name: "This page is being very lowkie." })).toBeVisible();
  await expect(page.getByTestId("message-body")).toHaveCount(0);
  await ctx.close();
});
