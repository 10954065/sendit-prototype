import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "@/server/db";
import { answers, messages, profiles, prompts } from "@/server/db/schema";
import { ApiError, notFound } from "@/server/errors";
import { randomCode } from "@/server/crypto";
import { notExpired } from "./inbox";
import { avatarUrlFor } from "./profiles";

/**
 * Public reply links (/r/[code]). Sharing a reply to a story is the recipient's choice;
 * the link lets whoever taps the story sticker read it, like an X post link. Only the
 * reply text and the question are shown, never anything about who sent it.
 */

const CODE_PATTERN = /^[a-z0-9]{6,12}$/;
const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

export interface PublicReply {
  code: string;
  messageId: string;
  body: string;
  /** The question or post it answered, if any. */
  prompt: string | null;
  /** The post's code while it still takes replies, so visitors can answer it too. */
  promptCode: string | null;
  ownerId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  sharedAt: string;
  /** The recipient's own answer, only when they shared the whole conversation. */
  answer: string | null;
}

async function uniqueShareCode(): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const code = randomCode(8);
    const clash = await getDb().query.messages.findFirst({ where: eq(messages.shareCode, code), columns: { id: true } });
    if (!clash) return code;
  }
  throw new Error("Could not allocate a share code");
}

/**
 * Makes one of your replies readable at /r/[code]. Idempotent: sharing again keeps the same link.
 * `withAnswer` also puts your answer on that page (sharing the whole conversation).
 */
export async function shareReply(userId: string, messageId: string, opts: { withAnswer?: boolean } = {}): Promise<{ code: string }> {
  if (!isUuid(messageId)) throw notFound("Message");
  const m = await getDb().query.messages.findFirst({
    where: and(eq(messages.id, messageId), eq(messages.recipientId, userId), isNull(messages.deletedAt), notExpired()),
    columns: { id: true, status: true, sensitive: true, shareCode: true },
  });
  if (!m) throw notFound("Message");
  if (m.status !== "visible") throw new ApiError(409, "not_shareable", "This message is under review, so it can't be shared.");
  if (m.sensitive) throw new ApiError(409, "not_shareable", "This message may be harmful, so it can't be shared publicly.");
  if (opts.withAnswer) await getDb().update(messages).set({ shareWithAnswer: true }).where(eq(messages.id, m.id));
  if (m.shareCode) return { code: m.shareCode };
  const code = await uniqueShareCode();
  // Only claim the slot if nobody (a double tap) got there first, then read back the winner.
  await getDb()
    .update(messages)
    .set({ shareCode: code, sharedAt: new Date() })
    .where(and(eq(messages.id, messageId), isNull(messages.shareCode)));
  const after = await getDb().query.messages.findFirst({ where: eq(messages.id, messageId), columns: { shareCode: true } });
  if (!after?.shareCode) throw new Error("Share code was not saved");
  return { code: after.shareCode };
}

/** Turns the public link off. Old story links then show "no longer shared". */
export async function unshareReply(userId: string, messageId: string): Promise<void> {
  if (!isUuid(messageId)) throw notFound("Message");
  const r = await getDb()
    .update(messages)
    .set({ shareCode: null, sharedAt: null, shareWithAnswer: false })
    .where(and(eq(messages.id, messageId), eq(messages.recipientId, userId)))
    .returning({ id: messages.id });
  if (r.length === 0) throw notFound("Message");
}

/** Public read for /r/[code], its preview image and sticker. Hidden once removed, flagged, deleted, expired or the owner is inactive. */
export async function getPublicReply(code: string): Promise<PublicReply | null> {
  const normalized = code.toLowerCase();
  if (!CODE_PATTERN.test(normalized)) return null;
  const rows = await getDb()
    .select({ m: messages, p: profiles, promptCode: prompts.code, promptActive: prompts.active, answer: answers.body })
    .from(messages)
    .innerJoin(profiles, eq(profiles.userId, messages.recipientId))
    .leftJoin(prompts, eq(prompts.id, messages.promptId))
    .leftJoin(answers, and(eq(answers.messageId, messages.id), eq(answers.status, "visible")))
    .where(and(eq(messages.shareCode, normalized), notExpired()))
    .limit(1);
  const r = rows[0];
  if (!r || r.m.deletedAt || r.m.status !== "visible" || r.m.sensitive || r.p.status !== "active") return null;
  return {
    code: normalized,
    messageId: r.m.id,
    body: r.m.body,
    prompt: r.m.promptText,
    promptCode: r.promptCode && r.promptActive ? r.promptCode : null,
    ownerId: r.p.userId,
    username: r.p.username,
    displayName: r.p.displayName,
    avatarUrl: avatarUrlFor(r.p),
    sharedAt: (r.m.sharedAt ?? r.m.createdAt).toISOString(),
    answer: r.m.shareWithAnswer ? r.answer : null,
  };
}
