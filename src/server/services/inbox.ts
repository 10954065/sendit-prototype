import "server-only";
import { and, desc, eq, gt, ilike, isNotNull, isNull, lt, or, sql, type SQL } from "drizzle-orm";
import { LIMITS, type MessageCategory } from "@/lib/constants";
import { getDb } from "@/server/db";
import { answers, blocks, messagePrivateSenders, messages } from "@/server/db/schema";
import { ApiError, notFound } from "@/server/errors";

/**
 * Recipient-facing projection. Built ONLY from `messages` (+ the recipient's own
 * answer). It is structurally impossible for sender data to leak through here.
 */
export interface InboxItem {
  id: string;
  body: string;
  createdAt: string;
  readAt: string | null;
  pinnedAt: string | null;
  archivedAt: string | null;
  category: MessageCategory | null;
  sensitive: boolean;
  answerId: string | null;
  answerVisibility: "private" | "public" | null;
  promptId: string | null;
  promptText: string | null;
  /** Public reply link code (/r/[code]) while you share it; null = private. */
  shareCode: string | null;
  /** When it disappears; null = kept (it has a reply). */
  expiresAt: string | null;
}

const inboxColumns = {
  id: messages.id,
  body: messages.body,
  createdAt: messages.createdAt,
  readAt: messages.readAt,
  pinnedAt: messages.pinnedAt,
  archivedAt: messages.archivedAt,
  category: messages.category,
  sensitive: messages.sensitive,
  answerId: answers.id,
  answerVisibility: answers.visibility,
  promptId: messages.promptId,
  promptText: messages.promptText,
  shareCode: messages.shareCode,
  expiresAt: messages.expiresAt,
};

/** Messages past their 48 hours are gone for the recipient, even before the cleanup job deletes them. */
export function notExpired(): SQL {
  return or(isNull(messages.expiresAt), gt(messages.expiresAt, sql`now()`))!;
}

type Row = {
  id: string; body: string; createdAt: Date; readAt: Date | null; pinnedAt: Date | null; archivedAt: Date | null;
  category: MessageCategory | null; sensitive: boolean; answerId: string | null; answerVisibility: "private" | "public" | null;
  promptId: string | null; promptText: string | null; shareCode: string | null; expiresAt: Date | null;
};

function toItem(r: Row): InboxItem {
  return {
    ...r,
    createdAt: r.createdAt.toISOString(),
    readAt: r.readAt?.toISOString() ?? null,
    pinnedAt: r.pinnedAt?.toISOString() ?? null,
    archivedAt: r.archivedAt?.toISOString() ?? null,
    expiresAt: r.expiresAt?.toISOString() ?? null,
  };
}

export function encodeCursor(createdAt: string, id: string): string {
  return Buffer.from(`${createdAt}|${id}`).toString("base64url");
}

export function decodeCursor(cursor: string): { createdAt: Date; id: string } | null {
  try {
    const [iso, id] = Buffer.from(cursor, "base64url").toString("utf8").split("|");
    const d = new Date(iso ?? "");
    if (!id || Number.isNaN(d.getTime()) || !/^[0-9a-f-]{36}$/.test(id)) return null;
    return { createdAt: d, id };
  } catch {
    return null;
  }
}

export interface InboxQuery {
  filter: "all" | "unread" | "pinned" | "archived" | "answered";
  category?: MessageCategory;
  q?: string;
  prompt?: string;
  cursor?: string;
}

function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export async function listInbox(userId: string, query: InboxQuery): Promise<{ items: InboxItem[]; nextCursor: string | null }> {
  const conds: SQL[] = [eq(messages.recipientId, userId), isNull(messages.deletedAt), eq(messages.status, "visible"), notExpired()];
  if (query.filter === "archived") conds.push(isNotNull(messages.archivedAt));
  else conds.push(isNull(messages.archivedAt));
  if (query.filter === "unread") conds.push(isNull(messages.readAt));
  if (query.filter === "pinned") conds.push(isNotNull(messages.pinnedAt));
  if (query.filter === "answered") conds.push(isNotNull(answers.id));
  if (query.category) conds.push(eq(messages.category, query.category));
  if (query.prompt) conds.push(eq(messages.promptId, query.prompt));
  if (query.q?.trim()) conds.push(ilike(messages.body, `%${escapeLike(query.q.trim())}%`));
  const cur = query.cursor ? decodeCursor(query.cursor) : null;
  if (cur) {
    conds.push(or(lt(messages.createdAt, cur.createdAt), and(eq(messages.createdAt, cur.createdAt), lt(messages.id, cur.id)))!);
  }
  const rows = await getDb()
    .select(inboxColumns)
    .from(messages)
    .leftJoin(answers, eq(answers.messageId, messages.id))
    .where(and(...conds))
    .orderBy(desc(messages.createdAt), desc(messages.id))
    .limit(LIMITS.inboxPageSize + 1);
  const page = rows.slice(0, LIMITS.inboxPageSize).map((r) => toItem(r as Row));
  const last = page[page.length - 1];
  return { items: page, nextCursor: rows.length > LIMITS.inboxPageSize && last ? encodeCursor(last.createdAt, last.id) : null };
}

