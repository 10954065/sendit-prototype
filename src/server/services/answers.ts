import "server-only";
import { and, desc, eq, lt, or, sql } from "drizzle-orm";
import { LIMITS } from "@/lib/constants";
import { getDb } from "@/server/db";
import { answerReactions, answers, answerShares, messages, profiles } from "@/server/db/schema";
import { ApiError, notFound } from "@/server/errors";
import { decodeCursor, encodeCursor, notExpired } from "./inbox";
import { notify } from "./notifications";
import { avatarUrlFor } from "./profiles";

export type AnswerRow = typeof answers.$inferSelect;

export interface AnswerInput {
  messageId: string;
  body: string;
  theme: string;
  showCta: boolean;
  visibility: "private" | "public";
  aiAssisted: boolean;
}

/** Create or update the single answer for a message the user received. */
export async function saveAnswer(userId: string, input: AnswerInput): Promise<AnswerRow> {
  const db = getDb();
  const msg = await db.query.messages.findFirst({
    where: and(eq(messages.id, input.messageId), eq(messages.recipientId, userId), notExpired()),
    columns: { id: true, body: true, status: true, deletedAt: true },
  });
  if (!msg || msg.deletedAt || msg.status !== "visible") throw notFound("Message");
  const now = new Date();
  const existing = await db.query.answers.findFirst({ where: eq(answers.messageId, input.messageId) });
  const publishedAt = input.visibility === "public" ? (existing?.publishedAt ?? now) : existing?.publishedAt ?? null;
  const values = {
    body: input.body,
    theme: input.theme,
    showCta: input.showCta,
    visibility: input.visibility,
    aiAssisted: input.aiAssisted || (existing?.aiAssisted ?? false),
    publishedAt,
    updatedAt: now,
  };
  const [row] = existing
    ? await db.update(answers).set(values).where(eq(answers.id, existing.id)).returning()
    : await db.insert(answers).values({ ...values, messageId: input.messageId, userId, questionSnapshot: msg.body }).returning();
  if (!row) throw new Error("Answer save failed");
  // Answering implies the message was read, and keeps it: it no longer disappears after 48 hours.
  await db
    .update(messages)
    .set({ readAt: sql`coalesce(${messages.readAt}, now())`, expiresAt: null })
    .where(eq(messages.id, input.messageId));
  return row;
}

export async function getOwnAnswer(userId: string, answerId: string): Promise<AnswerRow> {
  const row = await getDb().query.answers.findFirst({ where: and(eq(answers.id, answerId), eq(answers.userId, userId)) });
  if (!row) throw notFound("Answer");
  return row;
}

export async function updateAnswer(userId: string, answerId: string, patch: Partial<Omit<AnswerInput, "messageId">>): Promise<AnswerRow> {
  const current = await getOwnAnswer(userId, answerId);
  return saveAnswer(userId, {
    messageId: current.messageId,
    body: patch.body ?? current.body,
    theme: patch.theme ?? current.theme,
    showCta: patch.showCta ?? current.showCta,
    visibility: patch.visibility ?? current.visibility,
    aiAssisted: patch.aiAssisted ?? current.aiAssisted,
  });
}

export async function deleteAnswer(userId: string, answerId: string): Promise<void> {
  const db = getDb();
  const deleted = await db
    .delete(answers)
    .where(and(eq(answers.id, answerId), eq(answers.userId, userId)))
    .returning({ id: answers.id, messageId: answers.messageId });
  const row = deleted[0];
  if (!row) throw notFound("Answer");
  // Without a reply the message is no longer kept: it gets a fresh 48 hours.
  await db
    .update(messages)
    .set({ expiresAt: sql`now() + make_interval(hours => ${LIMITS.messageLifetimeHours})` })
    .where(eq(messages.id, row.messageId));
}

export interface PublicAnswer {
  id: string;
  question: string;
  body: string;
  theme: string;
  showCta: boolean;
  publishedAt: string;
  author: { userId: string; username: string; displayName: string; avatarUrl: string | null };
  reactions: Record<"love" | "laugh" | "fire" | "wow", number>;
  viewerReaction: string | null;
}

const publicConds = () =>
  and(eq(answers.visibility, "public"), eq(answers.status, "visible"), eq(profiles.status, "active"), eq(profiles.showPublicAnswers, true));

async function reactionsFor(ids: string[], viewerId: string | null) {
  if (ids.length === 0) return { counts: new Map<string, PublicAnswer["reactions"]>(), mine: new Map<string, string>() };
  const db = getDb();
  const rows = await db
    .select({ answerId: answerReactions.answerId, kind: answerReactions.kind, n: sql<number>`count(*)::int` })
    .from(answerReactions)
    .where(sql`${answerReactions.answerId} IN ${ids}`)
    .groupBy(answerReactions.answerId, answerReactions.kind);
  const counts = new Map<string, PublicAnswer["reactions"]>();
  for (const r of rows) {
    const c = counts.get(r.answerId) ?? { love: 0, laugh: 0, fire: 0, wow: 0 };
    c[r.kind] = r.n;
    counts.set(r.answerId, c);
  }
  const mine = new Map<string, string>();
  if (viewerId) {
    const own = await db
      .select({ answerId: answerReactions.answerId, kind: answerReactions.kind })
      .from(answerReactions)
      .where(and(eq(answerReactions.userId, viewerId), sql`${answerReactions.answerId} IN ${ids}`));
    own.forEach((o) => mine.set(o.answerId, o.kind));
  }
  return { counts, mine };
}

