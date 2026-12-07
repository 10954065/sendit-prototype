import "server-only";
import { and, eq, gt, or, sql } from "drizzle-orm";
import { CONSENT_VERSION, LIMITS } from "@/lib/constants";
import { screenText, shouldBlur } from "@/lib/moderation/heuristics";
import { getDb } from "@/server/db";
import { answers, blocks, messageConsentRecords, messagePrivateSenders, messages, referralEvents } from "@/server/db/schema";
import { ApiError } from "@/server/errors";
import { hashIp, hmac, sha256, verifyComposeToken } from "@/server/crypto";
import { enforceAll, RULES, scaled } from "./rate-limit";
import { notify } from "./notifications";
import { findActiveProfileByUsername, sanitizeSource } from "./profiles";
import { resolvePromptForRecipient } from "./prompts";
import { getSettings } from "./settings";

export type ConsentChoice = "anonymous_forever" | "reveal_eligible";

/** Network-based guest blocks expire because many people can share one IP. */
export const GUEST_BLOCK_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface SendMessageArgs {
  username: string;
  body: string;
  clientNonce: string;
  composeToken: string;
  honeypot: string;
  consent: ConsentChoice;
  revealConsentConfirmed: boolean;
  ref?: string;
  /** Code of the post this message replies to. */
  promptCode?: string;
  ip: string;
  /** The sender's anonymous per-phone ID (device cookie), if any. See lib/device.ts. */
  deviceId?: string | null;
  /** Null for guests. */
  senderUserId: string | null;
  senderSuspended?: boolean;
}

export interface SendMessageResult {
  /** Null when the message was silently dropped (blocked sender). */
  messageId: string | null;
  duplicate: boolean;
}

/**
 * Pure consent resolution. Guests are always anonymous forever. Registered senders
 * default to anonymous forever; reveal_eligible needs an explicit, affirmative confirmation.
 */
export function resolveConsent(
  senderUserId: string | null,
  requested: ConsentChoice,
  confirmed: boolean,
): { record: { choice: ConsentChoice; explicit: boolean } | null } {
  if (!senderUserId) {
    if (requested === "reveal_eligible") {
      throw new ApiError(422, "consent_requires_account", "Sign in to choose Reveal-Eligible. Guest messages are always anonymous.");
    }
    return { record: null };
  }
  if (requested === "reveal_eligible") {
    if (confirmed !== true) {
      throw new ApiError(422, "consent_not_confirmed", "Please confirm you understand what Reveal-Eligible means.");
    }
    return { record: { choice: "reveal_eligible", explicit: true } };
  }
  return { record: { choice: "anonymous_forever", explicit: confirmed === true } };
}

export function contentHash(recipientId: string, body: string): string {
  return sha256(`${recipientId}|${body.toLowerCase().replace(/\s+/g, " ").trim()}`);
}

