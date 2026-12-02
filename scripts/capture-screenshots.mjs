/**
 * Captures the PWA manifest screenshots from a running instance.
 * Usage: BASE_URL=http://localhost:3747 SHOT_EMAIL=... SHOT_PASSWORD=... SHOT_USERNAME=... node scripts/capture-screenshots.mjs
 * The account should exist and be onboarded (a demo account on a local/staging DB — never production user data).
 */
import { chromium } from "@playwright/test";

const BASE = process.env.BASE_URL ?? "http://localhost:3747";
const { SHOT_EMAIL: email, SHOT_PASSWORD: password, SHOT_USERNAME: username } = process.env;
if (!email || !password || !username) throw new Error("Set SHOT_EMAIL, SHOT_PASSWORD and SHOT_USERNAME");

const browser = await chromium.launch();
try {
  const guest = await browser.newPage({ baseURL: BASE });
  for (const text of process.env.SHOT_SEED === "1" ? ["be honest… do you like anyone rn? 👀", "you're lowkey the funniest person in our class 😭", "what's your go-to comfort food?"] : []) {
    await guest.goto(`/send/${username}`);
    await guest.getByTestId("send-input").fill(text);
    await guest.waitForTimeout(1700);
    await guest.getByTestId("send-submit").click();
    await guest.getByTestId("send-success").waitFor();
  }
  const ctx = await browser.newContext({ baseURL: BASE, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto("/login");
  await page.locator("input[name=email]").fill(email);
  await page.locator("input[name=password]").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForFunction(() => location.pathname === "/home");
  await page.addStyleTag({ content: "section[aria-label='Install Lowkie']{display:none!important}" });
  await page.screenshot({ path: "public/screenshots/mobile-home.png" });
  await page.goto("/inbox");
  await page.getByTestId("inbox-item").first().waitFor();
  await page.screenshot({ path: "public/screenshots/mobile-inbox.png" });
  const desk = await browser.newPage({ baseURL: BASE, viewport: { width: 1440, height: 900 } });
  await desk.goto("/");
  await desk.waitForTimeout(500);
  await desk.screenshot({ path: "public/screenshots/desktop-landing.png" });
  process.stdout.write("Screenshots captured.\n");
} finally {
  await browser.close();
}
