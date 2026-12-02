import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb } from "@/server/db";
import { user } from "@/server/db/schema";
import { issueComposeToken } from "@/server/crypto";
import { completeOnboarding } from "@/server/services/profiles";
import { sendMessage, type SendMessageArgs } from "@/server/services/messages";
import { clearSettingsCache } from "@/server/services/settings";

let seq = 0;

export async function createUser(prefix = "user") {
  seq += 1;
  const id = randomUUID();
  const username = `${prefix}${seq}${Math.random().toString(36).slice(2, 6)}`.slice(0, 20);
  await getDb().insert(user).values({ id, name: `${prefix} ${seq}`, email: `${username}@example.test`, emailVerified: true });
  const profile = await completeOnboarding(id, { username, displayName: `${prefix} ${seq}`, bio: "" });
  return { id, username: profile.username, profile };
}

/** A compose token issued in the past so the anti-bot minimum age is satisfied. */
export function oldToken(recipientId: string): string {
  return issueComposeToken(recipientId, Date.now() - 5000);
}

export function nonce(): string {
  return randomUUID().replace(/-/g, "");
}

/** Sends and returns the raw result (messageId is null when silently dropped). */
export async function sendRaw(recipient: { id: string; username: string }, overrides: Partial<SendMessageArgs> = {}) {
  return sendMessage({
    username: recipient.username,
    body: `hello ${nonce()}`,
    clientNonce: nonce(),
    composeToken: oldToken(recipient.id),
    honeypot: "",
    consent: "anonymous_forever",
    revealConsentConfirmed: false,
    ip: `10.0.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`,
    senderUserId: null,
    ...overrides,
  });
}

/** Sends and asserts delivery (most tests expect the message to land). */
export async function send(recipient: { id: string; username: string }, overrides: Partial<SendMessageArgs> = {}) {
  const r = await sendRaw(recipient, overrides);
  if (!r.messageId) throw new Error("message was dropped (blocked sender)");
  return { messageId: r.messageId, duplicate: r.duplicate };
}

/** Clears counters/settings between tests so limits and toggles don't leak across cases. */
export async function resetVolatile(): Promise<void> {
  await getDb().execute(sql`TRUNCATE rate_limit_buckets, platform_settings, ai_usage_logs`);
  clearSettingsCache();
}