/** Returns the message only if `userId` is its recipient; otherwise a 404 (no enumeration). */
export async function getInboxMessage(userId: string, messageId: string): Promise<InboxItem> {
  if (!/^[0-9a-f-]{36}$/i.test(messageId)) throw notFound("Message");
  const [row] = await getDb()
    .select(inboxColumns)
    .from(messages)
    .leftJoin(answers, eq(answers.messageId, messages.id))
    .where(and(eq(messages.id, messageId), eq(messages.recipientId, userId), isNull(messages.deletedAt), eq(messages.status, "visible"), notExpired()))
    .limit(1);
  if (!row) throw notFound("Message");
  return toItem(row as Row);
}

export async function markRead(userId: string, messageId: string): Promise<void> {
  await getDb()
    .update(messages)
    .set({ readAt: new Date() })
    .where(and(eq(messages.id, messageId), eq(messages.recipientId, userId), isNull(messages.readAt)));
}

export type InboxAction = "read" | "unread" | "pin" | "unpin" | "archive" | "unarchive";

export async function applyInboxAction(userId: string, messageId: string, action: InboxAction): Promise<void> {
  const now = new Date();
  const set: Partial<typeof messages.$inferInsert> =
    action === "read" ? { readAt: now }
    : action === "unread" ? { readAt: null }
    : action === "pin" ? { pinnedAt: now }
    : action === "unpin" ? { pinnedAt: null }
    : action === "archive" ? { archivedAt: now }
    : { archivedAt: null };
  const updated = await getDb()
    .update(messages)
    .set(set)
    .where(and(eq(messages.id, messageId), eq(messages.recipientId, userId), isNull(messages.deletedAt)))
    .returning({ id: messages.id });
  if (updated.length === 0) throw notFound("Message");
}

export async function deleteInboxMessage(userId: string, messageId: string): Promise<void> {
  const updated = await getDb()
    .update(messages)
    .set({ deletedAt: new Date() })
    .where(and(eq(messages.id, messageId), eq(messages.recipientId, userId), isNull(messages.deletedAt)))
    .returning({ id: messages.id });
  if (updated.length === 0) throw notFound("Message");
}

export async function unreadCount(userId: string): Promise<number> {
  const [row] = await getDb()
    .select({ n: sql<number>`count(*)::int` })
    .from(messages)
    .where(and(eq(messages.recipientId, userId), isNull(messages.readAt), isNull(messages.deletedAt), isNull(messages.archivedAt), eq(messages.status, "visible"), notExpired()));
  return row?.n ?? 0;
}

/**
 * Blocks whoever sent `messageId` from messaging `userId` again. The sender's
 * identity is read server-side and never returned, so the recipient learns nothing.
 */
export async function blockSender(userId: string, messageId: string): Promise<void> {
  await getInboxMessage(userId, messageId); // ownership check
  const db = getDb();
  const sender = await db.query.messagePrivateSenders.findFirst({ where: eq(messagePrivateSenders.messageId, messageId) });
  if (!sender || (!sender.senderUserId && !sender.ipHash)) {
    throw new ApiError(410, "cannot_block", "This message is too old to block its sender.");
  }
  const existing = await db.query.blocks.findFirst({
    where: and(eq(blocks.blockerId, userId), eq(blocks.sourceMessageId, messageId)),
    columns: { id: true },
  });
  if (!existing) {
    await db.insert(blocks).values({
      blockerId: userId,
      blockedUserId: sender.senderUserId,
      blockedIpHash: sender.senderUserId ? null : sender.ipHash,
      sourceMessageId: messageId,
    });
  }
}

export async function countBlocks(userId: string): Promise<number> {
  const [row] = await getDb().select({ n: sql<number>`count(*)::int` }).from(blocks).where(eq(blocks.blockerId, userId));
  return row?.n ?? 0;
}

export async function clearBlocks(userId: string): Promise<void> {
  await getDb().delete(blocks).where(eq(blocks.blockerId, userId));
}