type FeedRow = { id: string; question: string; body: string; theme: string; showCta: boolean; publishedAt: Date | null; userId: string; username: string; displayName: string; avatarMime: string | null; avatarUpdatedAt: Date | null };

const feedColumns = {
  id: answers.id,
  question: answers.questionSnapshot,
  body: answers.body,
  theme: answers.theme,
  showCta: answers.showCta,
  publishedAt: answers.publishedAt,
  userId: profiles.userId,
  username: profiles.username,
  displayName: profiles.displayName,
  avatarMime: profiles.avatarMime,
  avatarUpdatedAt: profiles.avatarUpdatedAt,
};

async function hydrate(rows: FeedRow[], viewerId: string | null): Promise<PublicAnswer[]> {
  const { counts, mine } = await reactionsFor(rows.map((r) => r.id), viewerId);
  return rows.map((r) => ({
    id: r.id,
    question: r.question,
    body: r.body,
    theme: r.theme,
    showCta: r.showCta,
    publishedAt: (r.publishedAt ?? new Date()).toISOString(),
    author: { userId: r.userId, username: r.username, displayName: r.displayName, avatarUrl: avatarUrlFor(r) },
    reactions: counts.get(r.id) ?? { love: 0, laugh: 0, fire: 0, wow: 0 },
    viewerReaction: mine.get(r.id) ?? null,
  }));
}

export async function getPublicAnswer(answerId: string, viewerId: string | null): Promise<PublicAnswer | null> {
  if (!/^[0-9a-f-]{36}$/i.test(answerId)) return null;
  const rows = await getDb()
    .select(feedColumns)
    .from(answers)
    .innerJoin(profiles, eq(profiles.userId, answers.userId))
    .where(and(eq(answers.id, answerId), publicConds()))
    .limit(1);
  const [hydrated] = await hydrate(rows as FeedRow[], viewerId);
  return hydrated ?? null;
}

export async function listPublicAnswers(opts: { userId?: string; cursor?: string; viewerId: string | null }) {
  const cur = opts.cursor ? decodeCursor(opts.cursor) : null;
  const rows = await getDb()
    .select(feedColumns)
    .from(answers)
    .innerJoin(profiles, eq(profiles.userId, answers.userId))
    .where(
      and(
        publicConds(),
        opts.userId ? eq(answers.userId, opts.userId) : undefined,
        cur ? or(lt(answers.publishedAt, cur.createdAt), and(eq(answers.publishedAt, cur.createdAt), lt(answers.id, cur.id))) : undefined,
      ),
    )
    .orderBy(desc(answers.publishedAt), desc(answers.id))
    .limit(LIMITS.feedPageSize + 1);
  const page = await hydrate(rows.slice(0, LIMITS.feedPageSize) as FeedRow[], opts.viewerId);
  const last = page[page.length - 1];
  return { items: page, nextCursor: rows.length > LIMITS.feedPageSize && last ? encodeCursor(last.publishedAt, last.id) : null };
}

export async function react(userId: string, answerId: string, kind: "love" | "laugh" | "fire" | "wow"): Promise<void> {
  const target = await getPublicAnswer(answerId, null);
  if (!target) throw notFound("Answer");
  const db = getDb();
  const [row] = await db
    .insert(answerReactions)
    .values({ answerId, userId, kind })
    .onConflictDoUpdate({ target: [answerReactions.answerId, answerReactions.userId], set: { kind, createdAt: new Date() } })
    .returning({ createdAt: answerReactions.createdAt });
  if (row && target.author.userId !== userId) {
    // One reaction notification per answer per hour keeps it from becoming noise.
    const recent = await db.execute(sql`SELECT 1 FROM notifications WHERE user_id = ${target.author.userId} AND type = 'answer_reaction' AND href = ${`/answers/${answerId}`} AND created_at > now() - interval '1 hour' LIMIT 1`);
    if (recent.rows.length === 0) {
      await notify({ userId: target.author.userId, type: "answer_reaction", title: "Your answer is getting love 🔥", body: "Someone reacted to one of your public answers.", href: `/answers/${answerId}` });
    }
  }
}

export async function unreact(userId: string, answerId: string): Promise<void> {
  await getDb().delete(answerReactions).where(and(eq(answerReactions.answerId, answerId), eq(answerReactions.userId, userId)));
}

export async function recordShare(input: { userId: string | null; target: "answer" | "profile" | "link" | "prompt"; channel: (typeof answerShares.$inferInsert)["channel"]; answerId?: string }): Promise<void> {
  if (input.answerId) {
    const exists = await getDb().query.answers.findFirst({ where: eq(answers.id, input.answerId), columns: { id: true } });
    if (!exists) throw new ApiError(404, "not_found", "Answer not found.");
  }
  await getDb().insert(answerShares).values({ userId: input.userId, target: input.target, channel: input.channel, answerId: input.answerId });
}

export async function getAnswerForMessage(userId: string, messageId: string): Promise<AnswerRow | null> {
  const row = await getDb().query.answers.findFirst({ where: and(eq(answers.messageId, messageId), eq(answers.userId, userId)) });
  return row ?? null;
}

export async function listOwnAnswers(userId: string, limit = 30) {
  return getDb().select().from(answers).where(eq(answers.userId, userId)).orderBy(desc(answers.createdAt)).limit(limit);
}
