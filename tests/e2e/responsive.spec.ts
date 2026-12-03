import { expect, test, type Page } from "@playwright/test";
import { BASE, createAccount, db, grantRole, sendViaUi } from "./helpers";

const WIDTHS = [320, 340, 360, 375, 390, 393, 414, 430, 768, 1024, 1440];
let storage: Awaited<ReturnType<import("@playwright/test").BrowserContext["storageState"]>>;
let username = "";
let messageId = "";

test.beforeAll(async ({ browser }) => {
  const ctx = await browser.newContext({ baseURL: BASE });
  const acc = await createAccount(ctx.request, "resp");
  username = acc.username;
  await grantRole(acc.id, "admin");
  const guest = await browser.newPage({ baseURL: BASE });
  await sendViaUi(guest, username, "A fairly long anonymous message to check wrapping on small screens: supercalifragilisticexpialidocious_without_spaces_here 👀");
  await expect(guest.getByTestId("send-success")).toBeVisible();
  messageId = (await db.query<{ id: string }>("SELECT id FROM messages WHERE recipient_id = $1", [acc.id])).rows[0]!.id;
  storage = await ctx.storageState();
  await Promise.all([ctx.close(), guest.close()]);
});

async function assertNoOverflow(page: Page, label: string) {
  const r = await page.evaluate(() => {
    const vw = window.innerWidth;
    const offenders: string[] = [];
    document.querySelectorAll<HTMLElement>("button, a, input, textarea, select, h1, h2, p").forEach((el) => {
      const s = getComputedStyle(el);
      if (s.visibility === "hidden" || s.display === "none" || el.closest('[aria-hidden="true"], .sr-only, dialog:not([open]), .scrollbar-none')) return;
      const b = el.getBoundingClientRect();
      if (b.width === 0 || b.height === 0) return;
      if (b.right > vw + 1 || b.left < -1) offenders.push(`${el.tagName}.${el.className.toString().slice(0, 40)} [${Math.round(b.left)},${Math.round(b.right)}]`);
    });
    return { scroll: document.documentElement.scrollWidth, vw, offenders: offenders.slice(0, 5) };
  });
  expect(r.scroll, `${label}: horizontal overflow`).toBeLessThanOrEqual(r.vw);
  expect(r.offenders, `${label}: elements outside viewport`).toEqual([]);
}

for (const width of WIDTHS) {
  test(`layout at ${width}px`, async ({ browser }) => {
    const mobile = width < 1024;
    const ctx = await browser.newContext({ baseURL: BASE, viewport: { width, height: mobile ? 800 : 900 }, isMobile: width < 768, hasTouch: mobile, storageState: storage });
    const page = await ctx.newPage();
    const guestCtx = await browser.newContext({ baseURL: BASE, viewport: { width, height: 800 } });
    const guestPage = await guestCtx.newPage();

    for (const path of ["/", "/login", "/register", `/send/${username}`, `/u/${username}`, "/answers", "/privacy"]) {
      await guestPage.goto(path);
      await assertNoOverflow(guestPage, `guest ${path} @${width}`);
    }
    for (const path of ["/home", "/inbox", `/inbox/${messageId}`, "/notifications", "/me", "/settings", "/settings/account", "/admin", "/admin/reports"]) {
      await page.goto(path);
      await assertNoOverflow(page, `app ${path} @${width}`);
    }

    await page.goto("/home");
    const bottomNav = page.getByRole("navigation", { name: "Primary" }).filter({ has: page.getByRole("link", { name: "Alerts" }) });
    if (mobile) {
      const nav = page.locator("nav.fixed");
      await expect(nav).toBeVisible();
      const box = (await nav.boundingBox())!;
      expect(Math.round(box.y + box.height)).toBe(800);
      for (const link of await nav.getByRole("link").all()) {
        const b = (await link.boundingBox())!;
        expect(b.height, "touch target height").toBeGreaterThanOrEqual(44);
        expect(b.width, "touch target width").toBeGreaterThanOrEqual(44);
      }
      // Last content must not hide behind the fixed nav.
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      const lastBottom = await page.locator("main > *").last().evaluate((el) => el.getBoundingClientRect().bottom);
      expect(lastBottom).toBeLessThanOrEqual(box.y + 1);
    } else {
      await expect(page.locator("aside").getByRole("link", { name: "Settings" })).toBeVisible();
      await expect(page.locator("nav.fixed")).toBeHidden();
    }
    void bottomNav;

    // Dialogs/sheets stay within the screen.
    await page.goto(`/inbox/${messageId}`);
    // React may briefly hold a hidden copy of the streamed page while swapping it in; wait for it to settle.
    await expect(page.getByTestId("report-open")).toHaveCount(1);
    await page.getByTestId("report-open").click();
    const dialog = page.locator("dialog[open]");
    const d = (await dialog.boundingBox())!;
    expect(d.x).toBeGreaterThanOrEqual(0);
    expect(d.x + d.width).toBeLessThanOrEqual(width + 1);
    expect(d.height).toBeLessThanOrEqual(800);
    await Promise.all([ctx.close(), guestCtx.close()]);
  });
}

test("the keyboard does not hide the send action (resizes-content viewport)", async ({ browser }) => {
  const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(`/send/${username}`);
  await page.getByTestId("send-input").focus();
  // Simulate the on-screen keyboard shrinking the layout viewport (interactive-widget=resizes-content).
  await page.setViewportSize({ width: 375, height: 360 });
  await page.getByTestId("send-input").fill("typing with the keyboard open");
  await expect(page.getByTestId("send-submit")).toBeInViewport();
  await ctx.close();
});

test("landscape phones remain usable", async ({ browser }) => {
  const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, storageState: storage });
  const page = await ctx.newPage();
  await page.goto("/inbox");
  await assertNoOverflow(page, "landscape inbox");
  await ctx.close();
});