export async function sendMessage(args: SendMessageArgs): Promise<SendMessageResult> {
  const settings = await getSettings();
  if (settings.maintenanceMode) throw new ApiError(503, "maintenance", settings.maintenanceMessage);
  if (args.honeypot) throw new ApiError(400, "rejected", "We couldn't send that message.");
  if (!args.senderUserId && !settings.guestMessagesEnabled) {
    throw new ApiError(403, "guests_disabled", "Please sign in to send a message right now.");
  }
  if (args.senderSuspended) throw new ApiError(403, "suspended", "Your account is suspended, so you can't send messages.");
  if (args.body.length > Math.min(settings.messageMaxLength, LIMITS.messageMax)) {
    throw new ApiError(422, "too_long", `Keep it under ${settings.messageMaxLength} characters.`);
  }

  const recipient = await findActiveProfileByUsername(args.username);
  if (!recipient) throw new ApiError(404, "not_found", "This person isn't on Lowkie.");
  if (!recipient.acceptingMessages) throw new ApiError(403, "not_accepting", "This person isn't accepting messages right now.");
  if (args.senderUserId === recipient.userId) throw new ApiError(422, "self_send", "You can't send an anonymous message to yourself.");

  const token = verifyComposeToken(args.composeToken, recipient.userId, { minAgeMs: LIMITS.minComposeMs, maxAgeMs: LIMITS.composeTokenTtlMs });
  if (token === "invalid") throw new ApiError(400, "invalid_token", "This page is out of date. Refresh and try again.");
  if (token === "expired") throw new ApiError(400, "expired_token", "This page has been open a while. Refresh and try again.");
  if (token === "too_fast") throw new ApiError(429, "too_fast", "Whoa, that was fast. Take a breath and send again.");

  const prompt = args.promptCode ? await resolvePromptForRecipient(recipient.userId, args.promptCode) : null;
  const consent = resolveConsent(args.senderUserId, args.consent, args.revealConsentConfirmed);
  const ipHash = hashIp(args.ip);
  const db = getDb();

  // Strict limits per phone when we have its ID, otherwise per network address; plus a high
  // per-address backstop for everyone. All counted in one database round trip.
  const tooMany = "You've sent this person a lot of messages. Try again later.";
  const deviceHash = args.deviceId ? hmac(args.deviceId, "device") : null;
  const sender = deviceHash
    ? [
        { rule: scaled(RULES.sendPerDeviceBurst), subject: deviceHash },
        { rule: scaled(RULES.sendPerDevice), subject: deviceHash },
        { rule: scaled(RULES.sendPerRecipientDevice), subject: `${recipient.userId}:${deviceHash}`, message: tooMany },
      ]
    : [
        { rule: scaled(RULES.sendPerIpBurst), subject: ipHash },
        { rule: scaled(RULES.sendPerIp), subject: ipHash },
        { rule: scaled(RULES.sendPerRecipientIp), subject: `${recipient.userId}:${ipHash}`, message: tooMany },
      ];
  await enforceAll([
    ...sender,
    { rule: scaled(RULES.sendPerSharedIpBurst), subject: ipHash },
    { rule: scaled(RULES.sendPerSharedIp), subject: ipHash },
    { rule: scaled(RULES.sendPerRecipientSharedIp), subject: `${recipient.userId}:${ipHash}`, message: tooMany },
    ...(args.senderUserId ? [{ rule: scaled(RULES.sendPerUser), subject: args.senderUserId }] : []),
  ]);

  const blocked = await db.query.blocks.findFirst({
    where: and(
      eq(blocks.blockerId, recipient.userId),
      // Registered senders are blocked by account only. Guests are blocked by network
      // hash, which can be shared (carrier CGNAT, campus Wi-Fi), so those blocks expire.
      args.senderUserId
        ? eq(blocks.blockedUserId, args.senderUserId)
        : and(eq(blocks.blockedIpHash, ipHash), gt(blocks.createdAt, new Date(Date.now() - GUEST_BLOCK_TTL_MS))),
    ),
    columns: { id: true },
  });
  // Silently drop: answering "blocked" would let a recipient probe whether a
  // sender shares their network (guest blocks are network-based).
  if (blocked) return { messageId: null, duplicate: false };

  // Idempotency: a retry of the same submission (same nonce, recipient and sender)
  // returns the original message; a nonce reused by anyone else is rejected.
  const prior = await db
    .select({ messageId: messagePrivateSenders.messageId, senderUserId: messagePrivateSenders.senderUserId, ipHash: messagePrivateSenders.ipHash, recipientId: messages.recipientId })
    .from(messagePrivateSenders)
    .innerJoin(messages, eq(messages.id, messagePrivateSenders.messageId))
    .where(eq(messagePrivateSenders.clientNonce, args.clientNonce))
    .limit(1);
  if (prior[0]) {
    const p = prior[0];
    const sameSender = args.senderUserId ? p.senderUserId === args.senderUserId : p.ipHash === ipHash;
    if (p.recipientId === recipient.userId && sameSender) return { messageId: p.messageId, duplicate: true };
    throw new ApiError(409, "duplicate_request", "Please refresh the page and try again.");
  }

  const hash = contentHash(recipient.userId, args.body);
  const recentDuplicate = await db.query.messagePrivateSenders.findFirst({
    where: and(
      eq(messagePrivateSenders.contentHash, hash),
      args.senderUserId ? or(eq(messagePrivateSenders.senderUserId, args.senderUserId), eq(messagePrivateSenders.ipHash, ipHash)) : eq(messagePrivateSenders.ipHash, ipHash),
      gt(messagePrivateSenders.createdAt, new Date(Date.now() - 10 * 60_000)),
    ),
    columns: { messageId: true },
  });
  if (recentDuplicate) throw new ApiError(409, "duplicate", "You already sent that exact message.");

  const screen = screenText(args.body);
  const messageId = await db.transaction(async (tx) => {
    const [msg] = await tx
      .insert(messages)
      .values({
        recipientId: recipient.userId,
        body: args.body,
        promptId: prompt?.id ?? null,
        promptText: prompt?.text ?? null,
        sensitive: shouldBlur(screen.severity),
        moderationFlags: screen.flags.length ? screen.flags : null,
      })
      .returning({ id: messages.id });
    if (!msg) throw new Error("Message insert failed");
    await tx.insert(messagePrivateSenders).values({
      messageId: msg.id,
      senderType: args.senderUserId ? "registered" : "guest",
      senderUserId: args.senderUserId,
      ipHash,
      clientNonce: args.clientNonce,
      contentHash: hash,
    });
    if (consent.record && args.senderUserId) {
      await tx.insert(messageConsentRecords).values({
        messageId: msg.id,
        senderUserId: args.senderUserId,
        choice: consent.record.choice,
        explicit: consent.record.explicit,
        consentVersion: CONSENT_VERSION,
      });
    }
    const source = sanitizeSource(args.ref);
    await tx.insert(referralEvents).values({ referrerId: recipient.userId, event: "message_sent", source });
    await notify(
      prompt
        ? { userId: recipient.userId, type: "new_message", title: "New reply to your post 👀", body: `“${prompt.text.slice(0, 80)}”`, href: `/inbox/${msg.id}` }
        : { userId: recipient.userId, type: "new_message", title: "New anonymous message 👀", body: "Someone sent you something. It disappears in 48 hours.", href: `/inbox/${msg.id}` },
      tx as unknown as Parameters<typeof notify>[1],
    );
    return msg.id;
  });

  return { messageId, duplicate: false };
}

/** Applies an AI verdict to a delivered message. Holds only the most severe content for review. */
export async function applyModerationVerdict(
  messageId: string,
  verdict: { severity: "none" | "low" | "medium" | "high"; categories: string[]; messageType: string | null },
): Promise<{ held: boolean }> {
  const held = verdict.severity === "high";
  if (held) {
    // Never leave held content publicly quoted in an answer.
    await getDb().update(answers).set({ status: "removed" }).where(eq(answers.messageId, messageId));
  }
  const flags = verdict.categories.length ? verdict.categories : null;
  await getDb()
    .update(messages)
    .set({
      category: verdict.messageType as (typeof messages.$inferInsert)["category"],
      ...(verdict.severity === "medium" || held ? { sensitive: true } : {}),
      ...(flags ? { moderationFlags: sql`coalesce(${messages.moderationFlags}, '[]'::jsonb) || ${JSON.stringify(flags)}::jsonb` } : {}),
      ...(held ? { status: "held" as const } : {}),
    })
    .where(eq(messages.id, messageId));
  return { held };
}
