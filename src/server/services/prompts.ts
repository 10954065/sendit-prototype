import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/server/db";
import { profiles, prompts } from "@/server/db/schema";
import { ApiError, notFound } from "@/server/errors";
import { randomCode } from "@/server/crypto";
import { promptPhotoUrl } from "./post-photos";
import { assertPublicTextAllowed } from "./profiles";
import { enforce, scaled } from "./rate-limit";

export type PromptRow = typeof prompts.$inferSelect;

export interface PromptSummary {
  id: string;
  code: string;
  text: string;
  theme: string;
  active: boolean;
  createdAt: string;
  photoUrl: string | null;
  replies: number;
  unread: number;
}

const CODE_PATTERN = /^[a-z0-9]{4,12}$/;
const CREATE_RULE = { name: "prompt:create", limit: 30, windowSeconds: 3600 };

async function uniquePromptCode(): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const code = randomCode(7);
    const clash = await getDb().query.prompts.findFirst({ where: eq(prompts.code, code), columns: { id: true } });
    if (!clash) return code;
  }
  throw new Error("Could not allocate a post code");
}

export async function createPrompt(userId: string, input: { text: string; theme: string }): Promise<PromptRow> {
  assertPublicTextAllowed(input.text);
  await enforce(scaled(CREATE_RULE), userId, "You've created a lot of posts this hour. Try again later.");
  const code = await uniquePromptCode();
  const [row] = await getDb().insert(prompts).values({ userId, code, text: input.text, theme: input.theme }).returning();
  if (!row) throw new Error("Prompt insert failed");
  return row;
}

/** The user's posts with reply counts (only visible, non-deleted replies count). */
export async function listPrompts(userId: string, limit = 50): Promise<PromptSummary[]> {
  const r = await getDb().execute<{ id: string; code: string; text: string; theme: string; active: boolean; created_at: string; photo_updated_at: string | null; replies: number; unread: number }>(sql`
    SELECT p.id, p.code, p.text, p.theme, p.active, p.created_at, p.photo_updated_at,
      count(m.id)::int AS replies,
      count(m.id) FILTER (WHERE m.read_at IS NULL)::int AS unread
    FROM prompts p
    LEFT JOIN messages m ON m.prompt_id = p.id AND m.deleted_at IS NULL AND m.status = 'visible'
    WHERE p.user_id = ${userId}
    GROUP BY p.id
    ORDER BY p.created_at DESC
    LIMIT ${limit}`);
  return r.rows.map((x) => ({
    id: x.id, code: x.code, text: x.text, theme: x.theme, active: x.active,
    createdAt: new Date(x.created_at).toISOString(),
    photoUrl: promptPhotoUrl({ code: x.code, photoUpdatedAt: x.photo_updated_at ? new Date(x.photo_updated_at) : null }),
    replies: Number(x.replies), unread: Number(x.unread),
  }));
}

async function ownPrompt(userId: string, id: string): Promise<PromptRow> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound("Post");
  const row = await getDb().query.prompts.findFirst({ where: and(eq(prompts.id, id), eq(prompts.userId, userId)) });
  if (!row) throw notFound("Post");
  return row;
}

export async function setPromptActive(userId: string, id: string, active: boolean): Promise<PromptRow> {
  await ownPrompt(userId, id);
  const [row] = await getDb().update(prompts).set({ active }).where(and(eq(prompts.id, id), eq(prompts.userId, userId))).returning();
  if (!row) throw notFound("Post");
  return row;
}

/** Deleting a post keeps the replies in the inbox (their prompt text is snapshotted). */
export async function deletePrompt(userId: string, id: string): Promise<void> {
  await ownPrompt(userId, id);
  await getDb().delete(prompts).where(and(eq(prompts.id, id), eq(prompts.userId, userId)));
}

/** Public lookup for /p/[code] and the send page. Only open posts by active accounts. */
export async function findOpenPromptByCode(code: string): Promise<(PromptRow & { username: string }) | null> {
  if (!CODE_PATTERN.test(code)) return null;
  const rows = await getDb()
    .select({ prompt: prompts, username: profiles.username, status: profiles.status })
    .from(prompts)
    .innerJoin(profiles, eq(profiles.userId, prompts.userId))
    .where(eq(prompts.code, code))
    .limit(1);
  const r = rows[0];
  if (!r || !r.prompt.active || r.status !== "active") return null;
  return { ...r.prompt, username: r.username };
}

/** Resolves a post code for a specific recipient at send time. */
export async function resolvePromptForRecipient(recipientId: string, code: string): Promise<{ id: string; text: string }> {
  if (!CODE_PATTERN.test(code)) throw new ApiError(404, "post_not_found", "This post doesn't exist.");
  const row = await getDb().query.prompts.findFirst({ where: and(eq(prompts.code, code), eq(prompts.userId, recipientId)), columns: { id: true, text: true, active: true } });
  if (!row) throw new ApiError(404, "post_not_found", "This post doesn't exist.");
  if (!row.active) throw new ApiError(410, "post_closed", "This post isn't taking replies anymore, but you can still send a message below.");
  return { id: row.id, text: row.text };
}

export async function latestPrompts(userId: string, limit = 3) {
  return getDb().select().from(prompts).where(eq(prompts.userId, userId)).orderBy(desc(prompts.createdAt)).limit(limit);
}

/** The owner's own post link code for a reply's post (null if it was deleted). */
export async function getOwnPromptLink(userId: string, promptId: string): Promise<{ code: string; active: boolean } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(promptId)) return null;
  const row = await getDb().query.prompts.findFirst({
    where: and(eq(prompts.id, promptId), eq(prompts.userId, userId)),
    columns: { code: true, active: true },
  });
  return row ?? null;
}
