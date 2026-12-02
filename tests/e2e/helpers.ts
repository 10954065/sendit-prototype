import { expect, type APIRequestContext, type BrowserContext, type Page } from "@playwright/test";
import { Pool } from "pg";

export const BASE = "http://localhost:4747";
export const db = new Pool({ connectionString: "postgres://app:app@localhost:5440/lowkie_e2e", max: 2 });

export function uid(prefix: string): string {
  return `${prefix}${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 5)}`.slice(0, 20);
}

/** Registers + onboards via the real HTTP API (cookies land in the context). */
export async function createAccount(request: APIRequestContext, prefix = "user") {
  const username = uid(prefix);
  const email = `${username}@e2e.test`;
  const password = "lowkie12345";
  const signUp = await request.post("/api/auth/sign-up/email", { data: { name: `${prefix} tester`, email, password }, headers: { Origin: BASE } });
  expect(signUp.ok(), await signUp.text()).toBeTruthy();
  const onboard = await request.post("/api/onboarding", { data: { username, displayName: `${prefix} tester`, bio: "" }, headers: { Origin: BASE } });
  expect(onboard.ok(), await onboard.text()).toBeTruthy();
  const row = await db.query<{ id: string }>("SELECT id FROM users WHERE email = $1", [email]);
  return { username, email, password, id: row.rows[0]!.id };
}

/** Sends a message through the real UI send page (respects anti-bot timing). */
export async function sendViaUi(page: Page, username: string, text: string, opts: { reveal?: boolean } = {}) {
  await page.goto(`/send/${username}`);
  await page.getByTestId("send-input").fill(text);
  if (opts.reveal) {
    await page.getByTestId("consent-reveal").check();
    await page.getByTestId("consent-confirm").check();
  }
  await page.waitForTimeout(1600);
  await page.getByTestId("send-submit").click();
}

export async function grantRole(userId: string, role: "admin" | "moderator") {
  await db.query("INSERT INTO admin_roles (user_id, role) VALUES ($1, $2) ON CONFLICT (user_id) DO UPDATE SET role = EXCLUDED.role", [userId, role]);
}

/** Records navigator.share calls so we can assert what the app hands to the OS share sheet. */
export async function stubNativeShare(context: BrowserContext) {
  await context.addInitScript(() => {
    const calls: Array<{ title?: string; text?: string; url?: string; files?: Array<{ name: string; type: string; size: number }> }> = [];
    Object.defineProperty(window, "__shares", { value: calls });
    Object.defineProperty(navigator, "canShare", { value: () => true, configurable: true });
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async (data: ShareData) => {
        calls.push({ title: data.title, text: data.text, url: data.url, files: data.files?.map((f) => ({ name: f.name, type: f.type, size: f.size })) });
      },
    });
  });
}

export function pngSize(buf: Buffer): { width: number; height: number } {
  expect(buf.subarray(1, 4).toString("ascii")).toBe("PNG");
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

/**
 * Inbox tiles are sealed envelopes that never show the message text, so tests find a
 * message through inbox search and return its tile.
 */
export async function findMessage(page: Page, text: string) {
  await page.goto("/inbox");
  const loaded = page.waitForResponse((r) => r.url().includes("/api/inbox") && r.url().includes("q="));
  await page.getByRole("searchbox", { name: "Search messages" }).fill(text);
  await loaded;
  const tile = page.getByTestId("inbox-item").first();
  await tile.waitFor();
  return tile;
}
